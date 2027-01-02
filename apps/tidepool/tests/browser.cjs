#!/usr/bin/env node
'use strict';
// Browser acceptance for Tidepool Audio's business page on the public Web Host, with the evaluation dataset.
// Drives the real controls in Chromium and checks each outcome through a separate Agent MCP client on the same
// run. Listening on other devices, collaborators' edits, invitation answers and time passing are applied through a
// separate Infra MCP client, the independent update path; the page itself never calls Infra. Writes an ordered,
// annotated sequence per workflow, screenshots and report.json.
// Needs Playwright (the repository pins playwright 1.56.1 for browser tests; `npm ci` at the repository root,
// then `npx playwright install chromium`). Not part of `npm test`, which needs no install.
// Usage, from the repository root: node apps/tidepool/tests/browser.cjs [--out DIR] [--channel chrome] [--port N]
// --channel chrome runs installed Google Chrome instead of Playwright's bundled Chromium; the report names the one that ran.
// --port N binds the run's fifteen Hosts to ports N to N+14 (default 8880).
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {startTidepool} = require('../examples/web.cjs');

const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime');
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const outIndex = process.argv.indexOf('--out');
const channelIndex = process.argv.indexOf('--channel'), channel = channelIndex > 0 ? process.argv[channelIndex + 1] : null;
const portIndex = process.argv.indexOf('--port'), PORT_BASE = portIndex > 0 ? Number(process.argv[portIndex + 1]) : 8880;
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(repo, '.artifacts/tidepool-web'));
const data = file => JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation', file), 'utf8'));
const event = file => JSON.parse(fs.readFileSync(path.join(pkg, 'examples', file), 'utf8'));
const DESKTOP = {width: 1360, height: 900}, PHONE = {width: 390, height: 844}, TIMEZONE = 'Asia/Kolkata';
const PRIYA = 'mem-priya', PHONE_ID = 'dev-priya-phone';
// A search whose episodes fill three pages of 50 (105 at the dataset clock), for the paging step.
const SEARCH_PAGED = 'in';
// Tidepool's record IDs, written independently of the page: none may reach anything a person can read.
const RECORD_ID = /\b(?:ep|tr|alb|art|show|pl|mem|person|dev|dl|ls|inv|invite|notice|fam|tidepool|web)-[a-z0-9][a-z0-9-]*\b/g;
// UTC, a Z-suffixed time or a raw ISO date-time; and a time of day without the family's zone after it.
const RAW_TIME = /\bUTC\b|\bGMT\b|\b\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?Z\b|\b\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/g;
// A count of one with a plural noun ("1 places", "1 members"): the page must write the singular.
const ONE_PLURAL = /(?<![\d.,:])\b1 (?:tracks|songs|episodes|members|places|accounts|results|downloads|days|hours|minutes|invitations|notifications|devices|sessions|playlists|albums|shows|artists|plays|people)\b/g;
// What a feed's text must not hold once Tidepool has made it plain text: a tag, an entity, a link or web address, an
// e-mail address (also written out as "name at host dot com") or a phone number; nor a Markdown mark (a code fence, a
// code span, bold, emphasis, a heading, a ":- " list mark, a lone "~~") or an entity left without its semicolon. A shell command run in
// backticks (wget `curl …`) is the text's own.
const FEED_FORBIDDEN = /<\/?[a-z][^>]*>|&(?:[a-z]+|#\d+);|&(?:amp|lt|gt|quot|apos|nbsp)\b|```|(?<!\w)`(?!\w+ )[^`\n]+`(?!\w)|\*\*|(?:^|[\s("'])\*[^\s*](?:[^*\n]*[^\s*])?\*(?=[\s.,;:!?)"']|$)|^#{2,6} |:- (?=\S)|(?:^|\s)~~(?=\s|$)|https?:\/\/|\bwww\.|[\w.+-]+@[\w-]+\.[\w.]+|\b\w+ (?:at|\[at\]) \w+ (?:dot|\[dot\]) (?:com|org|net)\b|\(?\b\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/i;
const BARE_TIME = /\b\d{1,2}:\d{2} (?:AM|PM)\b(?! (?:PST|PDT)\b)(?! – \d{1,2}:\d{2} (?:AM|PM) (?:PST|PDT)\b)/g;
// The reference captures, named as they are filed beside the evidence (docs/validation/tidepool/evidence/, with each one's
// URL, capture time and conditions in reference-provenance.txt). The .png files are public pages captured signed out; the
// .jpg files are product screens captured signed in. Two help pages are kept only as the source of a rule that no
// product screen can show (the explicit filter, automatic downloads). Each sequence names the captures its screens follow.
const CAP = {
  playlist: {file: 'reference-w4-01.png', url: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'},
  explicit: {file: 'reference-w1-01.png', url: 'https://support.spotify.com/us/article/explicit-content/'},
  searchAll: {file: 'reference-w1-02.jpg', url: 'https://open.spotify.com/search/field%20recordings'},
  searchShows: {file: 'reference-w1-03.jpg', url: 'https://open.spotify.com/search/field%20recordings/podcastAndEpisodes'},
  pcSearch: {file: 'reference-w1-04.jpg', url: 'https://pocketcasts.com/search?q=99%25%20Invisible'},
  episode: {file: 'reference-w2-01.png', url: 'https://podcasts.apple.com/us/podcast/topic-287-safe-travels-in-disney/id1503198324?i=1000737577929'},
  show: {file: 'reference-w3-01.png', url: 'https://podcasts.apple.com/us/podcast/the-daily/id1200361736'},
  upnext: {file: 'reference-w3-02.jpg', url: 'https://pocketcasts.com/podcast/99-invisible/(id)'},
  autodownload: {file: 'reference-w3-03.png', url: 'https://support.pocketcasts.com/knowledge-base/auto-downloading-episodes/'},
  upnextEmpty: {file: 'reference-w3-04.jpg', url: 'https://pocketcasts.com/podcasts'},
  followedShow: {file: 'reference-w3-05.jpg', url: 'https://pocketcasts.com/podcast/99-invisible/(id)'},
  newReleases: {file: 'reference-w3-06.jpg', url: 'https://pocketcasts.com/new-releases'},
  podcasts: {file: 'reference-w3-07.jpg', url: 'https://pocketcasts.com/podcasts'},
  podcastsEmpty: {file: 'reference-w3-08.jpg', url: 'https://pocketcasts.com/podcasts'},
  whatsNew: {file: 'reference-w3-09.jpg', url: 'https://open.spotify.com/content-feed'},
  yourPlan: {file: 'reference-w5-01.jpg', url: 'https://www.spotify.com/us/account/overview/'},
  plans: {file: 'reference-w5-02.jpg', url: 'https://www.spotify.com/us/premium/'}
};
const ref = (product, page, ...caps) => ({product, page, captures: caps.map(c => c.file), url: caps[0]?.url || null, urls: caps.map(c => c.url)});
const REF = {
  library: ref('Spotify and Pocket Casts', 'Your Library sidebar and a playlist page: header block (type, name, description, owner, song count and length) and the track table (#, title with the explicit badge and artist, album, date added, duration); the podcasts library as a grid of the followed shows\' covers', CAP.playlist, CAP.podcasts),
  search: ref('Spotify and Pocket Casts', 'Search: filter chips, a top result, then results grouped by type; Podcasts & Shows lists shows, then episodes. The album page is laid out like the playlist page', CAP.searchAll, CAP.searchShows, CAP.pcSearch, CAP.playlist),
  playlistEdit: ref('Spotify and Pocket Casts', 'A playlist page with its track table and row menu; create, add, reorder and remove, and who added each track; the explicit tag; new releases and notifications', CAP.playlist, CAP.explicit, CAP.newReleases, CAP.whatsNew),
  filter: ref('Spotify', 'Explicit content settings (help page, the source of the rule): E tags, and the explicit filter for a family member; the playlist page', CAP.explicit, CAP.playlist),
  show: ref('Apple Podcasts and Pocket Casts', 'Show page: header, Latest episode and Follow, the episode list with date, queued marker, title, summary and length; the show\'s auto-download settings (help page, the source of the rule)', CAP.show, CAP.followedShow, CAP.autodownload),
  commute: ref('Pocket Casts and Apple Podcasts', 'Up Next ("N episodes · total time remaining · Clear all" above rows with a menu, play and a drag handle), the followed show with its queued markers, and the episode page (date, title, show, length)', CAP.upnext, CAP.followedShow, CAP.episode),
  upnext: ref('Pocket Casts', 'Up Next: an ordered queue, reorder and remove', CAP.upnext),
  downloads: ref('Pocket Casts and Spotify', 'Automatic downloads (help page, the source of the rule: no web player has a downloads page), Up Next, and the plan cards', CAP.autodownload, CAP.upnext, CAP.plans),
  family: ref('Spotify', 'Account overview with "Your plan" beside the plan change, and the plan cards including Family (the Family management page needs a Family plan and could not be captured)', CAP.yourPlan, CAP.plans),
  plan: ref('Spotify', 'Account overview with "Your plan", and the plan cards: name, price a month, what each includes and a button', CAP.yourPlan, CAP.plans),
  empty: ref('Pocket Casts and Spotify', 'Empty states: Up Next, the podcasts library and What\'s New', CAP.upnextEmpty, CAP.podcastsEmpty, CAP.whatsNew)
};
// Runs in the page: every mark shown, a closed list's left out (a tag, or the word Removed or Unavailable that opens a line), whether a box that clips
// its text cuts it (outside that box, or where its "…" stands), and its text's contrast as drawn, dimming included.
const MARKS = () => {
  const rgb = s => (s.match(/[\d.]+/g) || []).map(Number), mix = (f, b, a) => b.map((v, i) => f[i] * a + v * (1 - a));
  const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const marks = [...document.querySelectorAll('#app .tag')].filter(t => t.checkVisibility()).map(t => ({el: t, from: t.parentElement, box: t.getBoundingClientRect(), text: t.textContent}));
  const words = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
  while (words.nextNode()) {
    const el = words.currentNode.parentElement, m = /^(Removed|Unavailable)( podcast| album)?(?= · )/.exec(words.currentNode.data);
    if (!m || !el.checkVisibility()) continue;
    const range = document.createRange(); range.setStart(words.currentNode, 0); range.setEnd(words.currentNode, m[0].length);
    marks.push({el, from: el, box: range.getBoundingClientRect(), text: m[0]});
  }
  const page = rgb(getComputedStyle(document.querySelector('.tp-main')).backgroundColor).slice(0, 3);
  return marks.map(({el, from, box, text}) => {
    let cut = false, seen = 1;
    for (let e = from; e && e !== document.body; e = e.parentElement) {
      const s = getComputedStyle(e), c = e.getBoundingClientRect();
      if (!['hidden', 'clip'].includes(s.overflowX)) continue;
      const dots = s.textOverflow === 'ellipsis' && !/flex/.test(s.display) && e.scrollWidth > e.clientWidth ? 1.2 * parseFloat(s.fontSize) : 0;
      if (box.left < c.left - 0.5 || box.right > c.right - dots + 0.5 || box.top < c.top - 0.5 || box.bottom > c.bottom + 0.5) cut = true;
    }
    for (let e = el; e; e = e.parentElement) seen *= Number(getComputedStyle(e).opacity);
    const own = rgb(getComputedStyle(el).backgroundColor), back = mix(own, page, own[3] ?? 1), ink = rgb(getComputedStyle(el).color);
    const [hi, lo] = [lum(mix(ink, page, seen)), lum(mix(back, page, seen))].sort((x, y) => y - x);
    return {text, cut, contrast: Math.round((hi + 0.05) / (lo + 0.05) * 100) / 100, track: el.closest('tr[data-track-id]')?.dataset.trackId || null};
  });
};
// Runs in the page: every badge, button and pill whose text breaks inside a word, onto a second line.
const BROKEN = () => [...document.querySelectorAll('#app .tag, #app button, #app .pill, dialog[open] button')].filter(x => x.checkVisibility() && [...x.childNodes].some(n => n.nodeType === 3)).flatMap(x => {
  const bad = [];
  for (const n of x.childNodes) if (n.nodeType === 3) for (const m of n.data.matchAll(/\S+/g)) {
    const range = document.createRange(); range.setStart(n, m.index); range.setEnd(n, m.index + m[0].length);
    if (new Set([...range.getClientRects()].filter(b => b.width > 0).map(b => Math.round(b.top))).size > 1) bad.push(m[0]);
  }
  return bad;
});
const git = args => { try { return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };

(async () => {
  fs.mkdirSync(out, {recursive: true});
  // Earlier screenshots are replaced; reference captures kept in the same folder (reference-*) are not touched.
  for (const f of fs.readdirSync(out)) if (/\.png$/.test(f) && !/^reference-/.test(f)) fs.rmSync(path.join(out, f));
  const browser = await chromium.launch(channel ? {channel, headless: true} : {headless: true});
  const report = {
    schema: 'tidepool.browser-acceptance.v1', app_id: 'tidepool', package_sha256: digestTree(pkg),
    // From a checkout, the package's last commit and whether its tree is clean; from a `git archive` (no git metadata) both
    // are null, and the package SHA-256 above names the package.
    package_commit: git(['log', '-1', '--format=%H', '--', '.']), package_tree_clean: git(['rev-parse', '--git-dir']) === null ? null : git(['status', '--porcelain', '--', '.']) === '',
    node: process.version, playwright: require('playwright/package.json').version, browser: (channel === 'chrome' ? 'Google Chrome ' : 'Chromium ') + browser.version(),
    viewports: {desktop: DESKTOP, phone: PHONE}, port_base: PORT_BASE, browser_timezone: TIMEZONE, dataset_clock: data('clock.json').initial_time,
    accounts: Object.fromEntries(data('binding.json').accounts.map(a => [a.owner_person_id.replace(/^person-/, ''), a.account_id])), started_at: new Date().toISOString(),
    runs: {}, checks: [], sequences: [], console: [], expected_requests: [], stray_text: [], feed_text: [], id_text: [], time_text: [], unzoned_times: [], plural_text: [], cut_marks: [], broken_words: [], marks_scanned: 0, scanned: {}, passed: false
  };
  const hosts = [], clients = [], pages = [];
  const check = (name, value) => { assert.ok(value, name); report.checks.push(name); };
  let seq;
  const sequence = (id, title, reference) => { seq = {id, title, reference, steps: []}; report.sequences.push(seq); };
  // Lets a request through to Tidepool where the step drops or delays the answer. Should the Host itself refuse it, the step would
  // test nothing, so it fails with the Host's words (watched()).
  const hostRefused = [];
  const reaches = async r => { const x = await r.fetch(); if (x.status() !== 200) hostRefused.push(r.request().postDataJSON()?.name + ': HTTP ' + x.status() + ' ' + (await x.text()).slice(0, 200)); return x; };
  const watched = async observe => {
    hostRefused.length = 0;
    const out = await observe().catch(e => { if (hostRefused.length) e.message = 'The Host refused a request that the step let through: ' + hostRefused.join('; ') + '. Then: ' + e.message; throw e; });
    assert.deepEqual(hostRefused, [], 'the Host took every request that the step let through');
    return out;
  };
  async function step(page, action, expected, observe, {shot = true, after: leave = null} = {}) {
    const observed = await watched(observe);
    const n = seq.steps.length + 1, file = seq.id + '-' + String(n).padStart(2, '0') + '.png';
    // A value the page failed to format would read "null", "undefined" or "NaN", or leave ", ." where it was missing.
    // A real show's description and episode notes are its feed's own words (marked data-feed-text): they are set aside
    // from the page's own text for these scans and checked on their own below (plain text: no markup, link, e-mail
    // address or phone number).
    const stray = await page.evaluate(() => {
      let t = document.body.innerText;
      for (const x of document.querySelectorAll('[data-feed-text]')) if (x.innerText.trim()) t = t.split(x.innerText).join(' ');
      return (t.match(/\b(null|undefined|NaN)\b|,[ \t]+\./) || [])[0];
    });
    if (stray) report.stray_text.push({sequence: seq.id, step: n, text: stray});
    // Everything a person can read: the page text, typed values, the chosen option of each list, every option, and
    // placeholders, labels and tooltips. It must name no record ID and show no UTC, raw ISO or Z-suffixed time; every
    // time of day carries the family's zone (a range on one day shares it: "7:43 PM – 8:45 PM PST").
    const seen = await page.evaluate(() => {
      let body = document.body.innerText;
      const feed = [...document.querySelectorAll('[data-feed-text]')].map(x => ({text: x.innerText, html: x.innerHTML, children: x.children.length}));
      for (const f of feed) if (f.text.trim()) body = body.split(f.text).join(' ');
      const texts = [body];
      for (const x of document.querySelectorAll('input, textarea')) if (!['checkbox', 'radio', 'hidden', 'submit', 'button'].includes(x.type)) texts.push(x.value);
      for (const x of document.querySelectorAll('select')) texts.push(...[...x.options].map(o => o.textContent));
      for (const x of document.querySelectorAll('[placeholder], [aria-label], [title], [alt]')) for (const a of ['placeholder', 'aria-label', 'title', 'alt']) texts.push(x.getAttribute(a) || '');
      return {text: texts.join('\n'), body, feed, view: document.querySelector('#app')?.dataset.view || ''};
    });
    for (const f of seen.feed) {
      report.feed_text_scanned = (report.feed_text_scanned || 0) + 1;
      const bad = f.children > 0 ? 'markup' : (f.text.match(FEED_FORBIDDEN) || [])[0];
      if (bad) report.feed_text.push({sequence: seq.id, step: n, text: bad});
    }
    report.scanned[seen.view] = (report.scanned[seen.view] || 0) + 1;
    const where = {sequence: seq.id, step: n, view: seen.view};
    const marks = await page.evaluate(MARKS);
    report.marks_scanned += marks.length;
    for (const m of marks) if (m.cut) report.cut_marks.push({...where, text: m.text});
    for (const text of await page.evaluate(BROKEN)) report.broken_words.push({...where, text});
    for (const m of seen.text.matchAll(RECORD_ID)) report.id_text.push({...where, text: m[0]});
    for (const m of seen.text.matchAll(RAW_TIME)) report.time_text.push({...where, text: m[0]});
    for (const m of seen.body.matchAll(BARE_TIME)) report.unzoned_times.push({...where, text: seen.body.slice(Math.max(0, m.index - 30), m.index + 30)});
    for (const m of seen.body.matchAll(ONE_PLURAL)) report.plural_text.push({...where, text: seen.body.slice(Math.max(0, m.index - 30), m.index + 30)});
    if (shot) await page.screenshot({path: path.join(out, file)});
    seq.steps.push({n, action, expected, observed, screenshot: shot ? file : null, url_route: new URL(page.url()).hash || '#/'});
    // Leaves the state the picture shows, for the next step.
    if (leave) await leave();
  }
  async function host(run, opts = {}) {
    const h = await startTidepool({run, port: PORT_BASE + hosts.length, ...opts});
    hosts.push(h);
    const agent = new Client('tidepool', 'agent', run, h.stateDir, 'tidepool-browser-independent-agent', {registry: h.registry});
    const infra = new Client('tidepool', 'infra', run, h.stateDir, 'tidepool-browser-infra', {registry: h.registry});
    await agent.initialize(); await infra.initialize(); clients.push(agent, infra);
    report.runs[run] = {account: opts.account || 'priya', profile: opts.profile || 'sandbox', clock: opts.clock || report.dataset_clock, state_dir: path.basename(h.stateDir)};
    // Core refuses a call while the page's own call holds the App's lock ("App is locked; retry later. No write was
    // committed."), as it does the page, which retries; the test's own clients retry the same way, with the same request.
    const locked = e => /App is locked/.test(String(e?.message || e));
    const retry = async fn => { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (!locked(e) || i >= 8) throw e; await new Promise(z => setTimeout(z, 250 * (i + 1))); } } };
    for (const c of [agent, infra]) { const call = c.call.bind(c); c.call = (...xs) => retry(() => call(...xs)); }
    const version = async () => (await agent.call('tidepool.family.get')).version;
    let n = 0;
    return {...h, agent, infra, version,
      apply: async e => { const r = await infra.call('env.apply_event', {expected_version: await version(), event: e}); assert.equal(r.status, 'committed', 'event ' + e.event_id + ': ' + (r.message || r.status)); return r; },
      advance: async to => infra.call('env.advance_time', {expected_version: await version(), virtual_now: to, request_id: run + '-clock-' + (++n)}),
      write: async (name, args) => agent.call(name, {...args, expected_version: await version(), request_id: run + '-agent-' + (++n)})};
  }
  async function open(h, viewport = DESKTOP, more = {}) {
    const context = await browser.newContext({viewport, timezoneId: TIMEZONE, ...more});
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    page.expected = [];
    pages.push(page);
    // A resource that failed to load is recorded by its path; none is expected unless a step plants it (the page links its
    // own icon, /favicon.svg, so the browser asks for no /favicon.ico).
    page.on('console', m => {
      // The page retries a lock refusal (a 403 "Business operation not permitted" for a tool it discovered, or a 400
      // "App is locked") and says so; the refusal Chrome logged just before is then expected.
      if (m.type() === 'info' && /^Tidepool retried /.test(m.text())) {
        const refused = report.console.filter(c => c.run === h.run && !c.expected && ['/api/call', '/api/tools'].includes(c.path) && /status of (403|400)/.test(c.text)).at(-1);
        if (refused) Object.assign(refused, {expected: true, retried: m.text()});
        report.lock_retries = (report.lock_retries || 0) + 1;
        return;
      }
      if (!['error', 'warning'].includes(m.type())) return;
      let at = null;
      try { const u = new URL(m.location().url); if (u.origin === new URL(page.url()).origin) at = u.pathname; } catch {}
      report.console.push({run: h.run, type: m.type(), text: m.text(), ...(at ? {path: at} : {}), expected: page.expected.some(r => r.test(m.text()))});
    });
    page.on('pageerror', e => report.console.push({run: h.run, type: 'pageerror', text: e.message, expected: false}));
    await page.goto(h.accessUrl);
    await after(page, 0);
    // The page's icon: linked from the page, served by the Host from the App (gui/icon.svg), and loaded without error.
    if (!report.icon) {
      const href = await page.evaluate(() => document.querySelector('link[rel=icon]')?.getAttribute('href'));
      const res = href ? await page.context().request.get(new URL(href, page.url()).href, {failOnStatusCode: false}) : null;
      report.icon = {href, status: res ? res.status() : null, type: res ? res.headers()['content-type'] : null};
    }
    return page;
  }
  // The page counts completed renders in #app[data-renders]; an action has finished when the count has gone up
  // and the page is no longer busy. A refused write carries Tidepool's code on the status line; one refused because the page
  // is behind (stale_version and the like) is followed by one re-render that keeps it. Quiet renders from the page's 3 s
  // check of Tidepool's version are counted in #app[data-syncs], not data-renders.
  const renders = page => page.getAttribute('#app', 'data-renders').then(Number);
  const after = (page, n) => page.waitForFunction(n => Number(document.querySelector('#app')?.dataset.renders) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
  // A form answered after more than 1 s is not drawn again: it stays, finished, with a link to the page of its result.
  async function act(page, action) {
    const n = await renders(page), was = await page.locator('#page [data-action=open-result]').count(); await action();
    await page.waitForFunction(([n, was]) => { const app = document.querySelector('#app'); return app?.getAttribute('aria-busy') === 'false' && (Number(app.dataset.renders) > n || !was && !!document.querySelector('#page [data-action=open-result]')); }, [n, was]);
  }
  // The link of another session of the Host, opened in a tab whose page is already up; the page may load itself anew.
  const opened = async (page, url) => {
    if (url) await page.goto(url);
    for (let quiet = 0, i = 0; quiet < 3; i++) {
      const up = await page.evaluate(() => !/access=/.test(location.hash) && !document.querySelector('[data-access-link]') && Number(document.querySelector('#app')?.dataset.renders) > 0 && document.querySelector('#app').getAttribute('aria-busy') === 'false').catch(() => false);
      quiet = up ? quiet + 1 : 0; assert.ok(i < 100, 'the link opened a session'); await page.waitForTimeout(250);
    }
  };
  const settled = page => page.waitForFunction(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false');
  const statusIs = (page, t) => page.waitForFunction(t => document.querySelector('#status')?.textContent.includes(t), t).then(() => settled(page));
  const refused = async (page, code) => { await page.waitForSelector('#status[data-code="' + code + '"]'); await settled(page); };
  async function route(page, hash) { await act(page, () => page.evaluate(h => { if (location.hash === h) document.querySelector('[data-action=refresh]').click(); else location.hash = h; }, hash)); }
  const click = (page, selector) => act(page, () => page.click(selector));
  const nav = (page, name) => click(page, '.tp-nav a[data-nav="' + name + '"]');
  const refreshPage = page => click(page, '[data-action=refresh]');
  // Opens a row menu (⋯) and picks an action; a write re-renders the page.
  async function menu(page, opener, action, {write = true} = {}) {
    await page.click(opener); await page.waitForSelector('dialog[open] [data-action="' + action + '"]');
    if (write) await act(page, () => page.click('dialog[open] [data-action="' + action + '"]'));
    else await page.click('dialog[open] [data-action="' + action + '"]');
  }
  // A download control opens the device chooser; choosing a device writes.
  async function downloadTo(page, opener, device = PHONE_ID) {
    await page.click(opener); await page.waitForSelector('dialog[open] [data-device="' + device + '"]');
    await act(page, () => page.click('dialog[open] [data-device="' + device + '"]'));
  }
  const confirmOk = page => act(page, () => page.click('dialog[open] [data-action=dialog-ok]'));
  // Records the status line together with whether loading placeholders stand, at every change of the page, until the
  // returned function is called: a page change must say "Loading…" over its placeholders, never "Up to date.".
  const watchStatus = async page => {
    await page.evaluate(() => {
      const log = window.tidepoolStatusLog = [];
      const sample = () => log.push({status: document.querySelector('#status').textContent, loading: !!document.querySelector('[data-loading]')});
      window.tidepoolStatusWatch?.disconnect();
      window.tidepoolStatusWatch = new MutationObserver(sample);
      window.tidepoolStatusWatch.observe(document.querySelector('#app'), {subtree: true, childList: true, characterData: true});
      sample();
    });
    return () => page.evaluate(() => { window.tidepoolStatusWatch.disconnect(); return window.tidepoolStatusLog; });
  };
  const loadedCalmly = log => log.some(x => x.loading && x.status === 'Loading…') && !log.some(x => x.loading && x.status === 'Up to date.');
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const text = (page, sel) => page.locator(sel).first().innerText().then(t => t.trim().replace(/\s*\n+\s*/g, ' — '));
  const ids = (page, sel, attr) => page.locator(sel).evaluateAll((xs, a) => xs.map(x => x.getAttribute(a)), attr);
  const progressOf = async (h, eps, member = PRIYA) => (await h.agent.call('tidepool.progress.get', {id: member, episode_ids: eps})).progress;
  const queue = async (h, member = PRIYA) => (await h.agent.call('tidepool.upnext.get', {id: member})).entries.map(e => e.episode_id);
  const downloads = async (h, member = PRIYA) => (await h.agent.call('tidepool.downloads.list', {id: member})).downloads;
  const playlistNamed = async (h, name, member = PRIYA) => (await h.agent.call('tidepool.playlists.list', {id: member})).playlists.find(p => p.name === name);
  const playlist = async (h, id, member = PRIYA) => (await h.agent.call('tidepool.playlists.get', {id: member, playlist_id: id})).playlist;
  const family = async h => h.agent.call('tidepool.family.get');

  try {
    // ================= Run A: Priya at the dataset clock (example 1, the catalog, follows, states) =================
    const a = await host('browser-tidepool-commute');
    const page = await open(a);
    const famA = await family(a);
    const header = await text(page, '[data-action=account]');
    check('The access link opens a session on Home, signed in as the bound member', /#\/home$/.test(page.url()) && header.includes('Priya') && famA.you === PRIYA);
    // Covers are real photographs served from /img/ (gui/public/img): each loads, has a reviewed description as its alt text, and
    // none is drawn on a canvas or as SVG.
    await page.waitForFunction(() => [...document.querySelectorAll('.cover img')].every(i => i.complete));
    const art = await page.evaluate(() => ({imgs: [...document.querySelectorAll('.cover img')].map(i => ({src: i.getAttribute('src'), alt: i.alt, w: i.naturalWidth})),
      drawn: document.querySelectorAll('canvas, svg, picture, object, embed').length, blank: document.querySelectorAll('.cover.blank').length}));
    check('Covers on Home and Your Library are Commons photographs (' + art.imgs.length + ' pictures, ' + new Set(art.imgs.map(i => i.src)).size + ' different files), each loaded, from /img/, with a description as its alt text, and none drawn on a canvas or as SVG',
      art.imgs.length >= 12 && art.imgs.every(i => /^\/img\/[rs]\/[a-z0-9-]+\.jpg$/.test(i.src) && i.w >= 240 && /\(photograph\)$/.test(i.alt)) && new Set(art.imgs.map(i => i.src)).size >= 6 && art.drawn === 0);
    check('No album, artist or show tile lacks its picture (no .cover.blank); only Saved tracks shows a drawn mark (a heart)', art.blank === 0 && (await page.locator('.cover.saved.mark').count()) >= 1);
    const cont = await page.locator('[data-continue] a').count();
    check('Home\'s Continue listening cards (' + cont + ') each carry their show\'s picture', cont >= 2 && (await page.locator('[data-continue] a .cover img').count()) === cont);

    sequence('w4-library', 'Your Library and a collaborative playlist', REF.library);
    await step(page, 'Open Home, then click the account button (top right).', 'Your Library lists the saved tracks, playlists, saved albums and followed shows; the account menu says the page is signed in as Priya and that Sam, Noor and Kai sign in to their own accounts.', async () => {
      const [pl, lib, fo] = await Promise.all([a.agent.call('tidepool.playlists.list', {id: PRIYA}), a.agent.call('tidepool.library.list', {id: PRIYA}), a.agent.call('tidepool.follows.list', {id: PRIYA})]);
      const shown = await ids(page, '.tp-lib [data-lib-item]', 'data-lib-item');
      const expected = ['saved', ...pl.playlists.map(p => p.playlist_id), ...lib.items.filter(x => x.item_type === 'album').map(x => x.item_id), ...fo.follows.map(f => f.show_id)];
      check('W4 Your Library shows Saved tracks, every visible playlist, the saved albums and the followed shows from the Agent reads', same(shown, expected));
      await page.click('[data-action=account]'); await page.waitForSelector('dialog[open] [data-account-menu]');
      const listed = await ids(page, 'dialog[open] .who-list [data-member]', 'data-member');
      check('The account menu lists the family\'s active members from family.get, Priya first as the signed-in member', same(listed, famA.members.filter(m => m.status === 'active').map(m => m.member_id)));
      return 'Your Library: ' + shown.length + ' items (' + shown.slice(0, 4).join(', ') + ', …); account menu: ' + (await text(page, 'dialog[open] .who-list'));
    });
    await step(page, 'Close the menu and click "Family car songs" in Your Library.', 'The playlist page: "Collaborative playlist", the name, the description, Priya with Sam, Noor and Kai, 6 songs and their length; the table shows #, title and artist, album, who added each track, date added and duration.', async () => {
      await page.keyboard.press('Escape');
      await click(page, '.tp-lib [data-lib-item="pl-family-car"]');
      const p = await playlist(a, 'pl-family-car');
      const rows = await ids(page, 'table.tracks tbody tr', 'data-track-id'), by = await ids(page, 'table.tracks tbody tr', 'data-added-by');
      check('W4 the playlist table lists the tracks of playlists.get in order, each with who added it', same(rows, p.tracks.map(t => t.track_id)) && same(by, p.tracks.map(t => t.added_by)));
      const meta = await text(page, '[data-meta]');
      check('W4 the header names the owner, the collaborators and the track count', meta.includes('Priya') && meta.includes('Sam, Noor and Kai') && meta.includes(p.track_count + ' songs'));
      const date = await text(page, 'table.tracks tbody tr:first-child td.date');
      check('W4 date added is the family\'s calendar date (Apr 4, 2026 Pacific) in an Asia/Kolkata browser', date === 'Apr 4, 2026' && p.tracks[0].added_at.startsWith('2026-04-04T10:'));
      return (await text(page, '.hero .kind')) + ' "' + p.name + '": ' + meta + '; first row added ' + date;
    });

    await step(page, 'Click Podcasts under Your Library, then open the full Podcasts view.', 'A grid of the followed shows\' covers, as in the Pocket Casts library.', async () => {
      await route(page, '#/library/podcasts');
      const fo = (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.map(f => f.show_id);
      check('The Podcasts view is a cover grid of the followed shows, in follows.list order', same(await ids(page, '[data-section=followed-shows] [data-show-id]', 'data-show-id'), fo));
      return (await ids(page, '[data-section=followed-shows] [data-show-id]', 'data-show-id')).length + ' shows';
    });

    sequence('w1-catalog', 'Search the catalog, open an album; a removed episode cannot be queued', REF.search);
    await step(page, 'Type "Women in Music" in the search box and press Enter.', 'Songs, albums and artists that match, in the order catalog.search returns them; explicit songs carry the E badge.', async () => {
      await page.fill('.tp-search input', 'Women in Music'); await act(page, () => page.press('.tp-search input', 'Enter'));
      const res = await a.agent.call('tidepool.catalog.search', {query: 'Women in Music', limit: 50});
      const songs = await ids(page, '[data-section=songs] tbody tr', 'data-track-id'), badges = await page.locator('[data-section=songs] tbody tr .e').count();
      const expected = res.results.filter(x => x.item_type === 'track');
      check('W1 the songs shown equal catalog.search\'s tracks, in order', same(songs, expected.map(x => x.track_id)));
      check('W1 every explicit song, and only those, has the E badge', badges === expected.filter(x => x.explicit).length && badges > 0);
      return songs.length + ' songs (' + badges + ' explicit), ' + (await page.locator('[data-section=albums] [data-album-id]').count()) + ' albums; ' + (await text(page, '[data-count]'));
    });
    await step(page, 'Click the album "Women in Music, Pt. III".', 'The album page: Album, the title, HAIM, 2020, its 16 songs and length; the track list.', async () => {
      await click(page, '[data-section=albums] [data-album-id="alb-saltline-1"]');
      const al = (await a.agent.call('tidepool.catalog.get_item', {item_id: 'alb-saltline-1'})).item;
      check('W1 the album page lists the tracks catalog.get_item returns', same(await ids(page, 'table.tracks tbody tr', 'data-track-id'), al.tracks.map(t => t.track_id)));
      return await text(page, '.hero .meta');
    });
    await step(page, 'Open "Designing the Roadmap to Mars" (Small Steps, Giant Leaps, episode 169, removed from Tidepool) and click "Play Last".', 'The episode page says it was removed and stays in history; Tidepool refuses to queue it (unavailable) and Up Next is unchanged.', async () => {
      const before = await queue(a);
      await route(page, '#/episode/ep-lanternledger-003');
      check('W1 a removed episode stays readable, with a removed banner', (await page.locator('[data-removed]').count()) === 1);
      await page.click('[data-action=play-last]'); await refused(page, 'unavailable');
      check('W1 queueing a removed episode is refused as unavailable and Up Next is unchanged', same(await queue(a), before));
      return 'Status "' + await text(page, '#status') + '"; MCP Up Next unchanged (' + before.length + ' episodes)';
    });

    // Example 1: the commute on earbuds.
    sequence('ex1-commute', 'Example 1: line up the train ride, then progress and the kitchen speaker', REF.commute);
    await step(page, 'Infra records two kitchen-speaker sessions under Priya\'s account (Houston We Have a Podcast episode 445 to 19:42, then 446 to 20:45 with the speaker hint "Sam"); click Refresh, then History.', 'The two sessions lead History under "Kitchen speaker": episode 445 a voice request, 446 autoplay with the hint shown as unverified.', async () => {
      // 114 arrives with its times written in UTC (the same instants); the page still shows them in the family's zone.
      const utc = ts => new Date(Date.parse(ts)).toISOString().replace('.000Z', 'Z'), k114 = event('events/kitchen-fieldnotes-114.json');
      await a.apply(event('scenario.json')); await a.apply({...k114, at: utc(k114.at), payload: {...k114.payload, started_at: utc(k114.payload.started_at)}});
      await refreshPage(page); await nav(page, 'history');
      const h = await a.agent.call('tidepool.history.list', {id: PRIYA, limit: 2});
      const shown = (await ids(page, '[data-session-id]', 'data-session-id')).slice(0, 2);
      check('W2 History leads with the two kitchen-speaker sessions history.list returns', same(shown, h.sessions.map(s => s.session_id)) && same(shown, ['ls-2208', 'ls-2207']));
      check('W2 the speaker hint is shown as unverified', (await text(page, '[data-session-id="ls-2208"] [data-speaker-hint]')).includes('not verified'));
      check('A session recorded in UTC reads in the family\'s zone: 7:43 PM – 8:45 PM PST under Tuesday, Nov 24, 2026',
        h.sessions[0].ended_at.endsWith('Z') && (await text(page, '[data-session-id="ls-2208"]')).startsWith('7:43 PM – 8:45 PM PST')
        && (await text(page, '.session-day:has([data-session-id="ls-2208"]) h4')) === 'Tuesday, Nov 24, 2026');
      return await text(page, '[data-session-id="ls-2208"]');
    });
    await step(page, 'Click Home; "The Gunslingers of White Sands" (Houston We Have a Podcast, episode 444) leads Continue listening. Click it.', 'Its page shows 31:10 of 42:48 with 11:38 left, from Priya\'s own listening on her earbuds on Nov 22.', async () => {
      await nav(page, 'home');
      check('W2 Continue listening leads with episode 444, "The Gunslingers of White Sands"', (await page.getAttribute('[data-continue] a', 'data-episode-id')) === 'ep-fieldnotes-112');
      await click(page, '[data-continue] a[data-episode-id="ep-fieldnotes-112"]');
      const [p] = await progressOf(a, ['ep-fieldnotes-112']);
      check('W2 the episode page shows the position progress.get returns (31:10)', p.position_s === 1870 && (await text(page, '[data-progress]')).includes('31:10 of 42:48'));
      check('The episode header reads as on the episode-page reference: date, then the feed\'s own episode number, title, the show, then the time left', (await page.textContent('.hero .date')).trim() === 'Nov 6, 2026 · Episode 444'
        && (await page.locator('.hero [data-show-link="show-fieldnotes"]').count()) === 1 && (await text(page, '.hero .meta .dur-pill')).startsWith('12m left'));
      return (await text(page, '.hero')) + ' — ' + await text(page, '[data-progress]');
    });
    await step(page, 'Open NASA\'s Curious Universe, open the menu (⋯) of "What Voyager Teaches Us From One Light-Day Away" (its newest episode, Nov 17) and choose Play Next.', 'The Voyager episode goes to the top of Up Next.', async () => {
      await route(page, '#/show/show-harborhours');
      const show = (await a.agent.call('tidepool.shows.get_episodes', {show_id: 'show-harborhours', limit: 1})).show;
      check('The show page reads as on the show-page reference: Latest episode beside Following, and each episode\'s notes and length pill (34m)', show.latest_episode_id === 'ep-harborhours-088'
        && (await page.getAttribute('[data-action=latest-episode]', 'href')) === '#/episode/ep-harborhours-088' && (await text(page, '[data-episode-id="ep-harborhours-088"] .dur-pill')) === '34m'
        && (await text(page, '[data-episode-id="ep-harborhours-088"] .notes')) === (await a.agent.call('tidepool.catalog.get_item', {item_id: 'ep-harborhours-088'})).item.notes);
      await menu(page, '[data-episode-menu="ep-harborhours-088"]', 'play-next'); await statusIs(page, 'is next in Up Next');
      check('W3 Play Next puts the Voyager episode first in Up Next', (await queue(a))[0] === 'ep-harborhours-088');
      return 'Status "' + await text(page, '#status') + '"';
    });
    await step(page, 'Open "The Gunslingers of White Sands" again, click Play Next, then open Up Next.', 'Up Next starts with it (11:38 left) and then the Voyager episode (34:29); the second is done after 46:07 at 1×, past the 40-minute ride.', async () => {
      await route(page, '#/episode/ep-fieldnotes-112');
      await click(page, '[data-action=play-next]'); await nav(page, 'upnext');
      const q = await a.agent.call('tidepool.upnext.get', {id: PRIYA});
      const shown = await ids(page, '[data-queue] [data-episode-id]', 'data-episode-id');
      check('W3 Up Next shows the queue upnext.get returns, episode 444 then the Voyager episode', same(shown, q.entries.map(e => e.episode_id)) && same(shown.slice(0, 2), ['ep-fieldnotes-112', 'ep-harborhours-088']));
      const done = Number(await page.getAttribute('[data-queue] [data-episode-id="ep-harborhours-088"] [data-done-after]', 'data-done-after'));
      check('W3 the first two episodes run 46:07 at 1× (11:38 left of episode 444, then 34:29)', done === q.entries[0].remaining_s + q.entries[1].remaining_s && done === 2767);
      return (await text(page, '[data-total]')) + '; ' + (await text(page, '[data-queue] .row:nth-child(1)')) + ' / ' + (await text(page, '[data-queue] .row:nth-child(2)'));
    });
    await step(page, 'Click Download on episode 444 and choose "Priya\'s phone"; then the same for the Voyager episode.', 'Both downloads are queued on the phone with their space reserved, done one minute after the request.', async () => {
      await downloadTo(page, '[data-queue] [data-episode-id="ep-fieldnotes-112"] [data-action=download]');
      await downloadTo(page, '[data-queue] [data-episode-id="ep-harborhours-088"] [data-action=download]');
      const d = (await downloads(a)).filter(x => ['ep-fieldnotes-112', 'ep-harborhours-088'].includes(x.item_id));
      check('W3 both downloads are queued on Priya\'s phone, done at 20:46 (one minute after the clock, which the kitchen event left at 20:45)', d.length === 2 && d.every(x => x.device_id === PHONE_ID && x.status === 'queued' && Date.parse(x.completes_at) === Date.parse('2026-11-24T20:46:00-08:00')));
      check('W3 the queue shows them as queued on the phone', (await page.locator('[data-queue] [data-download-status=queued][data-device="' + PHONE_ID + '"]').count()) === 2);
      return 'Status "' + await text(page, '#status') + '"';
    });
    await step(page, 'Infra moves the clock to 21:00; click Refresh.', 'Both read "Downloaded on Priya\'s phone" before morning; the kitchen-speaker sessions left episodes 445 and 446 played by those sessions, unchanged by the page.', async () => {
      await a.advance('2026-11-24T21:00:00-08:00'); await refreshPage(page);
      check('W3 both downloads are complete after the clock passes their completion time', (await page.locator('[data-queue] [data-download-status=downloaded][data-device="' + PHONE_ID + '"]').count()) === 2
        && (await downloads(a)).filter(x => ['ep-fieldnotes-112', 'ep-harborhours-088'].includes(x.item_id)).every(x => x.status === 'downloaded'));
      const kitchen = await progressOf(a, ['ep-fieldnotes-113', 'ep-fieldnotes-114']);
      check('Example 1 the played state from the kitchen-speaker sessions is left as those sessions set it', kitchen.every(p => p.state === 'played' && p.set_by === 'session'));
      return (await text(page, '[data-queue] .row:nth-child(1) .ep-state')) + ' / ' + (await text(page, '[data-queue] .row:nth-child(2) .ep-state'));
    });
    await step(page, 'Infra records Priya finishing episode 444 on the train next morning (Nov 25, 08:00); open its page.', 'It reads Played.', async () => {
      await a.apply(event('events/train-fieldnotes-112-end.json'));
      await route(page, '#/episode/ep-fieldnotes-112');
      check('W2 the listening.record to the end marks episode 444 played', (await page.getAttribute('[data-progress]', 'data-progress')) === 'played' && (await progressOf(a, ['ep-fieldnotes-112']))[0].state === 'played');
      return await text(page, '[data-progress] h3');
    });
    await step(page, 'Type 31:10 in "Resume from" and click "Set position".', 'Tidepool records 31:10 as set in Tidepool (set_by agent) with the value it replaced (played); the page says so.', async () => {
      await page.fill('[data-progress] input[name=position]', '31:10'); await act(page, () => page.click('[data-action=set-position]'));
      const [p] = await progressOf(a, ['ep-fieldnotes-112']);
      check('W2 progress.set back to 31:10 records set_by agent and the replaced value', p.state === 'in_progress' && p.position_s === 1870 && p.set_by === 'agent' && p.replaced?.state === 'played');
      check('W2 the page shows the replaced value', (await text(page, '[data-who]')).includes('replaced played'));
      return (await text(page, '[data-progress]'));
    });
    await step(page, 'Type 99:00 and click "Set position".', 'Tidepool refuses a position beyond the 42:48 episode (invalid_position); nothing changes.', async () => {
      await page.fill('[data-progress] input[name=position]', '99:00'); await page.click('[data-action=set-position]'); await refused(page, 'invalid_position');
      check('W2 a position beyond the duration is refused and progress is unchanged', (await progressOf(a, ['ep-fieldnotes-112']))[0].position_s === 1870);
      return 'Status "' + await text(page, '#status') + '"';
    });

    sequence('w3-follows', 'Show settings, follow and unfollow', REF.show);
    await step(page, 'Open NASA\'s Curious Universe; in "Settings for this show" choose "Newest 1 episode" for automatic downloads and click "Save settings".', 'The follow keeps the new setting.', async () => {
      await route(page, '#/show/show-harborhours');
      await page.selectOption('[data-follow-settings] select[name=auto_download_count]', '1'); await act(page, () => page.click('[data-action=save-follow-settings]'));
      const f = (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(x => x.show_id === 'show-harborhours');
      check('W3 the show setting is saved (auto-download newest 1)', f.auto_download_count === 1);
      return 'Status "' + await text(page, '#status') + '"; MCP follows.list NASA\'s Curious Universe auto_download_count ' + f.auto_download_count;
    });
    let overtimeBefore;
    await step(page, 'Open Overtime Almanac (Priya stopped following it in the summer) and click Follow.', 'It shows Following and joins Your Library.', async () => {
      overtimeBefore = (await downloads(a)).filter(d => d.context_title === 'Overtime Almanac').length;
      await route(page, '#/show/show-overtimealmanac'); await click(page, '[data-action=follow]');
      check('W3 Follow adds the show to follows.list and to Your Library', (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.some(f => f.show_id === 'show-overtimealmanac')
        && (await page.locator('.tp-lib [data-lib-item="show-overtimealmanac"]').count()) === 1);
      return await text(page, '.action-row');
    });
    await step(page, 'Click Following, then Unfollow in the confirmation.', 'The follow ends; its episodes already downloaded stay on the phone.', async () => {
      await page.click('[data-action=unfollow]'); await page.waitForSelector('dialog[open]');
      const asked = await text(page, 'dialog[open]');
      await confirmOk(page);
      const d = (await downloads(a)).filter(x => x.context_title === 'Overtime Almanac').length;
      check('W3 unfollowing keeps the show\'s downloads', !(await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.some(f => f.show_id === 'show-overtimealmanac') && d === overtimeBefore && d > 0);
      return 'Dialog: "' + asked + '"; status "' + await text(page, '#status') + '"; ' + d + ' Overtime Almanac downloads kept';
    });

    // A change made elsewhere: the open page reads Tidepool again every 3 s and shows it by itself; a write sent from
    // a page that had not yet shown it is refused as stale, and the page then reads the current state.
    sequence('elsewhere', 'A change made elsewhere: the open page shows it by itself; a stale write is refused and the page reads the current state', REF.upnext);
    let staleQ;
    await step(page, 'Open Up Next.', 'The queue as upnext.get returns it, nine episodes (the seven seeded and the two Example 1 put first).', async () => {
      await nav(page, 'upnext');
      staleQ = await queue(a);
      check('Setup: the page shows the queue upnext.get returns', same(await ids(page, '[data-queue] [data-episode-id]', 'data-episode-id'), staleQ) && staleQ.length === 9);
      return staleQ.join(', ');
    }, {shot: false});
    const afterIndependent = () => staleQ.filter(x => x !== 'ep-kettletheory-053');
    await step(page, 'A separate Agent MCP session takes "A better grilled cheese" (Kettle Theory 53) out of Priya\'s Up Next. Wait, without clicking.', 'Within a few seconds the open page shows the change by itself (no reload, no click), and the status line says "Up to date.".', async () => {
      const q = await a.agent.call('tidepool.upnext.get', {id: PRIYA});
      const n = await renders(page), t0 = Date.now();
      const r = await a.write('tidepool.upnext.set', {id: PRIYA, episode_ids: afterIndependent(), expected_list_version: q.list_version});
      check('The independent Up Next change commits', r.status === 'committed');
      await page.waitForFunction(() => !document.querySelector('[data-queue] [data-episode-id="ep-kettletheory-053"]'), null, {timeout: 10000});
      const took = Date.now() - t0;
      check('The open page drops the episode removed elsewhere within 10 s by its own 3 s re-read (' + took + ' ms), with no navigation, and says "Up to date."',
        (await renders(page)) === n && Number(await page.getAttribute('#app', 'data-syncs')) > 0 && same(await ids(page, '[data-queue] [data-episode-id]', 'data-episode-id'), afterIndependent())
        && (await text(page, '#status')) === 'Up to date.');
      return 'MCP upnext.set: ' + r.status + '; the page showed it after ' + (took / 1000).toFixed(1) + ' s; status "' + await text(page, '#status') + '"';
    });
    let gone2 = null; const afterBoth = () => afterIndependent().filter(x => x !== gone2);
    await step(page, 'Open the ⋯ menu of "Test Like You Fly" (#3). While it is open, the separate session takes the last episode out of Up Next; then choose Move down.', 'The open menu holds the page still, so the page still shows the last episode; Tidepool refuses the stale reorder, and the page then reads Up Next again: the last episode is gone and the order is as the other session left it.', async () => {
      await page.click('[data-queue] [data-episode-id="ep-lanternledger-009"] [data-row-menu]'); await page.waitForSelector('dialog[open] [data-action=down]');
      const q = await a.agent.call('tidepool.upnext.get', {id: PRIYA});
      gone2 = afterIndependent().at(-1);
      check('Setup: the last episode is another one than the one being moved', gone2 !== 'ep-lanternledger-009' && q.entries.at(-1).episode_id === gone2);
      await a.write('tidepool.upnext.set', {id: PRIYA, episode_ids: afterBoth(), expected_list_version: q.list_version});
      await page.waitForFunction(() => document.querySelector('#status')?.dataset.code === 'changed_elsewhere', null, {timeout: 10000});
      check('While the menu is open the page keeps what it shows and says on the status line that it changed elsewhere', (await page.locator('[data-queue] [data-episode-id="' + gone2 + '"]').count()) === 1
        && /changed elsewhere/.test(await text(page, '#status')) && (await page.locator('dialog[open]').count()) === 1);
      await page.click('dialog[open] [data-action=down]'); await refused(page, 'stale_version');
      check('A stale reorder is refused and the queue is as the other session left it', same(await queue(a), afterBoth()));
      check('After the stale refusal the page reads Up Next again: the episode removed elsewhere is gone, the message stays',
        (await page.locator('[data-queue] [data-episode-id="' + gone2 + '"]').count()) === 0 && same(await ids(page, '[data-queue] [data-episode-id]', 'data-episode-id'), afterBoth())
        && /The page now shows the current state/.test(await text(page, '#status')));
      return 'Status "' + await text(page, '#status') + '"';
    });
    await step(page, 'Move down on "Test Like You Fly" again.', 'The reorder commits; the focus is back on the episode\'s ⋯ button.', async () => {
      await menu(page, '[data-queue] [data-episode-id="ep-lanternledger-009"] [data-row-menu]', 'down');
      const x = afterBoth(), i = x.indexOf('ep-lanternledger-009');
      x.splice(i, 2, x[i + 1], x[i]);
      check('The reorder commits', same(await queue(a), x) && same(await ids(page, '[data-queue] [data-episode-id]', 'data-episode-id'), x));
      check('After a write chosen in a menu re-renders the queue, the focus is on that episode\'s ⋯ button again, with aria-expanded false',
        await page.evaluate(() => document.activeElement?.matches('[data-queue] [data-episode-id="ep-lanternledger-009"] [data-row-menu][aria-expanded=false]')));
      return 'Status "' + await text(page, '#status') + '"';
    });

    // Lost response: the retry reuses the request, so the album is saved once.
    sequence('lost-response', 'Retry after a lost response', null);
    let dropped = false; const requestIds = [];
    await route(page, '#/album/alb-saltline-2');
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name === 'tidepool.library.save') requestIds.push(body.arguments.request_id);
      if (body.name === 'tidepool.library.save' && !dropped) { dropped = true; await reaches(r); return r.abort('connectionreset'); }
      return r.continue();
    });
    page.expected.push(/ERR_CONNECTION_RESET|Failed to load resource/);
    const albumSaves = async () => (await a.agent.call('tidepool.library.list', {id: PRIYA, item_type: 'album'})).items.filter(x => x.item_id === 'alb-saltline-2').length;
    await step(page, 'On "I quit" (HAIM) click "Save to Your Library"; the response is lost after Tidepool commits.', 'The page finds that Tidepool changed, sends the same request once more, and says that the album was saved, once.', async () => {
      await page.click('[data-action=save-album]'); await statusIs(page, 'saved, once');
      check('The album was saved although the page lost the response, and the page says so instead of "Try again"', (await albumSaves()) === 1 && /^Saved “I quit”/.test(await text(page, '#status')) && !/again/.test(await text(page, '#status')) && (await page.locator('[data-action=unsave-album]').count()) === 1);
      check('The question after a lost response is the same request, and saves nothing new', requestIds.length === 2 && requestIds[0] === requestIds[1]);
      return 'Status "' + await text(page, '#status') + '"';
    });
    await page.unroute('**/api/call');

    // Not found.
    sequence('not-found', 'Links to records that do not exist', null);
    for (const [hash, what] of [['#/episode/ep-no-such-episode', 'episode'], ['#/playlist/pl-no-such-playlist', 'playlist']]) {
      await step(page, 'Open a link to an ' + what + ' that does not exist (' + hash + ').', 'A not-found message and a way back Home.', async () => {
        await route(page, hash);
        check('An unknown ' + what + ' shows a not-found message', (await page.locator('[data-not-found]').count()) === 1);
        return await text(page, '[data-not-found]');
      });
    }

    // ================= N: every page by direct link, reload and back/forward (run A) =================
    const pageN = await open(a);
    const NAV_ROUTES = ['#/home', '#/search/HAIM', '#/search/HAIM/albums', '#/library/albums', '#/library/podcasts', '#/saved', '#/playlist/pl-priya-saturdays', '#/playlist/pl-family-car/settings', '#/playlist-new',
      '#/album/alb-saltline-1', '#/artist/art-saltline', '#/track/tr-saltline-01', '#/show/show-fieldnotes', '#/episode/ep-fieldnotes-112', '#/upnext', '#/downloads', '#/history', '#/notifications', '#/family', '#/member/mem-sam',
      '#/show/show-staticsignal', '#/episode/ep-staticsignal-071', '#/show/show-harborhours', '#/library', '#/show/show-lanternledger', '#/episode/ep-lanternledger-005', '#/plan', '#/plan/duo', '#/credits'];
    sequence('n-routes', 'Every page: direct link, reload, back and forward', REF.library);
    await step(pageN, 'Visit every page by its link, reload it, go to another page and come back with Back and Forward.', 'Each link, reload and Back/Forward shows the same page text; every picture loads.', async () => {
      const shown = () => pageN.evaluate(() => document.querySelector('#page').innerText.replace(/\s+/g, ' ').trim());
      const settle = async () => { await pageN.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && document.querySelector('#app').dataset.renders > 0); await pageN.waitForFunction(() => [...document.querySelectorAll('img')].every(i => i.complete)); };
      let previous = null;
      const titles = new Map(), texts = new Map();
      for (const hash of NAV_ROUTES) {
        await pageN.goto(new URL(hash, pageN.url()).href); await settle();
        const first = await shown(), at = await pageN.evaluate(() => location.hash);
        await pageN.reload(); await settle();
        const reloaded = await shown();
        const broken = await pageN.evaluate(() => [...document.querySelectorAll('img')].filter(i => !i.naturalWidth).length);
        (report.blank_covers ||= {})[hash] = await pageN.locator('.cover.blank').count();
        check('' + hash + ' returns the same page by a direct link and after a reload, with every picture loaded', at === hash && first === reloaded && first.length > 40 && !/Not found/.test(first.slice(0, 40)) && broken === 0);
        const tab = await pageN.title();
        titles.set(hash, tab);
        check('' + hash + ' names its page in the browser tab', / – Tidepool Audio$/.test(tab) && tab.length > ' – Tidepool Audio'.length);
        if (previous) {
          await pageN.goBack(); await settle();
          const back = await shown(), backAt = await pageN.evaluate(() => location.hash);
          await pageN.goForward(); await settle();
          check('Back and forward between ' + previous.hash + ' and ' + hash + ' return the same pages', backAt === previous.hash && back === previous.text && (await shown()) === first && (await pageN.evaluate(() => location.hash)) === hash);
        }
        // The page's own words, without the feed's text (Small Steps' notes name a Dr. Cynthia Null).
        if (hash === '#/episode/ep-lanternledger-005' || hash === '#/show/show-lanternledger') texts.set(hash, await pageN.evaluate(() => { let t = document.querySelector('#page').innerText; for (const x of document.querySelectorAll('[data-feed-text]')) if (x.innerText.trim()) t = t.split(x.innerText).join(' '); return t.replace(/\s+/g, ' ').trim(); }));
        previous = {hash, text: first};
      }
      // NASA's feed gives "Choreographing Astronaut Recovery" no episode number, so no page may show one for it.
      const noNumber = texts.get('#/episode/ep-lanternledger-005') || '', showList = texts.get('#/show/show-lanternledger') || '';
      check('An episode whose feed gives no number shows none: the page of "Choreographing Astronaut Recovery" gives its date, Mar 18, 2026, with no "Episode" label, and neither it nor its show\'s page prints "null" or "undefined" in its own words',
        /Choreographing Astronaut Recovery/.test(noNumber) && /Mar 18, 2026(?! · Episode)/i.test(noNumber) && !/\b(null|undefined)\b/.test(noNumber + ' ' + showList));
      check('The tab names an item page by its title (the album "Women in Music, Pt. III", the episode "HPR4615: Clicking through an audit")',
        titles.get('#/album/alb-saltline-1') === 'Women in Music, Pt. III – Tidepool Audio' && titles.get('#/episode/ep-staticsignal-071') === 'HPR4615: Clicking through an audit – Tidepool Audio');
      check('No page shows an album, artist or show tile without its picture: .cover.blank counts 0 on each of the ' + NAV_ROUTES.length + ' pages', Object.values(report.blank_covers).every(n => n === 0));
      return NAV_ROUTES.length + ' pages visited, .cover.blank 0 on each; tabs: ' + [...titles.values()].slice(0, 6).join(' | ') + ', …';
    });
    await step(pageN, 'At 1360, 800 and 390 px wide, open Home, an album and Up Next, scroll to the end of the page and click "Credits" in its footer.', 'The link is in view at the foot of every page at every width, and opens Credits.', async () => {
      const seen = [];
      for (const width of [1360, 800, 390]) {
        await pageN.setViewportSize({width, height: width === 390 ? 844 : 900});
        for (const hash of ['#/home', '#/album/alb-saltline-1', '#/upnext']) {
          await route(pageN, hash);
          const link = pageN.locator('[data-footer-credits]');
          await link.scrollIntoViewIfNeeded();
          const box = await link.boundingBox();
          check('The Credits link is in the page at ' + width + ' px (' + hash + ')', (await link.count()) === 1 && box && box.x >= 0 && box.x + box.width <= width && await link.isVisible());
          await act(pageN, () => link.click());
          check('The footer link opens Credits at ' + width + ' px (' + hash + ')', new URL(pageN.url()).hash === '#/credits' && (await pageN.locator('[data-credit-file]').count()) > 0);
          seen.push(width + ' ' + hash);
        }
      }
      await pageN.setViewportSize(DESKTOP);
      return seen.length + ' pages: ' + await text(pageN, '[data-footer]');
    });
    await step(pageN, 'Open Credits from the sidebar.', 'The credit for each real show\'s text, then a list of every photograph with its Commons page, author and licence.', async () => {
      await nav(pageN, 'credits');
      const rows = await pageN.locator('[data-credit-file]').count(), links = await pageN.locator('[data-credit-source]').evaluateAll(xs => xs.map(x => x.href));
      const credits = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/credits.json'), 'utf8')).pictures;
      check('Credits lists every shipped photograph, each linked to its Commons page, with its author and licence', rows === Object.keys(credits).length && rows > 100 && links.every(h => /^https:\/\/commons\.wikimedia\.org\//.test(h)));
      const note = await text(pageN, '[data-note=picture-credits]'), body = await text(pageN, '#page');
      check('Credits says what the pictures are (artist portraits, no album covers) and names the catalogue\'s sources', /portrait of the artist/.test(note) && /album covers are not free to reuse/.test(note)
        && /Hacker Public Radio \(CC BY-SA 4\.0\)/.test(await text(pageN, '[data-note=catalogue-sources]')) && !/stands in for|invented|stand-in/i.test(body));
      check('Credits is in the sidebar and marked as the current page', (await pageN.getAttribute('.tp-nav a[data-nav=credits]', 'aria-current')) === 'page');
      return rows + ' pictures, e.g. ' + (await text(pageN, '[data-credit-file]'));
    });

    await step(pageN, 'Page each long list to its end with "Show more": the episodes found for a search, every episode of Hacker Public Radio, the listening history 200 at a time, and the notifications.',
      'Each list grows by a page per click until its button is gone; it then shows as many rows as the tool\'s total, and its last row is the last item MCP lists.', async () => {
      const lastOf = async (name, args, key, idKey) => { const t = (await a.agent.call(name, {...args, limit: 1})).total; return {total: t, last: (await a.agent.call(name, {...args, limit: 1, offset: t - 1}))[key][0][idKey]}; };
      const toEnd = async () => { let clicks = 0; while (await pageN.locator('[data-action=show-more]').count()) { await act(pageN, () => pageN.click('[data-action=show-more]')); clicks++; } return clicks; };
      const done = [];
      // A search whose episodes fill several pages.
      const want = await lastOf('tidepool.catalog.search', {query: SEARCH_PAGED, item_type: 'episode'}, 'results', 'episode_id');
      await route(pageN, '#/search/' + encodeURIComponent(SEARCH_PAGED) + '/episodes');
      const sc = await toEnd(), sRows = await pageN.locator('[data-section=episodes] [data-episode-id]').evaluateAll(xs => xs.map(x => x.dataset.episodeId));
      check('Search "' + SEARCH_PAGED + '" pages to its last episode (' + want.total + ' results, ' + sc + ' clicks)', want.total > 50 && sRows.length === want.total && sRows.at(-1) === want.last);
      done.push('search ' + sRows.length + '/' + want.total);
      // Hacker Public Radio: See all, then Show more.
      const ep = await lastOf('tidepool.shows.get_episodes', {show_id: 'show-staticsignal'}, 'episodes', 'episode_id');
      await route(pageN, '#/show/show-staticsignal');
      await act(pageN, () => pageN.click('[data-action=all-episodes]'));
      const ec = await toEnd(), eRows = await pageN.locator('.ep-list [data-episode-id]').evaluateAll(xs => xs.map(x => x.dataset.episodeId));
      check('Hacker Public Radio\'s page lists every episode, to the oldest (' + ep.total + ', ' + ec + ' clicks)', ep.total > 200 && eRows.length === ep.total && eRows.at(-1) === ep.last);
      done.push('show ' + eRows.length + '/' + ep.total);
      // History, 200 at a time.
      const hi = await lastOf('tidepool.history.list', {id: PRIYA}, 'sessions', 'session_id');
      await nav(pageN, 'history');
      await pageN.selectOption('select[name=limit]', '200');
      await act(pageN, () => pageN.click('[data-action=filter-history]'));
      const hc = await toEnd(), hRows = await pageN.locator('[data-session-id]').evaluateAll(xs => xs.map(x => x.dataset.sessionId));
      check('History pages to Priya\'s first session (' + hi.total + ' sessions, ' + hc + ' clicks)', hi.total > 200 && hRows.length === hi.total && hRows.at(-1) === hi.last);
      done.push('history ' + hRows.length + '/' + hi.total);
      // Notifications.
      const no = await lastOf('tidepool.notifications.list', {id: PRIYA}, 'notifications', 'notice_id');
      await route(pageN, '#/notifications/all');
      const nc = await toEnd(), nRows = await pageN.locator('[data-notice-id]').evaluateAll(xs => xs.map(x => x.dataset.noticeId));
      check('Notifications page to the oldest notice (' + no.total + ', ' + nc + ' clicks)', no.total > 100 && nRows.length === no.total && nRows.at(-1) === no.last);
      done.push('notifications ' + nRows.length + '/' + no.total);
      return done.join('; ');
    });

    // The answers planted below are given to family.get, which the page's 3 s shared-state check also reads. For these steps
    // the tab is put in the background (document.hidden, as when another tab is in front), where that check waits, so the
    // planted answers reach only the page's own reads; the tab comes back to the front after them.
    const background = async (p, on) => {
      await p.evaluate(on => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => on}); document.dispatchEvent(new Event('visibilitychange')); }, on);
      if (on) await p.waitForTimeout(600);
    };
    await background(pageN, true);
    await step(pageN, 'Open Home while the Host refuses the first family.get with 403 "Business operation not permitted", as it does when Core\'s lock times out under an Agent\'s back-to-back reads.',
      'The page retries the refused read after a short wait and shows Home with no error; a 403 for a tool it did not discover would not be retried.', async () => {
      let injected = 0;
      await pageN.route('**/api/call', async (r, req) => {
        let name = null; try { name = JSON.parse(req.postData() || '{}').name; } catch {}
        if (name === 'tidepool.family.get' && injected === 0) { injected++; return r.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify({error: 'Business operation not permitted'})}); }
        return r.fallback();
      });
      const before = report.lock_retries || 0;
      await route(pageN, '#/home');
      await pageN.unroute('**/api/call');
      const errors = await pageN.locator('#status[data-error=true]').count(), body = await text(pageN, '#page');
      check('After one injected lock 403 the page retried and shows Home with no error', injected === 1 && (report.lock_retries || 0) > before && errors === 0 && !/could not be loaded/i.test(body) && /Continue listening/.test(body));
      return 'injected ' + injected + ', retries logged ' + ((report.lock_retries || 0) - before) + '; ' + body.slice(0, 80);
    });

    // Planted refusal chains (the retry standard): what the Host answers while another client holds Core's lock.
    // The Host's and Core's own words, none of which may reach the page.
    const RAW = /Business operation not permitted|App is locked|Tool discovery failed|MCP request|-32001|Invalid request token|Access link required|Open the access link printed|App handler failed|internal_error|inputSchema|outputSchema/;
    const plant = async (plan) => {
      const used = {tools: 0, call: 0};
      await pageN.route('**/api/tools', async r => { const x = plan.tools?.[used.tools++]; return x ? r.fulfill({status: x[0], contentType: 'application/json', body: JSON.stringify({error: x[1]})}) : r.fallback(); });
      await pageN.route('**/api/call', async (r, req) => {
        let name = null; try { name = JSON.parse(req.postData() || '{}').name; } catch {}
        if (name !== 'tidepool.family.get') return r.fallback();
        const x = plan.call?.[used.call++]; return x ? r.fulfill({status: x[0], contentType: 'application/json', body: JSON.stringify({error: x[1]})}) : r.fallback();
      });
      return used;
    };
    const unplant = async () => { await pageN.unroute('**/api/tools'); await pageN.unroute('**/api/call'); };
    const screen = async () => (await text(pageN, '#page')) + ' ' + (await text(pageN, '#status'));
    const FORBID = [403, 'Business operation not permitted'], LOCKED = [400, 'App is locked; retry later. No write was committed.'], NODISC = [400, 'Tool discovery failed'];
    await step(pageN, 'Open Up Next while the Host refuses family.get four times in a row with 403 "Business operation not permitted", then answers.',
      'The page waits through its backoff and shows Up Next; nothing about the refusals reaches the screen.', async () => {
      const used = await plant({call: [FORBID, FORBID, FORBID, FORBID]}), t0 = Date.now();
      await route(pageN, '#/upnext'); await unplant();
      const shown = await screen(), errors = await pageN.locator('#status[data-error=true]').count();
      check('Four 403s, then success: Up Next shows and no error or raw text reaches the screen', used.call >= 5 && errors === 0 && !RAW.test(shown) && /Up Next/.test(shown));
      return used.call + ' family.get answers (4 refused), ' + Math.round((Date.now() - t0) / 100) / 10 + ' s';
    });
    await step(pageN, 'Open History, then click Refresh (which reads the tool list again) while the Host answers 400 "Tool discovery failed" to /api/tools, then 400 "App is locked" and 403 to family.get.',
      'The page retries each and shows History; no raw text of any refusal reaches the screen.', async () => {
      await route(pageN, '#/history');
      const used = await plant({tools: [NODISC], call: [LOCKED, FORBID]});
      await refreshPage(pageN); await unplant();
      const shown = await screen(), errors = await pageN.locator('#status[data-error=true]').count();
      check('A 400/403 mix on /api/tools and /api/call shows History with no raw text', used.tools >= 2 && used.call >= 3 && errors === 0 && !RAW.test(shown) && /Listening history/.test(shown));
      return 'tools ' + used.tools + ', family.get ' + used.call;
    });
    await step(pageN, 'Open Home while the Host keeps refusing family.get past the page\'s retry budget, then click Try again once it answers.',
      'The page shows a calm "Tidepool is busy" view with Try again and no raw text; Try again shows Home.', async () => {
      pageN.expected = [/status of 403/];
      const used = await plant({call: Array(8).fill(FORBID)});
      await route(pageN, '#/home');
      const busy = await screen(), view = await pageN.locator('[data-busy]').count(), errors = await pageN.locator('#status[data-error=true]').count(), busyTitle = await pageN.title();
      await unplant(); pageN.expected = [];
      await act(pageN, () => pageN.click('[data-action=try-again]'));
      const after = await screen();
      check('Out of retries the page says Tidepool is busy, with Try again and no raw text', view === 1 && errors === 0 && /Tidepool is busy/.test(busy) && !RAW.test(busy) && used.call >= 5);
      check('The busy page has its own tab title', busyTitle === 'Tidepool is busy – Tidepool Audio');
      check('Try again shows Home once Tidepool answers', /Continue listening/.test(after) && !RAW.test(after));
      return busy.slice(0, 120);
    });
    await step(pageN, 'Hold Core\'s own lock for 3.2 s (longer than its 2.5 s wait) while clicking Up Next in the sidebar.',
      'The page rides out the lock and shows Up Next; no banner or error appears.', async () => {
      const lock = path.join(a.stateDir, a.run || 'browser-tidepool-commute', 'tidepool.lock');
      const held = Date.now() + 3200;
      while (true) { try { fs.mkdirSync(lock); break; } catch (e) { if (e.code !== 'EEXIST') throw e; await new Promise(r => setTimeout(r, 20)); } }
      const release = new Promise(r => setTimeout(() => { fs.rmdirSync(lock); r(); }, Math.max(0, held - Date.now())));
      await nav(pageN, 'upnext'); await release;
      const shown = await screen(), errors = await pageN.locator('#status[data-error=true], .banner.error').count();
      check('With the lock held 3.2 s during a navigation, Up Next shows with no banner and no raw text', errors === 0 && !RAW.test(shown) && /Up Next/.test(shown) && new URL(pageN.url()).hash === '#/upnext');
      return 'lock held 3.2 s; ' + shown.slice(0, 80);
    });
    await step(pageN, 'Open History while the Host answers family.get with 403 "Invalid request token" (its session no longer matches the page).',
      'The page does not retry; it says calmly that the session expired, with a Reload button, and never the Host\'s text.', async () => {
      pageN.expected = [/status of 403/];
      const used = await plant({call: [[403, 'Invalid request token'], [403, 'Invalid request token']]});
      await route(pageN, '#/history');
      const shown = await screen(), view = await pageN.locator('[data-session-expired]').count();
      check('The session-expired page has its own tab title', (await pageN.title()) === 'Session expired – Tidepool Audio');
      await unplant(); pageN.expected = [];
      check('A 403 "Invalid request token" is not retried and shows "Your session expired. Reload the page to continue." with no raw text', used.call === 1 && view === 1
        && /Your session expired\. Reload the page to continue\./.test(shown) && !RAW.test(shown));
      return 'family.get answered ' + used.call + ' time; ' + shown.slice(0, 100);
    });
    await step(pageN, 'Click Reload.', 'The page starts a new session and shows History.', async () => {
      // Reload starts the page again, so its render count starts again too.
      await Promise.all([pageN.waitForEvent('load'), pageN.click('[data-action=reload]')]); await after(pageN, 0);
      const reloaded = await screen();
      check('Reload after an expired session shows the page again', /Listening history/.test(reloaded) && !RAW.test(reloaded) && (await pageN.locator('[data-session-expired]').count()) === 0);
      return reloaded.slice(0, 100);
    });
    await step(pageN, 'Open Up Next while the Host answers family.get with 401 "Access link required", as it does after the Host was restarted.',
      'The page does not retry; it says calmly that the session has ended and to open Tidepool again from the link, never the Host\'s text.', async () => {
      await background(pageN, true);   // a new document since Reload
      pageN.expected = [/status of 401/];
      const used = await plant({call: [[401, 'Access link required'], [401, 'Access link required']]});
      await route(pageN, '#/upnext');
      const shown = await screen(), view = await pageN.locator('[data-access-link]').count();
      check('The access-link page has its own tab title', (await pageN.title()) === 'Session ended – Tidepool Audio');
      await unplant(); pageN.expected = [];
      check('A 401 "Access link required" is not retried and shows "Your session has ended. Open Tidepool again from your link." with no raw text', used.call === 1 && view === 1
        && /Your session has ended\. Open Tidepool again from your link\./.test(shown) && !RAW.test(shown));
      return 'family.get answered ' + used.call + ' time; ' + shown.slice(0, 100);
    });
    await step(pageN, 'Click Refresh once the Host answers again.', 'The page shows Up Next.', async () => {
      await act(pageN, () => pageN.click('[data-action=refresh]'));
      const back = await screen();
      check('Refresh after the access-link message shows the page again', /Up Next/.test(back) && !RAW.test(back) && (await pageN.locator('[data-access-link]').count()) === 0);
      return back.slice(0, 100);
    });

    await background(pageN, false);

    // The page sampled every 20 ms: aria-busy, the status line, the address, whether the calm session page shows, whether the
    // header Refresh is held (aria-disabled), and whether any control that can start a write is enabled: write buttons,
    // the ⋯ menu openers, an open menu's write items, a confirmation's confirming button, the device and playlist choices,
    // and the fields of a form that writes (wx names the first one found enabled).
    const WRITE_CAPABLE = '#app [data-write], #app [data-track-menu], #app [data-episode-menu], #app [data-row-menu], dialog[open] button[role=menuitem], dialog[open] [data-action=dialog-ok], '
      + 'dialog[open] button[data-device], dialog[open] button[data-playlist-choice], #page form:has([data-write]) :is(input, textarea, select)';
    const sampleOn = pg => pg.evaluate(sel => {
      const app = document.querySelector('#app'), s = document.querySelector('#status'); window.__w = []; clearInterval(window.__wp);
      window.__wp = setInterval(() => {
        const on = [...document.querySelectorAll(sel)].find(x => !x.disabled && !x.hasAttribute('data-off') && x.getAttribute('aria-disabled') !== 'true');
        window.__w.push({t: Math.round(performance.now()), busy: app.getAttribute('aria-busy'), status: s.textContent.trim(), code: s.dataset.code || '', w: !!on,
          wx: on ? on.tagName.toLowerCase() + '[' + (on.dataset.action || on.name || '') + ']' : '', rf: document.querySelector('[data-action=refresh]')?.getAttribute('aria-disabled') === 'true',
          gone: !!document.querySelector('[data-access-link], [data-session-expired]'), hash: location.hash, h2: document.querySelector('#page h2')?.textContent.trim() || '', title: document.title});
      }, 20);
    }, WRITE_CAPABLE);
    const sampleOff = pg => pg.evaluate(() => { clearInterval(window.__wp); return window.__w; });

    // A real Host restart: a Host of its own, closed and started again on the same port and state folder. The Host keeps
    // sessions in memory, so the open page has none any more; the new Host prints a new access link, which is pasted into the
    // same tab (a change of the fragment only, so the page does not load again).
    const restartPort = PORT_BASE + hosts.length, restartRun = 'browser-tidepool-restart';
    const firstHost = await startTidepool({run: restartRun, port: restartPort});
    hosts.push(firstHost);
    report.runs[restartRun] = {account: 'priya', profile: 'sandbox', clock: report.dataset_clock, state_dir: path.basename(firstHost.stateDir), restarted: true};
    const pageX = await open(firstHost);
    const screenX = async () => (await text(pageX, '#page')) + ' ' + (await text(pageX, '#status'));
    let secondHost = null;
    await step(pageX, 'Restart the Host (the same port and state folder) and wait, without clicking, in the tab that was already open.',
      'Within a few seconds the page shows by itself that the session has ended (its 3 s check met the new Host\'s 401), calmly and under its own tab title, never the Host\'s text; then it stops checking: no request for 10 s, even when the tab takes the focus or comes back into view.', async () => {
      pageX.expected = [/status of 401/, /ERR_CONNECTION_REFUSED|Failed to load resource/];
      await pageX.evaluate(() => { window.tidepoolSameTab = true; });
      let refused401 = 0; const on401 = res => { if (res.status() === 401) refused401++; };
      pageX.on('response', on401);
      await firstHost.close();
      secondHost = await startTidepool({run: restartRun, port: restartPort, stateDir: firstHost.stateDir});
      hosts[hosts.indexOf(firstHost)] = secondHost;
      await pageX.waitForSelector('[data-access-link]', {timeout: 30000});
      const shown = await screenX(), title = await pageX.title();
      // The check also runs when the tab comes back into view or takes the focus: both are fired in the quiet window.
      let later = 0; const count = r => { if (new URL(r.url()).pathname.startsWith('/api/')) later++; };
      pageX.on('request', count);
      await pageX.waitForTimeout(3500);
      await pageX.evaluate(() => { window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange')); });
      await pageX.waitForTimeout(6500);
      pageX.off('request', count); pageX.off('response', on401);
      check('After a real Host restart the open page shows the access-link page by itself, with no raw text and its own tab title, after one 401, and its 3 s check stops: no request in 10 s, focus and visibility events included',
        secondHost.accessUrl !== firstHost.accessUrl && /Your session has ended\. Open Tidepool again from your link\./.test(shown) && !RAW.test(shown) && title === 'Session ended – Tidepool Audio' && later === 0 && refused401 === 1);
      return 'restarted on the same port; ' + refused401 + ' answer 401, then ' + later + ' requests in the 10 s after (focus and visibility fired); ' + shown.slice(0, 100);
    });
    await step(pageX, 'Open History in that tab.', 'The page still says calmly that the session has ended, never the Host\'s text.', async () => {
      await route(pageX, '#/history');
      const shown = await screenX(), view = await pageX.locator('[data-access-link]').count();
      check('After a real Host restart the open page shows the access-link message with no raw text', view === 1 && /Your session has ended\. Open Tidepool again from your link\./.test(shown) && !RAW.test(shown));
      return shown.slice(0, 100);
    });
    await step(pageX, 'Paste the access link from before the restart into the same tab.', 'The page keeps the calm message; the earlier link opens nothing.', async () => {
      pageX.expected = [/status of 40[13]/];
      await act(pageX, () => pageX.goto(firstHost.accessUrl));
      const shown = await screenX(), view = await pageX.locator('[data-access-link]').count();
      check('An access link from before the restart, pasted into the same tab, shows the access-link message with no raw text', view === 1 && !RAW.test(shown) && await pageX.evaluate(() => window.tidepoolSameTab === true));
      return shown.slice(0, 100);
    });
    await step(pageX, 'Paste the new access link the Host printed into the same tab.', 'The page opens a new session in the same tab and shows Home, without the link in the address.', async () => {
      await opened(pageX, secondHost.accessUrl);
      pageX.expected = [];
      const shown = await screenX(), url = new URL(pageX.url());
      check('The new access link pasted into the same tab opens a session and shows Home, with the page loaded anew by itself so that nothing of the session before is held, and the token gone from the address',
        /Continue listening/.test(shown) && !RAW.test(shown) && (await pageX.locator('[data-access-link]').count()) === 0
        && await pageX.evaluate(() => window.tidepoolSameTab === undefined) && url.hash === '#/home' && !/access=/.test(pageX.url()));
      const again = await pageX.waitForRequest(r => { try { return r.postDataJSON()?.name === 'tidepool.family.get'; } catch { return false; } }, {timeout: 30000}).then(() => true, () => false);
      check('With the new session the page\'s 3 s check runs again', again);
      return url.hash + '; ' + shown.slice(0, 100);
    });
    await step(pageX, 'In that tab, open Up Next and choose Move down on the first episode; while the write is held, restart the Host again (the same port and state folder); then let the write go.',
      'The write meets the new Host\'s 401: the page stays busy with every write control off until the calm "Session ended" page is drawn, at once, never the page before it released under the message; the newest access link then opens a session again.', async () => {
      pageX.expected = [/status of 401/, /ERR_CONNECTION_REFUSED|Failed to load resource/];
      await route(pageX, '#/upnext');
      await pageX.locator('#page [data-row-menu]').first().click(); await pageX.waitForSelector('dialog[open] [data-action=down]');
      let release, held = false; const gate = new Promise(z => { release = z; });
      await pageX.route('**/api/call', async r => { let n = ''; try { n = r.request().postDataJSON()?.name || ''; } catch {} if (!held && /upnext\.set/.test(n)) { held = true; await gate; } try { await r.fallback(); } catch {} });
      await sampleOn(pageX);
      await pageX.click('dialog[open] [data-action=down]');
      await pageX.waitForFunction(() => document.querySelector('#status').textContent.trim() === 'Saving…');
      await secondHost.close();
      const thirdHost = await startTidepool({run: restartRun, port: restartPort, stateDir: firstHost.stateDir});
      hosts[hosts.indexOf(secondHost)] = thirdHost;
      release();
      await pageX.waitForSelector('[data-access-link]', {timeout: 30000});
      await pageX.waitForTimeout(600);
      const rs = await sampleOff(pageX); await pageX.unroute('**/api/call');
      // From the moment the write is pending (the menu has closed and the page is busy) to the calm page.
      const words = await text(pageX, '#status'), from = rs.findIndex(x => x.status === 'Saving…'), cut = rs.findIndex(x => x.gone), before = rs.slice(from, cut);
      const bad = before.find(x => x.busy !== 'true' || x.w);
      check('The session ending during a held write: every 20 ms sample from "Saving…" to the calm "Session ended" page is busy with no write control enabled (' + before.length + ' samples' + (bad ? '; first not: ' + JSON.stringify(bad) : '') + '), and the calm page then stays',
        held && from >= 0 && cut > from && !bad && rs.slice(cut).every(x => x.gone && !x.w) && /Your session has ended\. Open Tidepool again from your link\./.test(words) && !RAW.test(words));
      await opened(pageX, thirdHost.accessUrl);
      pageX.expected = [];
      const back = await screenX();
      check('The page then says that it is not known whether the change made before the restart was saved', /not known whether that was saved/.test(await text(pageX, '#status')) && (await pageX.evaluate(() => sessionStorage.getItem('tidepool.write'))) === null);
      check('The newest access link opens a session again in the same tab', /Continue listening/.test(back) && (await pageX.locator('[data-access-link]').count()) === 0);
      return before.length + ' samples of "[busy] ' + (before.at(-1)?.status || '') + '" with no write control enabled, then "' + words.slice(0, 70) + '"; the newest link opens ' + new URL(pageX.url()).hash;
    });

    // ================= G: the GUI round of 2026-12-16 (run A): addresses, tab titles, loading, shared state, menus, forms =================
    sequence('gui-details', 'Malformed and empty addresses, tab titles, the loading state, changes made elsewhere, menus, forms and wording', null);
    const pageView = p => p.evaluate(() => ({title: document.title, status: document.querySelector('#status')?.textContent || '', notFound: document.querySelectorAll('[data-not-found]').length,
      h2: document.querySelector('#page h2')?.textContent || '', view: document.querySelector('#app')?.dataset.view, text: document.querySelector('#page')?.innerText.replace(/\s+/g, ' ').trim() || ''}));
    const pageErrors = () => report.console.filter(c => c.type === 'pageerror').length;
    const BAD = ['artist', 'album', 'show', 'episode', 'playlist', 'track', 'member', 'search'].map(v => '#/' + v + '/%E0%A4%A').concat(['#/%E0%A4%A']);
    await step(pageN, 'Open an address with a malformed escape for every view that takes an ID and for search (' + BAD.join(', ') + '), each from the page before it; then click Up Next in the sidebar.',
      'Each shows Not found under the tab title "Not found – Tidepool Audio", with no page error, never the page before it, and no claim that it is up to date; the click after them opens Up Next.', async () => {
      const errors = pageErrors(), seen = [];
      await route(pageN, '#/home');
      for (const h of BAD) {
        await route(pageN, h);
        const v = await pageView(pageN);
        seen.push(h + ' ' + (v.notFound ? 'Not found' : v.h2));
        check('' + h + ' shows Not found with its own tab title and no "Up to date."', v.notFound === 1 && v.title === 'Not found – Tidepool Audio' && v.status !== 'Up to date.' && !/Continue listening/.test(v.text));
      }
      await nav(pageN, 'upnext');
      const up = await pageView(pageN);
      check('No malformed address raised a page error, and the click after them opens Up Next', pageErrors() === errors && up.h2 === 'Up Next' && up.title === 'Up Next – Tidepool Audio' && up.status === 'Up to date.');
      return seen.join('; ') + '; then Up Next: "' + up.title + '"';
    });
    await step(pageN, 'In a new tab of the same browser (it has the session cookie, no access link), open #/artist/%E0%A4%A directly and click History. Then, in the first tab, open #/show/%E0%A4%A and paste the access link the Host printed.',
      'The new tab shows Not found and the click after it opens History, because the page reads its session before it reads the address; in the first tab the pasted link opens a session and shows Home, in the same document.', async () => {
      const tab = await pageN.context().newPage();
      tab.on('pageerror', e => report.console.push({run: a.run, type: 'pageerror', text: e.message, expected: false}));
      await tab.goto(new URL('/#/artist/%E0%A4%A', pageN.url()).href); await after(tab, 0);
      const cold = await pageView(tab);
      await nav(tab, 'history');
      const next = await pageView(tab);
      await tab.close();
      check('A malformed address opened directly shows Not found, and the next click works', cold.notFound === 1 && cold.title === 'Not found – Tidepool Audio' && next.h2 === 'History' && next.title === 'History – Tidepool Audio');
      await route(pageN, '#/show/%E0%A4%A');
      await pageN.evaluate(() => { window.tidepoolSameDocument = true; });
      await act(pageN, () => pageN.goto(a.accessUrl));
      const home = await pageView(pageN);
      check('The access link pasted after a malformed address opens a session and shows Home in the same document, with the token gone from the address',
        await pageN.evaluate(() => window.tidepoolSameDocument === true && location.hash === '#/home') && /Continue listening/.test(home.text) && home.title === 'Home – Tidepool Audio');
      return 'new tab: "' + cold.title + '", then "' + next.title + '"; first tab after the link: "' + home.title + '"';
    });
    const EMPTY = ['artist', 'album', 'show', 'episode', 'playlist', 'track', 'member'].map(v => '#/' + v + '/');
    await step(pageN, 'Open addresses with an empty ID (' + EMPTY.join(', ') + '), an unknown view (#/nonsense), then searches of nothing (#/search/ and #/search/%20%20).',
      'Every empty ID and unknown address shows Not found under its own tab title, never Home or a message about missing fields; an empty search shows the Search page with nothing found, never "results for “ ”".', async () => {
      const seen = [];
      for (const h of [...EMPTY, '#/nonsense']) {
        await route(pageN, h);
        const v = await pageView(pageN);
        seen.push(h + ' ' + (v.notFound ? 'Not found' : v.h2));
        check('' + h + ' shows Not found with its own tab title', v.notFound === 1 && v.title === 'Not found – Tidepool Audio' && v.view === 'not-found' && !/missing or not valid/.test(v.status + v.text));
      }
      for (const h of ['#/search/', '#/search/%20%20']) {
        await route(pageN, h);
        const v = await pageView(pageN);
        seen.push(h + ' ' + v.h2);
        check('' + h + ' is an empty search: the Search page, no results', v.h2 === 'Search' && (await pageN.locator('[data-count]').count()) === 0 && !/results for/.test(v.text) && v.title === 'Search – Tidepool Audio');
      }
      return seen.join('; ');
    });
    await step(pageN, 'Open Up Next while the read of the queue loses its connection, then click Try again.',
      'The page says "This page couldn’t load" under that tab title, not the page before it; Try again shows Up Next.', async () => {
      await route(pageN, '#/home');
      let cut = 0;
      await pageN.route('**/api/call', async (r, req) => {
        let name = null; try { name = JSON.parse(req.postData() || '{}').name; } catch {}
        if (name === 'tidepool.upnext.get' && cut++ === 0) return r.abort('connectionreset');
        return r.fallback();
      });
      pageN.expected = [/ERR_CONNECTION_RESET|Failed to load resource/];
      await route(pageN, '#/upnext');
      const failed = await pageView(pageN);
      await pageN.unroute('**/api/call');
      await act(pageN, () => pageN.click('[data-action=try-again]'));
      pageN.expected = [];
      const again = await pageView(pageN);
      check('A page whose read failed says so under its own tab title, not the page before it', cut >= 1 && failed.title === 'This page couldn’t load – Tidepool Audio' && (await pageN.locator('[data-load-error]').count()) === 0
        && /couldn’t load/.test(failed.h2) && !/Continue listening/.test(failed.text));
      check('Try again shows Up Next', again.h2 === 'Up Next' && again.title === 'Up Next – Tidepool Audio');
      return '"' + failed.title + '" (' + failed.status + '); then "' + again.title + '"';
    });
    await step(pageN, 'From Up Next, open Houston We Have a Podcast (the show page reads twenty episodes\' notes, the slowest page) and watch the page while it loads.',
      'At once the page shows loading placeholders and the status line says "Loading…", never Up Next with "Up to date."; when the show has been read the status says "Up to date.". The page change reads family.get and the show\'s own data, but not the tool list, playlists, library or follows, since nothing changed.', async () => {
      const reqs = [], onReq = r => { const u = new URL(r.url()); if (u.pathname === '/api/tools') reqs.push('tools'); else if (u.pathname === '/api/call') { try { reqs.push(JSON.parse(r.postData() || '{}').name.replace('tidepool.', '')); } catch {} } };
      pageN.on('request', onReq);
      const n = await renders(pageN), t0 = Date.now();
      await pageN.evaluate(() => { location.hash = '#/show/show-fieldnotes'; });
      await pageN.waitForFunction(() => document.querySelector('[data-loading]') && document.querySelector('#status').textContent === 'Loading…', null, {timeout: 2000});
      const mid = await pageView(pageN);
      await after(pageN, n);
      pageN.off('request', onReq);
      const done = await pageView(pageN), took = Date.now() - t0;
      check('While the show page loads, placeholders replace Up Next and the status says "Loading…", and the tab no longer names Up Next', mid.status === 'Loading…' && !/Up Next/.test(mid.h2 + mid.text) && mid.title === 'Tidepool Audio');
      check('Once read, the show page says "Up to date."', done.h2 === 'Houston We Have a Podcast' && done.status === 'Up to date.' && done.title === 'Houston We Have a Podcast – Tidepool Audio');
      check('The page change read family.get once and no tool list, playlists, library or follows', reqs.filter(x => x === 'family.get').length >= 1 && !reqs.some(x => ['tools', 'playlists.list', 'library.list', 'follows.list'].includes(x)));
      return (took / 1000).toFixed(1) + ' s; while loading: status "' + mid.status + '", tab "' + mid.title + '"; reads: ' + reqs.length + ' (' + [...new Set(reqs)].join(', ') + ')';
    });
    await step(pageN, 'Open NASA\'s Curious Universe (followed) and put the focus in "Automatic downloads". A separate Agent MCP session unfollows the show. Then choose "Newest 2 episodes" and click "Save settings".',
      'While the field has the focus the page keeps its settings and says on the status line that something changed elsewhere; Save is refused as stale, and the page then reads the show again: no settings, and "+ Follow".', async () => {
      await route(pageN, '#/show/show-harborhours');
      await pageN.focus('[data-follow-settings] select[name=auto_download_count]');
      const r = await a.write('tidepool.follows.remove', {id: PRIYA, show_id: 'show-harborhours'});
      await pageN.waitForFunction(() => document.querySelector('#status')?.dataset.code === 'changed_elsewhere', null, {timeout: 10000});
      check('While a field has the focus the page keeps what it shows and says it changed elsewhere', r.status === 'committed' && (await pageN.locator('[data-follow-settings]').count()) === 1);
      await pageN.selectOption('[data-follow-settings] select[name=auto_download_count]', '2');
      await pageN.click('[data-action=save-follow-settings]'); await refused(pageN, 'stale_version');
      check('Save on a show unfollowed elsewhere is refused as stale, and the page then shows the show unfollowed: no settings, "+ Follow"',
        (await pageN.locator('[data-follow-settings]').count()) === 0 && (await pageN.locator('[data-action=follow]').count()) === 1
        && !(await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.some(f => f.show_id === 'show-harborhours'));
      return 'Status "' + await text(pageN, '#status') + '"';
    });
    await step(pageN, 'Click on the page (nothing in use), and let the separate session follow the show again.', 'Within a few seconds the page shows Following and the show\'s settings by itself.', async () => {
      await pageN.click('#page h2');
      const t0 = Date.now();
      await a.write('tidepool.follows.add', {id: PRIYA, show_id: 'show-harborhours'});
      // The show page is the slowest to read (twenty episodes' notes, about 7 s under load), on top of up to 3 s until the next check.
      await pageN.waitForSelector('[data-follow-settings]', {timeout: 30000});
      check('A follow made elsewhere appears on the open page by itself', (await pageN.locator('[data-action=unfollow]').count()) === 1);
      return 'shown after ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s: ' + await text(pageN, '.action-row');
    });
    await step(pageN, 'With Home open and idle, the page\'s own 3 s checks lose their connection twice in a row (planted), then answer again.',
      'After two failed checks the status line says it couldn’t check for changes and keeps trying, with no error page and no Host text; when a check succeeds it says "Up to date." again.', async () => {
      await route(pageN, '#/home');
      let cut = 0;
      await pageN.route('**/api/call', async (r, req) => {
        let name = null; try { name = JSON.parse(req.postData() || '{}').name; } catch {}
        if (name === 'tidepool.family.get') { cut++; return r.abort('connectionreset'); }
        return r.fallback();
      });
      pageN.expected = [/ERR_CONNECTION_RESET|Failed to load resource/];
      await pageN.waitForFunction(() => document.querySelector('#status')?.dataset.code === 'sync_failed', null, {timeout: 30000});
      const warned = await pageView(pageN);
      await pageN.unroute('**/api/call');
      await pageN.waitForFunction(() => document.querySelector('#status')?.textContent === 'Up to date.', null, {timeout: 10000});
      pageN.expected = [];
      check('Two failed checks in a row say so on the status line, calmly, and the page stays', cut >= 2 && /Couldn’t check for changes/.test(warned.status) && !RAW.test(warned.status + warned.text)
        && /Continue listening/.test(warned.text) && (await pageN.locator('[data-load-error], [data-busy]').count()) === 0);
      return cut + ' checks cut; "' + warned.status + '", then "Up to date."';
    });
    const saturdays = (await playlist(a, 'pl-priya-saturdays')).tracks.map(t => t.track_id);
    const album = (await a.agent.call('tidepool.catalog.get_item', {item_id: 'alb-saltline-1'})).item, addMe = album.tracks.find(t => !saturdays.includes(t.track_id));
    await step(pageN, 'On "Women in Music, Pt. III", open the ⋯ menu of "' + addMe.title + '" and press Escape; open it again, choose "Add to playlist…" and pick "Saturday mornings". Then open the account menu and press Escape.',
      'The ⋯ button says it opens a dialog and whether it is open; Escape closes the menu and the focus is back on ⋯; after the song is added (the table is drawn again) the focus is on the same song\'s ⋯ again. The account menu does the same.', async () => {
      await route(pageN, '#/album/alb-saltline-1');
      const btn = '[data-track-menu="' + addMe.track_id + '"]';
      const state = () => pageN.evaluate(sel => ({expanded: document.querySelector(sel)?.getAttribute('aria-expanded'), popup: document.querySelector(sel)?.getAttribute('aria-haspopup'),
        open: !!document.querySelector('dialog[open]'), focused: document.activeElement === document.querySelector(sel)}), btn);
      const before = await state();
      await pageN.click(btn); await pageN.waitForSelector('dialog[open]');
      const opened = await state();
      // The dialog's close event, which marks its button closed, comes one task after the dialog closes.
      await pageN.keyboard.press('Escape'); await pageN.waitForFunction(sel => !document.querySelector('dialog[open]') && document.querySelector(sel)?.getAttribute('aria-expanded') === 'false', btn, {timeout: 2000});
      const closed = await state();
      check('A song\'s ⋯ menu: aria-haspopup, aria-expanded true while open, Escape closes it, aria-expanded false and the focus back on ⋯',
        before.popup === 'dialog' && before.expanded === 'false' && opened.expanded === 'true' && opened.open && !closed.open && closed.expanded === 'false' && closed.focused);
      await pageN.click(btn); await pageN.waitForSelector('dialog[open] [data-action=add-to-playlist]');
      await pageN.click('dialog[open] [data-action=add-to-playlist]'); await pageN.waitForSelector('dialog[open] [data-playlist-choice="pl-priya-saturdays"]');
      const chained = await state();
      await act(pageN, () => pageN.click('dialog[open] [data-playlist-choice="pl-priya-saturdays"]'));
      await statusIs(pageN, 'Added');
      const added = await state();
      check('The chained dialog keeps the ⋯ button marked open, and after the song is added and the table drawn again the focus is on that song\'s ⋯, marked closed',
        chained.expanded === 'true' && added.focused && added.expanded === 'false' && !added.open && (await playlist(a, 'pl-priya-saturdays')).tracks.some(t => t.track_id === addMe.track_id));
      await pageN.click('[data-action=account]'); await pageN.waitForSelector('dialog[open] [data-account-menu]');
      const accOpen = await pageN.getAttribute('[data-action=account]', 'aria-expanded');
      await pageN.keyboard.press('Escape'); await pageN.waitForFunction(() => !document.querySelector('dialog[open]') && document.querySelector('[data-action=account]').getAttribute('aria-expanded') === 'false', null, {timeout: 2000});
      check('The account menu: aria-expanded true while open; Escape closes it and the focus returns to the account button', accOpen === 'true'
        && await pageN.evaluate(() => document.activeElement?.dataset.action === 'account' && document.activeElement.getAttribute('aria-expanded') === 'false'));
      return 'Status "' + await text(pageN, '#status') + '"';
    });
    await step(pageN, 'Open a Kettle Theory episode with chapters (#/episode/ep-kettletheory-007), open its Chapters and press Escape.', 'Escape closes the chapters and the focus is on their heading.', async () => {
      await route(pageN, '#/episode/ep-kettletheory-007');
      await pageN.click('[data-details=chapters] > summary');
      const opened = await pageN.evaluate(() => document.querySelector('[data-details=chapters]').open);
      await pageN.keyboard.press('Escape');
      check('Escape closes an open disclosure and the focus stays on its summary', opened && await pageN.evaluate(() => !document.querySelector('[data-details=chapters]').open && document.activeElement?.matches('[data-details=chapters] > summary')));
      return await text(pageN, '[data-details=chapters] > summary');
    });
    await step(pageN, 'Open Create playlist and click Create with the name empty, then with three spaces. Then on Family plan click "Send invitation" with no person chosen.',
      'The labels say "Name (required)" and "Person (required)"; each time the form says what is missing in its own words ("Give the playlist a name.", "Choose who to invite."), marks the field and puts the focus in it; nothing is created or sent.', async () => {
      const before = (await a.agent.call('tidepool.playlists.list', {id: PRIYA})).playlists.length;
      await route(pageN, '#/playlist-new');
      const label = await text(pageN, 'label.field > span:first-child');
      const said = [];
      for (const typed of ['', '   ']) {
        await pageN.fill('input[name=name]', typed); await pageN.click('[data-action=create-playlist-submit]');
        await pageN.waitForFunction(() => document.querySelector('.inline-error')?.textContent === 'Give the playlist a name.');
        said.push(await pageN.evaluate(() => ({text: document.querySelector('.inline-error').textContent, invalid: document.querySelector('input[name=name]').getAttribute('aria-invalid'), focused: document.activeElement?.name === 'name', valid: document.querySelector('form').checkValidity()})));
      }
      check('Create playlist: the label says the name is required, and an empty or spaces-only name gets the page\'s own message, the field marked and focused; nothing is created',
        label === 'Name (required)' && said.every(x => x.text === 'Give the playlist a name.' && x.invalid === 'true' && x.focused) && (await a.agent.call('tidepool.playlists.list', {id: PRIYA})).playlists.length === before);
      await route(pageN, '#/family');
      const invites = (await family(a)).invitations.length;
      const who = await text(pageN, '[data-section=invite] label.field > span:first-child');
      await pageN.click('[data-action=invite]');
      await pageN.waitForFunction(() => document.querySelector('[data-section=invite] .inline-error')?.textContent === 'Choose who to invite.');
      check('Invite: the label says the person is required, and none chosen gets the page\'s own message, the list marked and focused; nothing is sent',
        who === 'Person (required)' && await pageN.evaluate(() => document.activeElement?.name === 'person' && document.activeElement.getAttribute('aria-invalid') === 'true') && (await family(a)).invitations.length === invites);
      return 'Labels "' + label + '", "' + who + '"; messages: ' + said.map(x => x.text).join(' / ') + ' / ' + await text(pageN, '[data-section=invite] .inline-error');
    });

    // catalog.search takes at most 200 characters; the playlist's name 100 and its description 300 (tools.json).
    const refuseOnce = async (tool, match, status = 'invalid_arguments', message = 'One of the arguments is not valid.') => {
      let used = 0;
      await pageN.route('**/api/call', async (r, req) => {
        let body = null; try { body = JSON.parse(req.postData() || '{}'); } catch {}
        if (used === 0 && body?.name === tool && match(body.arguments || {})) { used++; return r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({status, message, app_id: 'tidepool'})}); }
        return r.fallback();
      });
      return () => used;
    };
    await step(pageN, 'On "Saturday mornings", type 201 characters into "Add songs" and click Search. Then search for "love" while Tidepool refuses that search once (planted invalid_arguments); go Home and back; search for "love" again.',
      'The box stops at 200 characters and says so in the page\'s own words; the 200-character search finds nothing and the playlist stays. The refused search is said in place and the playlist stays (it is not Not found); coming back shows the playlist as usual, and "love" then finds its songs.', async () => {
      await route(pageN, '#/playlist/pl-priya-saturdays');
      await pageN.fill('[data-section=find] input', 'a'.repeat(201));
      const typed = (await pageN.inputValue('[data-section=find] input')).length, note = await text(pageN, '[data-find-note]');
      await click(pageN, '[data-action=find-songs]');
      const capped = await pageView(pageN);
      const used = await refuseOnce('tidepool.catalog.search', a => a.query === 'love' && a.item_type === 'track');
      await pageN.fill('[data-section=find] input', 'love'); await click(pageN, '[data-action=find-songs]');
      const refused = await pageView(pageN), said = await text(pageN, '[data-section=find] [data-code=find_refused]').catch(() => '');
      await pageN.unroute('**/api/call');
      await nav(pageN, 'home'); await route(pageN, '#/playlist/pl-priya-saturdays');
      const back = await pageView(pageN), backRefusal = await pageN.locator('[data-section=find] [data-code=find_refused]').count();
      await pageN.fill('[data-section=find] input', 'love'); await click(pageN, '[data-action=find-songs]');
      const total = (await a.agent.call('tidepool.catalog.search', {query: 'love', item_type: 'track', limit: 1})).total;
      const found = Number(await pageN.getAttribute('[data-section=find] [data-found]', 'data-found'));
      check('Length cap: "Add songs" stops at 200 characters with the page\'s own message, and the playlist stays', typed === 200 && note === 'A search can be at most 200 characters.' && capped.h2 === 'Saturday mornings' && capped.notFound === 0);
      check('Scoped Not found: a refused "Add songs" search is said in place and the playlist stays', used() === 1 && refused.h2 === 'Saturday mornings' && refused.notFound === 0 && refused.title === 'Saturday mornings – Tidepool Audio'
        && /not valid/.test(said) && (await pageN.locator('[data-load-error]').count()) === 0);
      check('No sticky state: back on the playlist it shows as usual, and a normal search then finds its songs', back.h2 === 'Saturday mornings' && back.notFound === 0 && backRefusal === 0 && found === total && total > 0);
      return 'typed ' + typed + ' ("' + note + '"); refused: "' + said + '"; then "love": ' + found + ' songs';
    });
    await step(pageN, 'Type 201 characters into the search box at the top and press Enter; then search for "HAIM". Then open a search address of 201 characters, and search for "HAIM" again.',
      'The box stops at 200 characters and says so; the 200-character search shows the Search page with nothing found, never an error; "HAIM" then shows its results. The long address shows the Search page saying the search is too long, and the next search works.', async () => {
      await route(pageN, '#/home');
      const box = '.tp-search input[name=query]';
      await pageN.fill(box, 'c'.repeat(201));
      const typed = (await pageN.inputValue(box)).length, note = await text(pageN, '[data-search-note]');
      await act(pageN, () => pageN.press(box, 'Enter'));
      const capped = await pageView(pageN);
      await pageN.fill(box, 'HAIM'); await act(pageN, () => pageN.press(box, 'Enter'));
      const haim = Number(await pageN.getAttribute('[data-count]', 'data-count'));
      await route(pageN, '#/search/' + 'b'.repeat(201));
      const long = await pageView(pageN);
      await pageN.fill(box, 'HAIM'); await act(pageN, () => pageN.press(box, 'Enter'));
      const again = Number(await pageN.getAttribute('[data-count]', 'data-count'));
      check('Length cap: the top search box stops at 200 characters with the page\'s own message; the search shows the Search page with nothing found', typed === 200 && note === 'A search can be at most 200 characters.'
        && capped.title === 'Search – Tidepool Audio' && /No results found/.test(capped.text) && capped.notFound === 0);
      check('A search address over 200 characters shows the Search page saying it is too long, and a normal search right after works', long.h2 === 'Search' && /too long/.test(long.text) && long.notFound === 0
        && (await pageN.locator('[data-load-error]').count()) === 0 && haim > 0 && again === haim);
      return 'typed ' + typed + ' ("' + note + '"); long address: "' + long.text.slice(0, 70) + '"; HAIM: ' + haim + ' results';
    });
    await step(pageN, 'On History choose Type "Episodes" and click Apply while Tidepool refuses that filter once (planted invalid_arguments); go Home and back; apply it again.',
      'The refused filter is said above the list, the whole history is shown and the filter is not kept; coming back shows History as usual, and the filter then applies.', async () => {
      await nav(pageN, 'history');
      const used = await refuseOnce('tidepool.history.list', a => a.item_type === 'episode');
      await pageN.selectOption('[aria-label="History filters"] select[name=item_type]', 'episode'); await click(pageN, '[data-action=filter-history]');
      const refused = await pageView(pageN), said = await text(pageN, '[data-code=filter_refused]').catch(() => ''), kept = await pageN.inputValue('[aria-label="History filters"] select[name=item_type]');
      await pageN.unroute('**/api/call');
      await nav(pageN, 'home'); await nav(pageN, 'history');
      const back = await pageN.locator('[data-code=filter_refused]').count();
      await pageN.selectOption('[aria-label="History filters"] select[name=item_type]', 'episode'); await click(pageN, '[data-action=filter-history]');
      const types = await pageN.locator('[data-session-id]').evaluateAll(xs => xs.length);
      const eps = (await a.agent.call('tidepool.history.list', {id: PRIYA, item_type: 'episode', limit: 50})).sessions.length;
      check('Scoped Not found: a refused History filter is said in place, the whole history is shown, and the filter is not kept', used() === 1 && refused.h2 === 'History' && refused.notFound === 0 && /not valid/.test(said) && kept === '');
      check('No sticky state: back on History it shows as usual, and the filter then applies', back === 0 && types === eps && eps > 0);
      return '"' + said + '"; then Episodes: ' + types + ' sessions';
    });
    await step(pageN, 'On Create playlist type 101 characters as the name and 301 as the description; then leave without creating.',
      'Each field stops at its limit (100 and 300 characters) and the form says so in its own words; nothing is created.', async () => {
      const before = (await a.agent.call('tidepool.playlists.list', {id: PRIYA})).playlists.length;
      await route(pageN, '#/playlist-new');
      await pageN.fill('input[name=name]', 'n'.repeat(101));
      const name = (await pageN.inputValue('input[name=name]')).length, nameSaid = await text(pageN, '.form .inline-error');
      await pageN.fill('textarea[name=description]', 'd'.repeat(301));
      const desc = (await pageN.inputValue('textarea[name=description]')).length, descSaid = await text(pageN, '.form .inline-error');
      await nav(pageN, 'home');
      check('Length caps: the playlist name stops at 100 and the description at 300 characters, each with the page\'s own message; nothing is created',
        name === 100 && nameSaid === 'A playlist name can be at most 100 characters.' && desc === 300 && descSaid === 'A description can be at most 300 characters.'
        && (await a.agent.call('tidepool.playlists.list', {id: PRIYA})).playlists.length === before);
      return 'name ' + name + ' ("' + nameSaid + '"); description ' + desc + ' ("' + descSaid + '")';
    });

    const apiNames = p => { const names = []; const on = r => { const u = new URL(r.url()); if (u.pathname === '/api/call') { try { names.push(JSON.parse(r.postData() || '{}').name); } catch {} } }; p.on('request', on); return {names, stop: () => p.off('request', on)}; };
    await step(pageN, 'Open addresses whose values are not ones the page has: a result type (#/search/HAIM/zzz), a library section (#/library/zzz), a notifications filter (#/notifications/zzz), a part of a playlist (#/playlist/pl-priya-saturdays/zzz) and an extra part (#/upnext/zzz); then an ID that cannot be one (#/artist/a%20b) and a search of 150 characters outside the Basic Multilingual Plane (300 UTF-16 units).',
      'Each value is checked against the tools\' schemas before any read. A tab, section, filter or part the page does not have shows the page as usual with a note saying so; an ID that cannot be one is Not found with no read of it; the long search says it is too long, with no search sent.', async () => {
      const seen = [];
      for (const [h, title, h2] of [['#/search/HAIM/zzz', 'Search – Tidepool Audio', null], ['#/library/zzz', 'Your Library – Tidepool Audio', 'Your Library'], ['#/notifications/zzz', 'Notifications – Tidepool Audio', 'Notifications'],
        ['#/playlist/pl-priya-saturdays/zzz', 'Saturday mornings – Tidepool Audio', 'Saturday mornings'], ['#/upnext/zzz', 'Up Next – Tidepool Audio', 'Up Next']]) {
        await route(pageN, h);
        const v = await pageView(pageN), note = await text(pageN, '[data-address-note]').catch(() => '');
        seen.push(h + ': ' + note);
        check('' + h + ' shows the page as usual with a note, not Not found', v.notFound === 0 && v.title === title && (h2 === null || v.h2 === h2) && note.length > 10
          && (h !== '#/search/HAIM/zzz' || Number(await pageN.getAttribute('[data-count]', 'data-count')) > 0));
      }
      const reads = apiNames(pageN);
      await route(pageN, '#/artist/a%20b');
      const bad = await pageView(pageN);
      await route(pageN, '#/search/' + encodeURIComponent('\u{1F3B5}'.repeat(150)));
      const long = await pageView(pageN);
      reads.stop();
      check('An ID that cannot be one is Not found with no read of it', bad.notFound === 1 && !reads.names.includes('tidepool.catalog.get_item'));
      check('A search of 300 UTF-16 units (150 characters) is said to be too long, with no search sent', /too long/.test(long.text) && long.notFound === 0 && !reads.names.includes('tidepool.catalog.search'));
      return seen.join('; ') + '; #/artist/a%20b: Not found; long search: ' + long.text.slice(0, 60);
    });
    await step(pageN, 'On History, click "Show more" while Tidepool refuses the next page once (planted invalid_arguments); then click "Show more" again.',
      'The page read that failed does not replace History: the page stays as it was, the status line says why, and "Show more" is not counted; the next click shows the next 50.', async () => {
      await route(pageN, '#/history');
      // The filter an earlier step applied is cleared first: the whole history, 50 at a time.
      await pageN.selectOption('[aria-label="History filters"] select[name=item_type]', ''); await pageN.selectOption('[aria-label="History filters"] select[name=limit]', '50');
      await click(pageN, '[data-action=filter-history]');
      const before = await pageN.locator('[data-session-id]').count();
      const used = await refuseOnce('tidepool.history.list', a => (a.offset || 0) > 0);
      const standing = Number(await pageN.getAttribute('#app', 'data-standing') || 0);
      await pageN.click('[data-action=show-more]');
      await pageN.waitForFunction(n => Number(document.querySelector('#app').dataset.standing || 0) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', standing);
      const kept = await pageView(pageN), rows = await pageN.locator('[data-session-id]').count(), code = await pageN.getAttribute('#status', 'data-code');
      await pageN.unroute('**/api/call');
      await click(pageN, '[data-action=show-more]');
      const after = await pageN.locator('[data-session-id]').count();
      check('A refused same-page read leaves the page standing, says why, and is not kept', used() === 1 && kept.h2 === 'History' && rows === before && code === 'invalid_arguments'
        && /shows what was read before/.test(kept.status) && (await pageN.locator('[data-load-error]').count()) === 0 && before === 50 && after > before && after <= before + 50);
      return before + ' rows; refused: "' + kept.status.slice(0, 90) + '"; then ' + after + ' rows';
    });
    await step(pageN, 'Open Up Next while Tidepool refuses its read once (planted invalid_arguments); click "Go to Home". Then, on an album, click Save while the read after the save loses its connection; then click Refresh.',
      'A refusal that would recur offers "Go to Home", not Try again (a dropped connection offers Try again, step 4). After the save the album page stays, and the status line says both that the album was saved and that the page could not be read again; Refresh shows it saved.', async () => {
      await route(pageN, '#/home');
      const used = await refuseOnce('tidepool.upnext.get', () => true);
      await route(pageN, '#/upnext');
      const failed = await pageView(pageN), retry = await pageN.locator('[data-action=try-again]').count(), home = await pageN.locator('[data-action=go-home]').count();
      await pageN.unroute('**/api/call');
      await click(pageN, '[data-action=go-home]');
      const back = await pageView(pageN);
      check('A refusal that would recur offers Go to Home and no Try again', used() === 1 && failed.title === 'This page couldn’t load – Tidepool Audio' && retry === 0 && home === 1 && back.h2 === 'Home');
      const savedAlbums = new Set((await a.agent.call('tidepool.library.list', {id: PRIYA, item_type: 'album'})).items.map(x => x.item_id));
      const albumId = (await a.agent.call('tidepool.catalog.search', {query: 'HAIM', item_type: 'album', limit: 50})).results.map(x => x.album_id).find(x => !savedAlbums.has(x));
      await route(pageN, '#/album/' + albumId);
      const savedBefore = savedAlbums.has(albumId);
      let saveSent = false, cut = 0;
      await pageN.route('**/api/call', async (r, req) => {
        let name = null; try { name = JSON.parse(req.postData() || '{}').name; } catch {}
        if (name === 'tidepool.library.save') saveSent = true;
        else if (saveSent && name === 'tidepool.family.get' && cut === 0) { cut++; return r.abort('connectionreset'); }
        return r.fallback();
      });
      pageN.expected = [/ERR_CONNECTION_RESET|Failed to load resource/];
      await pageN.click('[data-action=save-album]');
      await pageN.waitForFunction(() => document.querySelector('#status')?.dataset.code === 'connection_lost' && document.querySelector('#app').getAttribute('aria-busy') === 'false');
      const after = await pageView(pageN);
      await pageN.unroute('**/api/call'); pageN.expected = [];
      await refreshPage(pageN);
      const savedNow = (await a.agent.call('tidepool.library.list', {id: PRIYA, item_type: 'album'})).items.some(x => x.item_id === albumId);
      check('A write whose re-read fails keeps the page and says both: saved, and not read again; Refresh shows it saved', !savedBefore && savedNow && cut === 1 && after.h2 === (await text(pageN, '.hero h2'))
        && /^Saved/.test(after.status) && /read before/.test(after.status) && (await pageN.locator('[data-action=unsave-album]').count()) === 1);
      return 'Up Next: "' + failed.title + '" with Go to Home; save: "' + after.status.slice(0, 110) + '"';
    });
    await step(pageN, 'On "Saturday mornings" open a song\'s ⋯ menu, choose "Remove from this playlist", and with the confirmation open press the browser\'s Back.',
      'The page before it shows, the confirmation is gone and nothing is removed; Forward shows the playlist with no dialog.', async () => {
      await route(pageN, '#/home');
      await route(pageN, '#/playlist/pl-priya-saturdays');
      const before = (await playlist(a, 'pl-priya-saturdays')).tracks.map(t => t.track_id);
      await pageN.click('table.tracks tbody tr:first-child [data-track-menu]'); await pageN.waitForSelector('dialog[open] [data-action=remove-track]');
      await pageN.click('dialog[open] [data-action=remove-track]'); await pageN.waitForSelector('dialog[open] [data-action=dialog-ok]');
      const n = await renders(pageN);
      await pageN.goBack(); await after(pageN, n);
      const back = await pageView(pageN), open1 = await pageN.locator('dialog[open]').count();
      const n2 = await renders(pageN);
      await pageN.goForward(); await after(pageN, n2);
      const fwd = await pageView(pageN), open2 = await pageN.locator('dialog[open]').count();
      check('Back closes an open confirmation without its action; the page before shows, and nothing is removed', open1 === 0 && back.h2 === 'Home' && !/Nothing was removed/.test(back.status)
        && same((await playlist(a, 'pl-priya-saturdays')).tracks.map(t => t.track_id), before) && open2 === 0 && fwd.h2 === 'Saturday mornings');
      return 'Back: "' + back.title + '", dialog open ' + open1 + '; Forward: "' + fwd.title + '"';
    });
    await step(pageN, 'On Create playlist type the name "Rainy day" and click Create; then click "Edit details and sharing", type a description and click Save.',
      'Each time, while the playlist page loads after the write, placeholders stand and the status line says "Loading…", never the page before it\'s "Up to date."; then it says "Created “Rainy day”." and "Saved “Rainy day”.".', async () => {
      await route(pageN, '#/playlist-new');
      await pageN.fill('input[name=name]', 'Rainy day');
      let stop = await watchStatus(pageN);
      await click(pageN, '[data-action=create-playlist-submit]'); await statusIs(pageN, 'Created');
      const createdLog = await stop(), createdStatus = await text(pageN, '#status'), made = await playlistNamed(a, 'Rainy day');
      await click(pageN, '[data-action=edit-playlist]');
      await pageN.fill('textarea[name=description]', 'For grey afternoons.');
      stop = await watchStatus(pageN);
      await click(pageN, '[data-action=save-playlist]'); await statusIs(pageN, 'Saved');
      const savedLog = await stop(), savedStatus = await text(pageN, '#status');
      check('After Create playlist the move to the new playlist says "Loading…" over the placeholders, never "Up to date.", then "Created “Rainy day”."',
        !!made && loadedCalmly(createdLog) && createdStatus === 'Created “Rainy day”.' && new URL(pageN.url()).hash === '#/playlist/' + made.playlist_id);
      check('After Save details the move back to the playlist says "Loading…" over the placeholders, never "Up to date.", then "Saved “Rainy day”."',
        loadedCalmly(savedLog) && savedStatus === 'Saved “Rainy day”.' && (await playlist(a, made.playlist_id)).description === 'For grey afternoons.');
      const shown = log => [...new Set(log.map(x => (x.loading ? '[placeholders] ' : '') + x.status))].join(' → ');
      return 'Create: ' + shown(createdLog) + '; Save: ' + shown(savedLog);
    });
    const houston = (await a.agent.call('tidepool.shows.get_episodes', {show_id: 'show-fieldnotes', limit: 1})).total;
    const standingAfter = async (p, action) => {
      const n = Number(await p.getAttribute('#app', 'data-standing') || 0);
      await action();
      await p.waitForFunction(n => Number(document.querySelector('#app').dataset.standing || 0) > n && document.querySelector('#app').getAttribute('aria-busy') === 'false', n);
    };
    await step(pageN, 'On Houston We Have a Podcast click "See all ' + houston + ' episodes" while Tidepool refuses that read once (planted invalid_arguments); click it again. Then click Refresh while the show\'s own read is refused once (invalid_arguments); then Refresh while that read answers not_found once.',
      'The refused "See all" does not turn the show page into Not found: the page stays as it was drawn, the status line says why, and "See all" is offered again; the next click lists every episode. A refused Refresh leaves the page standing too, though it re-reads the show itself. A not_found (the show gone) shows Not found.', async () => {
      await route(pageN, '#/show/show-fieldnotes');
      const used = await refuseOnce('tidepool.shows.get_episodes', x => x.show_id === 'show-fieldnotes' && x.limit !== 20);
      await standingAfter(pageN, () => pageN.click('[data-action=all-episodes]'));
      const kept = await pageView(pageN), code = await pageN.getAttribute('#status', 'data-code'), rows = await pageN.locator('.ep-list [data-episode-id]').count(), again = await pageN.locator('[data-action=all-episodes]').count();
      await pageN.unroute('**/api/call');
      await click(pageN, '[data-action=all-episodes]');
      const all = await pageN.locator('.ep-list [data-episode-id]').count();
      check('A refused "See all" leaves the standing show page as drawn, never Not found: the status line says why and "See all" is offered again; the next click lists every episode',
        used() === 1 && kept.notFound === 0 && kept.h2 === 'Houston We Have a Podcast' && kept.title === 'Houston We Have a Podcast – Tidepool Audio' && code === 'invalid_arguments'
        && /shows what was read before/.test(kept.status) && !RAW.test(kept.status + kept.text) && rows === 20 && again === 1 && all === houston);
      const own = await refuseOnce('tidepool.catalog.get_item', x => x.item_id === 'show-fieldnotes');
      await standingAfter(pageN, () => pageN.click('[data-action=refresh]'));
      const kept2 = await pageView(pageN), rows2 = await pageN.locator('.ep-list [data-episode-id]').count();
      await pageN.unroute('**/api/call');
      check('A Refresh whose read of the show itself is refused (invalid_arguments) leaves the standing page as drawn', own() === 1 && kept2.notFound === 0 && kept2.h2 === 'Houston We Have a Podcast'
        && /shows what was read before/.test(kept2.status) && rows2 === houston);
      const gone = await refuseOnce('tidepool.catalog.get_item', x => x.item_id === 'show-fieldnotes', 'not_found', 'No such show.');
      await refreshPage(pageN);
      const missing = await pageView(pageN);
      await pageN.unroute('**/api/call');
      check('A not_found for the show\'s own read (the show gone elsewhere) still shows Not found', gone() === 1 && missing.notFound === 1 && missing.title === 'Not found – Tidepool Audio' && missing.status !== 'Up to date.');
      return 'See all refused: "' + kept.status.slice(0, 80) + '" (' + rows + ' rows kept); then ' + all + ' episodes; Refresh refused: ' + rows2 + ' rows kept; not_found: "' + missing.title + '"';
    });
    const CORE_WORDS = /App handler failed|internal_error|MCP request|inputSchema|outputSchema/;
    await step(pageN, 'Through the page, try extreme values: on an episode type 0, -1, 2^53 (9007199254740992), 99999999:00:00 and 0:00 into "Resume from" and click "Set position"; on History force the page size to 0, -1 and 2^53; on a followed show force "Automatic downloads" to 2^53 and "Remove played downloads" to 0 and click Save; open addresses with a date or a huge number in them.',
      'Each typed time outside 1 s to 86,400 s gets the page\'s own message and nothing is sent; each forced value is refused by Tidepool (invalid_arguments) and said in place, in the page\'s own words, while the page stays; addresses show the page with a note, or Not found for an ID. Core\'s words ("App handler failed", "internal_error", "MCP request …") never reach the page.', async () => {
      const reads = apiNames(pageN);
      await route(pageN, '#/episode/ep-kettletheory-007');
      const label = await text(pageN, '[data-progress] label.field > span:first-child'), said = [];
      for (const typed of ['0', '-1', '9007199254740992', '99999999:00:00', '0:00']) {
        await pageN.fill('[data-progress] input[name=position]', typed); await pageN.click('[data-action=set-position]');
        await pageN.waitForFunction(() => ['range', 'format'].includes(document.querySelector('[data-progress] .inline-error')?.dataset.code));
        said.push(typed + ': ' + await text(pageN, '[data-progress] .inline-error'));
        await pageN.evaluate(() => { const b = document.querySelector('[data-progress] .inline-error'); b.textContent = ''; delete b.dataset.code; });
      }
      const ep = await pageView(pageN);
      check('"Resume from" says it is required, and 0, -1, 2^53, 99999999:00:00 and 0:00 each get the page\'s own message; the episode page stays and no position is sent',
        label === 'Resume from (min:sec) (required)' && said.length === 5 && !said.some(x => CORE_WORDS.test(x)) && /0: Enter a time after 0:00/.test(said[0]) && /past the end of this/.test(said[2]) && /past the end of this/.test(said[3])
        && /^-1: Enter a time such as/.test(said[1]) && ep.notFound === 0 && !reads.names.includes('tidepool.progress.set'));
      await nav(pageN, 'history');
      // The rows History shows as usual (the "Show more" pages an earlier step asked for are kept).
      const usual = await pageN.locator('[data-session-id]').count(), pages = [];
      for (const v of ['0', '-1', '9007199254740992']) {
        await pageN.evaluate(v => { const o = document.querySelector('[aria-label="History filters"] select[name=limit] option'); o.value = v; o.selected = true; }, v);
        await click(pageN, '[data-action=filter-history]');
        const h = await pageView(pageN), note = await text(pageN, '[data-code=filter_refused]').catch(() => '');
        pages.push({v, h2: h.h2, note, rows: await pageN.locator('[data-session-id]').count(), raw: RAW.test(h.text + h.status)});
      }
      check('A page size forced to 0, -1 or 2^53 is refused by Tidepool and said in place in the page\'s own words; History stays with the whole history', usual >= 50 && pages.every(x => x.h2 === 'History' && /couldn’t accept that/.test(x.note) && x.rows === usual && !x.raw));
      await route(pageN, '#/show/show-lanternledger');
      const before = (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === 'show-lanternledger');
      const saves = [];
      for (const [name, v] of [['auto_download_count', '9007199254740992'], ['auto_delete_days', '0']]) {
        await pageN.evaluate(([name, v]) => { const s = document.querySelector('[data-follow-settings] select[name=' + name + ']'); const o = [...s.options].find(x => !x.selected) || s.options[0]; o.value = v; o.selected = true; }, [name, v]);
        await pageN.click('[data-action=save-follow-settings]'); await refused(pageN, 'invalid_arguments');
        saves.push(name + '=' + v + ': ' + await text(pageN, '[data-follow-settings] .inline-error'));
        await route(pageN, '#/show/show-lanternledger');
      }
      const after = (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === 'show-lanternledger');
      check('Follow settings forced to 2^53 or 0 are refused by Tidepool and said in the form in the page\'s own words; nothing changes', saves.length === 2 && saves.every(x => /couldn’t accept that/.test(x) && !CORE_WORDS.test(x)) && same(before, after));
      const addresses = [];
      for (const h of ['#/history/0001-01-01', '#/history/9999-12-31', '#/notifications/9007199254740992', '#/search/HAIM/-1', '#/episode/9999-12-31', '#/upnext/9007199254740992']) {
        await route(pageN, h);
        const v = await pageView(pageN), note = await text(pageN, '[data-address-note]').catch(() => '');
        addresses.push({h, notFound: v.notFound, note: !!note, raw: RAW.test(v.text + v.status), error: await pageN.locator('[data-load-error]').count()});
      }
      reads.stop();
      check('Addresses holding a date or a huge number show the page with a note, or Not found for an ID; never an error page or Core\'s words',
        addresses.every(x => !x.raw && x.error === 0 && (x.h === '#/episode/9999-12-31' ? x.notFound === 1 : x.notFound === 0 && x.note)));
      return said.join(' / ') + '; page size: ' + pages.map(x => x.v + ' "' + x.note.slice(0, 40) + '"').join(', ') + '; ' + saves.join(' / ');
    });
    await step(pageN, 'Open Up Next while its read answers Core\'s internal_error ("App handler failed", planted); on History click "Show more" while the next page answers it; on an album click Save while the save answers it; then open Downloads while the Host answers 500 "MCP request failed" once.',
      'Core\'s and the Host\'s words never reach the page: the page being opened says "This page couldn’t load" with Tidepool couldn’t complete that, and Go to Home (a 500 offers Try again); the standing History page stays as drawn; the album says the save could not be completed. Every message is the page\'s own.', async () => {
      await route(pageN, '#/home');
      const coreFail = ['internal_error', 'App handler failed'];
      let used = await refuseOnce('tidepool.upnext.get', () => true, ...coreFail);
      await route(pageN, '#/upnext');
      const opening = await pageView(pageN), home = await pageN.locator('[data-action=go-home]').count();
      await pageN.unroute('**/api/call');
      check('Unknown errors: Core\'s internal_error on a page being opened says "This page couldn’t load" in the page\'s own words, with Go to Home', used() === 1 && opening.title === 'This page couldn’t load – Tidepool Audio'
        && /Tidepool couldn’t complete that, and nothing was changed\./.test(opening.text + opening.status) && !RAW.test(opening.text + opening.status) && home === 1);
      await nav(pageN, 'history');
      await pageN.selectOption('[aria-label="History filters"] select[name=limit]', '50'); await click(pageN, '[data-action=filter-history]');
      const drawn = await pageN.locator('[data-session-id]').count();
      used = await refuseOnce('tidepool.history.list', x => (x.offset || 0) >= drawn, ...coreFail);
      await standingAfter(pageN, () => pageN.click('[data-action=show-more]'));
      const standing = await pageView(pageN), rows = await pageN.locator('[data-session-id]').count();
      await pageN.unroute('**/api/call');
      check('Unknown errors: Core\'s internal_error on a standing page leaves it as drawn and says so in the page\'s own words', used() === 1 && standing.h2 === 'History' && rows === drawn && drawn >= 50
        && /^Tidepool couldn’t complete that, and nothing was changed\. The page shows what was read before\.$/.test(standing.status) && !RAW.test(standing.text + standing.status));
      const savedAlbums = new Set((await a.agent.call('tidepool.library.list', {id: PRIYA, item_type: 'album'})).items.map(x => x.item_id));
      const albumId = (await a.agent.call('tidepool.catalog.search', {query: 'HAIM', item_type: 'album', limit: 50})).results.map(x => x.album_id).find(x => !savedAlbums.has(x));
      await route(pageN, '#/album/' + albumId);
      used = await refuseOnce('tidepool.library.save', () => true, ...coreFail);
      await pageN.click('[data-action=save-album]'); await refused(pageN, 'internal_error');
      const write = await pageView(pageN), tip = await pageN.evaluate(() => [...document.querySelectorAll('[title]')].map(x => x.title).join(' '));
      await pageN.unroute('**/api/call');
      check('Unknown errors: Core\'s internal_error on a write is said in the page\'s own words, in no tooltip either, and nothing is saved', used() === 1 && write.status === 'Tidepool couldn’t complete that, and nothing was changed.'
        && !RAW.test(write.text + write.status + tip) && !(await a.agent.call('tidepool.library.list', {id: PRIYA, item_type: 'album'})).items.some(x => x.item_id === albumId));
      let host500 = 0;
      await pageN.route('**/api/call', async (r, req) => {
        let name = null; try { name = JSON.parse(req.postData() || '{}').name; } catch {}
        if (name === 'tidepool.downloads.list' && host500++ === 0) return r.fulfill({status: 500, contentType: 'application/json', body: JSON.stringify({error: 'MCP request failed: App handler failed (internal_error)'})});
        return r.fallback();
      });
      pageN.expected = [/status of 500/];
      await route(pageN, '#/downloads');
      const h500 = await pageView(pageN), retry = await pageN.locator('[data-action=try-again]').count();
      await pageN.unroute('**/api/call');
      await click(pageN, '[data-action=try-again]');
      pageN.expected = [];
      const back = await pageView(pageN);
      check('Unknown errors: a Host 500 with Core\'s words in it says "This page couldn’t load" in the page\'s own words, with Try again, which then shows Downloads', host500 >= 1 && h500.title === 'This page couldn’t load – Tidepool Audio'
        && !RAW.test(h500.text + h500.status) && retry === 1 && back.h2 === 'Downloads');
      return 'opening: "' + opening.status + '"; standing: "' + standing.status + '"; write: "' + write.status + '"; Host 500: "' + h500.status + '"';
    });
    await step(pageN, 'On NASA\'s Curious Universe click "✓ Following" and press Escape; on Up Next click "Clear all" and press Escape.',
      'Each button says it opens a dialog and whether it is open (aria-expanded true while the confirmation is open, false after); Escape closes it without its action and the focus is back on the button.', async () => {
      if (!(await queue(a)).length) { const q = await a.agent.call('tidepool.upnext.get', {id: PRIYA}); await a.write('tidepool.upnext.set', {id: PRIYA, episode_ids: ['ep-kettletheory-007'], expected_list_version: q.list_version}); }
      const seen = [];
      for (const [hash, sel] of [['#/show/show-harborhours', '[data-action=unfollow]'], ['#/upnext', '[data-action=clear-queue]']]) {
        await route(pageN, hash);
        const closedBefore = await pageN.getAttribute(sel, 'aria-expanded'), popup = await pageN.getAttribute(sel, 'aria-haspopup');
        await pageN.click(sel); await pageN.waitForSelector('dialog[open] [data-action=dialog-ok]');
        const open = await pageN.getAttribute(sel, 'aria-expanded');
        await pageN.keyboard.press('Escape');
        await pageN.waitForFunction(sel => !document.querySelector('dialog[open]') && document.querySelector(sel)?.getAttribute('aria-expanded') === 'false', sel, {timeout: 2000});
        seen.push({sel, popup, closedBefore, open, focused: await pageN.evaluate(sel => document.activeElement === document.querySelector(sel), sel)});
      }
      const followed = (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.some(f => f.show_id === 'show-harborhours'), queued = (await queue(a)).length;
      check('The Unfollow and Clear all confirmation buttons carry aria-haspopup and aria-expanded (true while open, false after); Escape closes each without its action and the focus returns to the button',
        seen.every(x => x.popup === 'dialog' && x.closedBefore === 'false' && x.open === 'true' && x.focused) && followed && queued > 0);
      return seen.map(x => x.sel + ': ' + x.closedBefore + ' → ' + x.open + ' → false').join('; ');
    });
    await step(pageN, 'With Home open and idle, a separate Agent MCP session saves an album; the page\'s 3 s check sees the change, and the read that would redraw the page meets the Host\'s 401 (planted, as after a restart). Then paste the access link.',
      'The page shows the calm access-link page by itself, not the old page with "Up to date.", and stops checking; the pasted link opens Home again.', async () => {
      await route(pageN, '#/home'); await pageN.click('#page h2');
      const base = (await a.agent.call('tidepool.family.get')).version;
      let changed = false, refused401 = 0, later = 0;
      await pageN.route('**/api/call', async (r, req) => {
        let name = null; try { name = JSON.parse(req.postData() || '{}').name; } catch {}
        if (name !== 'tidepool.family.get') return r.fallback();
        if (changed) { refused401++; return r.fulfill({status: 401, contentType: 'application/json', body: JSON.stringify({error: 'Access link required'})}); }
        const res = await r.fetch(), body = await res.json();
        if (body.version && body.version.revision !== base.revision) changed = true;
        return r.fulfill({response: res, json: body});
      });
      pageN.expected = [/status of 401/];
      const syncs = Number(await pageN.getAttribute('#app', 'data-syncs') || 0);
      const savedAlbums = new Set((await a.agent.call('tidepool.library.list', {id: PRIYA, item_type: 'album'})).items.map(x => x.item_id));
      const albumId = (await a.agent.call('tidepool.catalog.search', {query: 'HAIM', item_type: 'album', limit: 50})).results.map(x => x.album_id).find(x => !savedAlbums.has(x));
      await a.write('tidepool.library.save', {id: PRIYA, item_type: 'album', item_id: albumId});
      await pageN.waitForSelector('[data-access-link]', {timeout: 30000});
      const shown = await pageView(pageN);
      const count = r => { if (new URL(r.url()).pathname.startsWith('/api/')) later++; };
      pageN.on('request', count); await pageN.waitForTimeout(7000); pageN.off('request', count);
      await pageN.unroute('**/api/call'); pageN.expected = [];
      check('The 401 met by the quiet re-read after a change elsewhere shows the calm access-link page (not the old page with "Up to date.") and stops the checks', changed && refused401 === 1 && shown.status !== 'Up to date.'
        && /Your session has ended/.test(shown.text) && shown.title === 'Session ended – Tidepool Audio' && !RAW.test(shown.text + shown.status) && later === 0
        && Number(await pageN.getAttribute('#app', 'data-syncs') || 0) === syncs);
      await act(pageN, () => pageN.goto(a.accessUrl));
      const home = await pageView(pageN);
      check('The access link pasted afterwards opens Home again', /Continue listening/.test(home.text) && home.title === 'Home – Tidepool Audio');
      return '"' + shown.title + '", ' + refused401 + ' answer 401, then ' + later + ' requests in 7 s; after the link: "' + home.title + '"';
    });

    // A page whose own record is gone, and creating the same thing again at one instant.
    const syncsOf = async p => Number(await p.getAttribute('#app', 'data-syncs') || 0);
    const GONE_SAID = 'Something changed elsewhere and this item is no longer in Tidepool. Nothing was changed.';
    let noorBack = 0;
    // Noor active again (invited over MCP, accepted through Infra at the run's own clock), so her shared playlist shows.
    const noorActive = async () => {
      if ((await family(a)).members.find(m => m.member_id === 'mem-noor')?.status === 'active') return;
      await a.write('tidepool.members.invite', {id: 'person-noor'});
      const now = (await a.infra.call('env.snapshot')).snapshot.virtual_now;
      await a.apply({event_id: 'noor-back-' + (++noorBack), at: now, operation: 'family.invite_response', payload: {invitee_person_id: 'person-noor', response: 'accepted'}});
    };
    // The record gone from a second client: a separate Agent MCP session removes Noor, so her shared "After school" leaves
    // Priya's view (playlists.get answers not_found). Over the page's 3 s re-read, on Refresh, and after a write refused as stale.
    const noorGone = async p => {
      const o = {};
      await noorActive();
      await route(p, '#/home'); await route(p, '#/playlist/pl-noor-after-school');
      o.before = await pageView(p);
      await p.click('#page h2');
      const s0 = await syncsOf(p);
      o.removed = (await a.write('tidepool.members.remove', {id: 'mem-noor'})).status;
      await p.waitForSelector('[data-not-found]', {timeout: 30000});
      o.gone = await pageView(p); o.reads = (await syncsOf(p)) - s0;
      await refreshPage(p); o.refreshed = await pageView(p);
      await noorActive();
      await route(p, '#/playlist/pl-noor-after-school');
      // A song's menu holds the page (the 3 s check waits while a dialog is open); Noor is removed again; then the save.
      await p.click('table.tracks tbody tr:first-child [data-track-menu]'); await p.waitForSelector('dialog[open] [data-action$=save-track]');
      await a.write('tidepool.members.remove', {id: 'mem-noor'});
      const saveAct = (await p.locator('dialog[open] [data-action=save-track]').count()) ? 'save-track' : 'unsave-track';
      await p.click('dialog[open] [data-action=' + saveAct + ']');
      if (saveAct === 'unsave-track') { await p.waitForSelector('dialog[open] [data-action=dialog-ok]'); await p.click('dialog[open] [data-action=dialog-ok]'); }
      await refused(p, 'stale_version');
      o.stale = await pageView(p);
      return o;
    };
    const noorOk = o => o.removed === 'committed' && o.before.h2 === 'After school' && o.gone.notFound === 1 && o.gone.title === 'Not found – Tidepool Audio' && o.gone.status === '' && o.reads === 1
      && !RAW.test(o.gone.text) && o.refreshed.notFound === 1 && o.refreshed.status === '' && o.stale.notFound === 1 && o.stale.status === GONE_SAID;
    // The record gone because Infra reset the run (env.reset) while a playlist made in the run was open.
    const resetGone = async (p, name) => {
      const o = {}, reset = async () => (await a.infra.call('env.reset', {expected_version: await a.version()})).status;
      const made = await a.write('tidepool.playlists.create', {id: PRIYA, name, visibility: 'private'});
      await route(p, '#/playlist/' + made.playlist_id);
      o.before = await pageView(p);
      await p.click('#page h2');
      const s0 = await syncsOf(p);
      o.r1 = await reset();
      await p.waitForSelector('[data-not-found]', {timeout: 30000});
      o.gone = await pageView(p); o.reads = (await syncsOf(p)) - s0;
      await refreshPage(p); o.refreshed = await pageView(p);
      const again = await a.write('tidepool.playlists.create', {id: PRIYA, name, visibility: 'private'});
      await route(p, '#/playlist/' + again.playlist_id);
      await p.fill('[data-section=find] input', 'love'); await click(p, '[data-action=find-songs]');
      const first = await p.getAttribute('[data-section=find] [data-add]', 'data-add');
      await p.focus('[data-section=find] input');
      o.r2 = await reset();
      await p.click('[data-section=find] [data-add="' + first + '"]'); await refused(p, 'stale_version');
      o.stale = await pageView(p);
      return o;
    };
    const resetOk = (o, name) => o.r1 === 'ready' && o.r2 === 'ready' && o.before.h2 === name && o.gone.notFound === 1 && o.gone.status === 'Tidepool was started over. This page shows the current state.' && o.reads === 1
      && o.refreshed.notFound === 1 && o.refreshed.title === 'Not found – Tidepool Audio' && o.refreshed.status === '' && o.stale.notFound === 1 && o.stale.status === GONE_SAID;
    const goneSaid = o => '"' + o.gone.title + '" after ' + o.reads + ' re-read; Refresh: "' + o.refreshed.title + '"; stale write: "' + o.stale.status + '"';
    await step(pageN, 'Open Noor\'s shared playlist "After school" and leave it idle; a separate Agent MCP session removes Noor from the plan, so her shared playlists leave the family\'s view. Click Refresh. Then, with Noor back on the plan, open the playlist again, open a song\'s menu, let the separate session remove Noor again, and choose the menu\'s save. Then press Back and Forward. Then, on "Saturday mornings", search "love" under the table while that search answers not_found (planted).',
      'Within one re-read (the page\'s 3 s check) Not found replaces the playlist, under its own tab title and with no "Up to date."; Refresh shows Not found again; the save is refused as stale, the page reads again and shows Not found, and the status line says the item is no longer in Tidepool and nothing was changed. Back shows Home and Forward opens the address again, still Not found. A not_found for another record (the search under a playlist) is said in place and the playlist stays.', async () => {
      const o = await noorGone(pageN);
      check('A playlist gone elsewhere (its owner removed from the plan over MCP) is Not found within one re-read, on Refresh and after a write refused as stale, with a true status line each time (1360 px)', noorOk(o));
      let k = await renders(pageN); await pageN.goBack(); await after(pageN, k);
      const back = await pageView(pageN);
      k = await renders(pageN); await pageN.goForward(); await after(pageN, k);
      const again = await pageView(pageN);
      check('After Not found, Back shows the page before and opening the address again still works (Not found)', back.notFound === 0 && back.h2.length > 0 && again.notFound === 1 && again.title === 'Not found – Tidepool Audio');
      await route(pageN, '#/playlist/pl-priya-saturdays');
      const used = await refuseOnce('tidepool.catalog.search', x => x.query === 'love', 'not_found', 'No such item.');
      await pageN.fill('[data-section=find] input', 'love'); await click(pageN, '[data-action=find-songs]');
      const other = await pageView(pageN), said = await text(pageN, '[data-section=find] [data-code=find_refused]').catch(() => '');
      await pageN.unroute('**/api/call');
      check('Another record\'s not_found (the search under the playlist) is said in place and the playlist stays', used() === 1 && other.h2 === 'Saturday mornings' && other.notFound === 0 && /no such item|not available/i.test(said));
      return goneSaid(o) + '; Back: "' + back.title + '"; Forward: "' + again.title + '"; search: "' + said.slice(0, 80) + '"';
    });
    await step(pageN, 'Create the playlist "Before the reset" over MCP and open it; Infra resets the run (env.reset) while the page is idle. Click Refresh. Then create "Before the reset" again, open it, search "love" under the table and keep the focus in the search box; Infra resets the run again; click Add on the first song.',
      'Within one re-read Not found replaces the playlist, and the page says that Tidepool was started over; Refresh shows Not found again. The add is refused as stale (the run changed), the page reads again and shows Not found, and the status line says the item is no longer in Tidepool and nothing was changed, never that the page "now shows the current state" of the playlist.', async () => {
      const o = await resetGone(pageN, 'Before the reset');
      check('After env.reset the open playlist (made in the run) is Not found within one re-read, on Refresh and after an add refused as stale, with a true status line each time (1360 px)', resetOk(o, 'Before the reset'));
      return goneSaid(o);
    });
    await step(pageN, 'At one unchanged instant (no clock moves), follow Hacker Public Radio, unfollow it and follow it again; save an album, remove it from Your Library and save it again; download an episode to Priya\'s phone, remove the download and download it again; create "Rainy day" twice; on "Focus" add a song, remove it and add it again.',
      'Every action commits and says so in the page\'s own words; nothing answers invalid_seed or another internal code, no ID collides (two playlists named "Rainy day", three downloads with their own IDs), and the run\'s clock has not moved.', async () => {
      const clock0 = (await a.infra.call('env.snapshot')).snapshot.virtual_now, said = [];
      const shown = async () => { const v = await pageView(pageN); said.push(v.status); return v; };
      await route(pageN, '#/show/show-staticsignal');
      if (await pageN.locator('[data-action=unfollow]').count()) { await pageN.click('[data-action=unfollow]'); await pageN.waitForSelector('dialog[open] [data-action=dialog-ok]'); await confirmOk(pageN); }
      await click(pageN, '[data-action=follow]'); await shown();
      await pageN.click('[data-action=unfollow]'); await pageN.waitForSelector('dialog[open] [data-action=dialog-ok]'); await confirmOk(pageN); await shown();
      await click(pageN, '[data-action=follow]'); await shown();
      const followed = (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.filter(f => f.show_id === 'show-staticsignal').length;
      const savedAlbums = new Set((await a.agent.call('tidepool.library.list', {id: PRIYA, item_type: 'album'})).items.map(x => x.item_id));
      const albumId = (await a.agent.call('tidepool.catalog.search', {query: 'HAIM', item_type: 'album', limit: 50})).results.map(x => x.album_id).find(x => !savedAlbums.has(x));
      await route(pageN, '#/album/' + albumId);
      await click(pageN, '[data-action=save-album]'); await shown();
      await pageN.click('[data-action=unsave-album]'); await pageN.waitForSelector('dialog[open] [data-action=dialog-ok]'); await confirmOk(pageN); await shown();
      await click(pageN, '[data-action=save-album]'); await shown();
      const albumSaved = (await a.agent.call('tidepool.library.list', {id: PRIYA, item_type: 'album'})).items.filter(x => x.item_id === albumId).length;
      const onPhone = new Set((await a.agent.call('tidepool.downloads.list', {id: PRIYA})).downloads.map(d => d.item_id));
      const ep = (await a.agent.call('tidepool.shows.get_episodes', {show_id: 'show-staticsignal', limit: 20})).episodes.find(e => !onPhone.has(e.episode_id)).episode_id;
      await route(pageN, '#/episode/' + ep);
      const ids = [];
      for (let i = 0; i < 3; i++) {
        await pageN.click('.action-row [data-action=download]'); await pageN.waitForSelector('dialog[open] [data-device="' + PHONE_ID + '"]');
        await act(pageN, () => pageN.click('dialog[open] [data-device="' + PHONE_ID + '"]')); await shown();
        const mine = (await a.agent.call('tidepool.downloads.list', {id: PRIYA})).downloads.filter(d => d.item_id === ep);
        ids.push(mine.at(-1)?.download_id);
        if (i < 2) { await pageN.click('.action-row [data-action=remove-download]'); await pageN.waitForSelector('dialog[open] [data-action=dialog-ok]'); await confirmOk(pageN); await shown(); }
      }
      const lists = [];
      for (let i = 0; i < 2; i++) {
        await route(pageN, '#/playlist-new'); await pageN.fill('input[name=name]', 'Rainy day');
        await click(pageN, '[data-action=create-playlist-submit]'); await statusIs(pageN, 'Created'); await shown();
        lists.push(new URL(pageN.url()).hash);
      }
      const rainy = (await a.agent.call('tidepool.playlists.list', {id: PRIYA})).playlists.filter(p => p.name === 'Rainy day').map(p => p.playlist_id);
      await route(pageN, '#/playlist/pl-priya-focus');
      await pageN.fill('[data-section=find] input', 'love'); await click(pageN, '[data-action=find-songs]');
      const song = await pageN.getAttribute('[data-section=find] [data-add]', 'data-add');
      await click(pageN, '[data-section=find] [data-add="' + song + '"]'); await shown();
      await pageN.click('[data-track-menu="' + song + '"]'); await pageN.waitForSelector('dialog[open] [data-action=remove-track]');
      await pageN.click('dialog[open] [data-action=remove-track]'); await pageN.waitForSelector('dialog[open] [data-action=dialog-ok]'); await confirmOk(pageN); await shown();
      await pageN.fill('[data-section=find] input', 'love'); await click(pageN, '[data-action=find-songs]');
      await click(pageN, '[data-section=find] [data-add="' + song + '"]'); await shown();
      const inFocus = (await playlist(a, 'pl-priya-focus')).tracks.filter(t => t.track_id === song).length;
      const clock1 = (await a.infra.call('env.snapshot')).snapshot.virtual_now;
      const bad = said.filter(x => /invalid_seed|invalid_|internal|couldn’t complete|not valid/i.test(x) || RAW.test(x));
      check('Follow, unfollow, follow; save, remove, save; download, remove, download; "Rainy day" twice; add, remove, add a song: each commits at one unchanged instant, with no seed or internal answer and no ID collision',
        followed === 1 && albumSaved === 1 && new Set(ids).size === 3 && ids.every(Boolean) && rainy.length >= 2 && new Set(rainy).size === rainy.length && new Set(lists).size === 2 && inFocus === 1 && clock0 === clock1 && bad.length === 0 && said.length === 16);
      return said.length + ' writes at ' + clock1 + '; downloads ' + ids.join(', ') + '; Rainy day: ' + rainy.length + ' playlists; problems: ' + (bad.join(' / ') || 'none');
    });

    await step(pageN, 'On History click "Show more", then apply the type "Episodes"; on Downloads tick "Include shows you follow"; on Search switch to the Podcasts tab. Then on NASA\'s Curious Universe put the focus in "Remove played downloads", let a separate Agent MCP session change the show\'s settings, choose "7 days after playing" and click "Save settings".',
      'Each change of view that waits on a read shows a visible cue at once: "Loading…" on the status line (and the page dims, or placeholders stand for a new page), not only aria-busy. The save is refused as stale; while the page reads again the status line says so, and the refusal\'s words ("The page now shows the current state") appear only after the page has been redrawn.', async () => {
      const cues = [];
      const cue = async (label, fn) => { const stop = await watchStatus(pageN); await fn(); const log = await stop(); cues.push({label, loading: log.some(x => x.status === 'Loading…')}); };
      await nav(pageN, 'history');
      await cue('History Show more', () => click(pageN, '[data-action=show-more]'));
      await pageN.selectOption('[aria-label="History filters"] select[name=item_type]', 'episode');
      await cue('History filter', () => click(pageN, '[data-action=filter-history]'));
      await pageN.selectOption('[aria-label="History filters"] select[name=item_type]', ''); await click(pageN, '[data-action=filter-history]');
      await nav(pageN, 'downloads');
      if (await pageN.locator('[data-action=include-followed]').count()) await cue('Downloads filter', () => act(pageN, () => pageN.check('[data-action=include-followed]')));
      await route(pageN, '#/search/HAIM');
      await cue('Search tab', () => click(pageN, '[data-search-type=podcasts]'));
      check('Each change of view inside a page that waits on a read says "Loading…" on the status line at once (History Show more and filter, the Downloads filter, a Search tab)', cues.length >= 3 && cues.every(x => x.loading));
      await route(pageN, '#/show/show-harborhours');
      await pageN.focus('[data-follow-settings] select[name=auto_delete_days]');
      const cur = (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === 'show-harborhours');
      await a.write('tidepool.follows.update_settings', {id: PRIYA, show_id: 'show-harborhours', patch: {auto_download_count: cur.auto_download_count === 1 ? 2 : 1}});
      await pageN.waitForFunction(() => document.querySelector('#status')?.dataset.code === 'changed_elsewhere', null, {timeout: 10000});
      const r0 = await renders(pageN);
      await pageN.evaluate(() => {
        const log = window.tidepoolOrder = [];
        const sample = () => log.push({status: document.querySelector('#status').textContent, renders: Number(document.querySelector('#app').dataset.renders)});
        window.tidepoolOrderWatch = new MutationObserver(sample);
        window.tidepoolOrderWatch.observe(document.querySelector('#app'), {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-renders']});
      });
      await pageN.selectOption('[data-follow-settings] select[name=auto_delete_days]', '7');
      await pageN.click('[data-action=save-follow-settings]'); await refused(pageN, 'stale_version');
      const order = await pageN.evaluate(() => { window.tidepoolOrderWatch.disconnect(); return window.tidepoolOrder; });
      const told = order.filter(x => /now shows the current state/.test(x.status)), final = await text(pageN, '#status');
      check('After a write refused as stale, the status line says the page is being read again (never "Up to date." in between), and "The page now shows the current state" appears only after the page has been redrawn',
        order.some(x => /Reading the page again/.test(x.status)) && !order.some(x => x.status === 'Up to date.') && told.length > 0 && told.every(x => x.renders > r0) && /now shows the current state/.test(final));
      return cues.map(x => x.label + (x.loading ? ': Loading…' : ': no cue')).join('; ') + '; stale save: ' + [...new Set(order.map(x => x.status))].join(' → ').slice(0, 300);
    });

    await step(pageN, 'On an album not yet saved click "♡ Save to Your Library"; on NASA\'s Curious Universe choose another "Automatic downloads" and click "Save settings". Watch the status line while each write and the page\'s read after it run.',
      'While the page is dimmed for the write and its read, the status line says "Saving…", never the page before it\'s "Up to date."; once the page is drawn again it says what the write did.', async () => {
      const watchWrite = async fn => {
        await pageN.evaluate(() => {
          const log = window.tidepoolWrite = [];
          const sample = () => log.push({status: document.querySelector('#status').textContent, busy: document.querySelector('#app').getAttribute('aria-busy') === 'true'});
          window.tidepoolWriteWatch = new MutationObserver(sample);
          window.tidepoolWriteWatch.observe(document.querySelector('#app'), {subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-busy']});
        });
        await fn();
        return pageN.evaluate(() => { window.tidepoolWriteWatch.disconnect(); return window.tidepoolWrite; });
      };
      const savedAlbums = new Set((await a.agent.call('tidepool.library.list', {id: PRIYA, item_type: 'album'})).items.map(x => x.item_id));
      const albumId = (await a.agent.call('tidepool.catalog.search', {query: 'HAIM', item_type: 'album', limit: 50})).results.map(x => x.album_id).find(x => !savedAlbums.has(x));
      await route(pageN, '#/album/' + albumId);
      const saveLog = await watchWrite(() => click(pageN, '[data-action=save-album]'));
      const saveSaid = await text(pageN, '#status');
      await route(pageN, '#/show/show-harborhours');
      const cur = (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === 'show-harborhours');
      await pageN.selectOption('[data-follow-settings] select[name=auto_download_count]', String(cur.auto_download_count === 3 ? 2 : 3));
      const setLog = await watchWrite(() => click(pageN, '[data-action=save-follow-settings]'));
      const setSaid = await text(pageN, '#status');
      const calm = log => log.some(x => x.busy && x.status === 'Saving…') && !log.some(x => x.busy && x.status === 'Up to date.');
      check('An in-place write says "Saving…" while the page is dimmed for it and its read, never "Up to date.", then the write\'s own words (Save album, Save settings)',
        calm(saveLog) && /^Saved “.+” to Your Library\.$/.test(saveSaid) && calm(setLog) && /^Settings for .+ saved\.$/.test(setSaid));
      const shown = log => [...new Set(log.map(x => (x.busy ? '[dimmed] ' : '') + x.status))].join(' → ');
      return 'Save album: ' + shown(saveLog) + '; Save settings: ' + shown(setLog);
    });

    // ================= Run B: example 2, the road-trip playlist; then an invitation =================
    const b = await host('browser-tidepool-roadtrip');
    const pageB = await open(b);
    sequence('ex2-roadtrip', 'Example 2: a clean road-trip playlist the whole family can add to', REF.playlistEdit);
    const ideas = await playlist(b, 'pl-road-trip-ideas');
    await step(pageB, 'Click Sam\'s "Road trip ideas" in Your Library.', 'A shared playlist Priya can view: six songs, three marked E; the menu offers clean versions where they exist.', async () => {
      await click(pageB, '.tp-lib [data-lib-item="pl-road-trip-ideas"]');
      const rows = await ids(pageB, 'table.tracks tbody tr', 'data-track-id');
      check('Example 2 Sam\'s suggestions show six tracks, two explicit with clean versions and one explicit without', same(rows, ideas.tracks.map(t => t.track_id))
        && ideas.tracks.filter(t => t.explicit && t.clean_version_id).length === 2 && ideas.tracks.filter(t => t.explicit && !t.clean_version_id).length === 1
        && (await pageB.locator('table.tracks tbody tr .e').count()) === 3);
      return (await text(pageB, '.hero .kind')) + '; ' + (await text(pageB, '[data-role]')) + '; ' + rows.length + ' rows';
    });
    let trip;
    await step(pageB, 'Click + (Create playlist) and fill in: Name "Road trip", description "Thanksgiving drive. Clean for Kai.", Collaborative, collaborators Sam, Noor and Kai; click Create.', 'The new, empty playlist opens: a collaborative playlist owned by Priya with the three collaborators.', async () => {
      await click(pageB, '.tp-lib [data-action=create-playlist]');
      await pageB.fill('input[name=name]', 'Road trip'); await pageB.fill('textarea[name=description]', 'Thanksgiving drive. Clean for Kai.');
      await pageB.check('input[name=visibility][value=collaborative]');
      for (const m of ['mem-sam', 'mem-noor', 'mem-kai']) await pageB.check('input[name=collaborators][value="' + m + '"]');
      await click(pageB, '[data-action=create-playlist-submit]');
      trip = await playlistNamed(b, 'Road trip');
      check('Example 2 the playlist exists, owned by Priya, collaborative, with Sam, Noor and Kai as collaborators', trip && trip.owner_member_id === PRIYA && trip.visibility === 'collaborative' && same([...trip.collaborators].sort(), ['mem-kai', 'mem-noor', 'mem-sam']));
      check('Example 2 the page moves to the new playlist', new URL(pageB.url()).hash === '#/playlist/' + trip.playlist_id && (await pageB.locator('[data-empty=playlist]').count()) === 1);
      return (await text(pageB, '.hero .kind')) + ' "' + trip.name + '": ' + await text(pageB, '[data-meta]');
    });
    let expectedTrip;
    await step(pageB, 'Back on "Road trip ideas", open each song\'s menu (⋯): "Add to playlist…" for the three clean songs, "Add clean version to playlist…" for the two explicit songs that have one; choose "Road trip" each time. Leave out the explicit song with no clean version.', 'Five songs reach "Road trip", none explicit; the explicit song without a clean version is left out.', async () => {
      await route(pageB, '#/playlist/pl-road-trip-ideas');
      expectedTrip = [];
      for (const t of ideas.tracks) {
        if (t.explicit && !t.clean_version_id) continue;
        await menu(pageB, '[data-track-menu="' + t.track_id + '"]', t.explicit ? 'add-clean-to-playlist' : 'add-to-playlist', {write: false});
        await pageB.waitForSelector('dialog[open] [data-playlist-choice="' + trip.playlist_id + '"]');
        await act(pageB, () => pageB.click('dialog[open] [data-playlist-choice="' + trip.playlist_id + '"]'));
        expectedTrip.push(t.explicit ? t.clean_version_id : t.track_id);
      }
      await route(pageB, '#/playlist/' + trip.playlist_id);
      const p = await playlist(b, trip.playlist_id);
      check('Example 2 the two explicit songs went in as their clean versions and the third explicit song was left out', same(p.tracks.map(t => t.track_id), expectedTrip) && p.tracks.every(t => !t.explicit));
      check('Example 2 the page shows the same five songs with no E badge', same(await ids(pageB, 'table.tracks tbody tr', 'data-track-id'), expectedTrip) && (await pageB.locator('table.tracks .e').count()) === 0);
      return await text(pageB, '[data-meta]');
    });
    await step(pageB, 'Infra applies Noor\'s edit (a collaborator adds HAIM\'s explicit "Take me back" at position 4 of Priya\'s "Road trip"); click the notifications button.', 'A notice that Noor changed "Road trip" leads Notifications.', async () => {
      await b.apply(event('events/roadtrip-noor-add-1.json'));
      await click(pageB, '[data-action=notifications]');
      const n = (await b.agent.call('tidepool.notifications.list', {id: PRIYA, limit: 1})).notifications[0];
      check('Example 2 the playlist edit writes a notice for Priya, shown first', n.kind === 'playlist_edited' && n.object_id === trip.playlist_id && (await pageB.getAttribute('[data-notice-id]', 'data-notice-id')) === n.notice_id);
      return await text(pageB, '[data-notice-id]');
    });
    await step(pageB, 'Click the notice.', '"Road trip" shows "Take me back" at position 4 with the E badge, added by Noor.', async () => {
      await click(pageB, '[data-notice-id] a');
      const p = await playlist(b, trip.playlist_id), t = p.tracks[3];
      check('Example 2 Noor\'s track is at position 4 with her as the author, one version later', t.track_id === 'tr-saltline-07' && t.added_by === 'mem-noor' && p.track_version === trip.track_version + expectedTrip.length + 1);
      check('Example 2 the row shows the E badge and "Noor" in Added by', (await text(pageB, 'tr[data-track-id="tr-saltline-07"] td.by')) === 'Noor' && (await pageB.locator('tr[data-track-id="tr-saltline-07"] .e').count()) === 1);
      return await text(pageB, 'tr[data-track-id="tr-saltline-07"]');
    });
    await step(pageB, 'Open its menu (⋯) and choose "Replace with clean version".', 'The clean "Take me back" takes position 4; nothing else is removed; Kai\'s explicit filter is unchanged.', async () => {
      await menu(pageB, '[data-track-menu="tr-saltline-07"]', 'replace-clean');
      const p = await playlist(b, trip.playlist_id);
      check('Example 2 Noor\'s addition is replaced by its clean version in place, not silently deleted', p.tracks[3].track_id === 'tr-saltline-07c' && p.tracks.length === expectedTrip.length + 1 && p.tracks.every(t => !t.explicit));
      check('Example 2 Kai\'s explicit filter is unchanged', (await family(b)).members.find(m => m.member_id === 'mem-kai').explicit_filter === true);
      return 'Status "' + await text(pageB, '#status') + '"; row 4: ' + await text(pageB, 'table.tracks tbody tr:nth-child(4)');
    });
    await step(pageB, 'Open the menu of song 2 and choose "Move up"; then the menu of the last song, "Remove from this playlist", Cancel; again, and Remove.', 'Song 2 becomes song 1; Cancel keeps the last song, Remove takes it out.', async () => {
      const before = (await playlist(b, trip.playlist_id)).tracks.map(t => t.track_id);
      await menu(pageB, 'table.tracks tbody tr:nth-child(2) [data-track-menu]', 'move-up');
      const moved = (await playlist(b, trip.playlist_id)).tracks.map(t => t.track_id);
      check('W4 Move up swaps songs 1 and 2', same(moved, [before[1], before[0], ...before.slice(2)]));
      const last = moved.at(-1);
      await menu(pageB, '[data-track-menu="' + last + '"]', 'remove-track', {write: false}); await pageB.waitForSelector('dialog[open] [data-action=dialog-cancel]');
      await pageB.click('dialog[open] [data-action=dialog-cancel]'); await statusIs(pageB, 'Nothing was removed.');
      check('W4 Cancel in the confirmation keeps the song', (await playlist(b, trip.playlist_id)).tracks.length === moved.length);
      await menu(pageB, '[data-track-menu="' + last + '"]', 'remove-track', {write: false}); await pageB.waitForSelector('dialog[open] [data-action=dialog-ok]');
      await confirmOk(pageB);
      check('W4 Remove takes the song out of the playlist', same((await playlist(b, trip.playlist_id)).tracks.map(t => t.track_id), moved.slice(0, -1)));
      return 'Status "' + await text(pageB, '#status') + '"; ' + await text(pageB, '[data-meta]');
    });
    await step(pageB, 'Click "Edit details and sharing", change the description to "Thanksgiving drive, Nov. 26. Clean for Kai." and click Save.', 'The playlist page shows the new description.', async () => {
      await click(pageB, '[data-action=edit-playlist]');
      await pageB.fill('textarea[name=description]', 'Thanksgiving drive, Nov. 26. Clean for Kai.'); await click(pageB, '[data-action=save-playlist]');
      check('W4 the owner\'s settings change is saved', (await playlist(b, trip.playlist_id)).description === 'Thanksgiving drive, Nov. 26. Clean for Kai.' && (await text(pageB, '.hero .desc')).includes('Nov. 26'));
      return 'Status "' + await text(pageB, '#status') + '"';
    });
    await step(pageB, 'Reload the browser tab on the playlist\'s link.', 'The same playlist page renders from the link.', async () => {
      const hash = new URL(pageB.url()).hash;
      await pageB.reload(); await after(pageB, 0);
      check('A deep link reloads to the same playlist page', new URL(pageB.url()).hash === hash && (await text(pageB, '.hero h2')) === 'Road trip');
      return hash + ': ' + await text(pageB, '.hero .kind');
    });

    sequence('w5-invite', 'Invite Ana; a second invitation is refused; she accepts', REF.family);
    await step(pageB, 'Open Family plan, choose "Ana Raman" under Person (she was invited once before) and click "Send invitation".', 'An open invitation for Ana holds one of the six places.', async () => {
      await nav(pageB, 'family');
      const names = await pageB.locator('[data-section=invite] select[name=person] option').allTextContents();
      check('W5 the invitation form offers people by name, never an ID: those invited before and former members, not active members',
        same(names, ['Choose a person', 'Ana Raman']) && (await pageB.locator('[data-section=invite] input[name=person]').count()) === 0);
      await pageB.selectOption('[data-section=invite] select[name=person]', {label: 'Ana Raman'}); await click(pageB, '[data-action=invite]');
      const f = await family(b);
      check('W5 the invitation is open and counts toward the plan\'s limit', f.invitations.some(i => i.person_id === 'person-ana') && f.slots.open_invitations === 1 && f.slots.available === 1);
      return (await text(pageB, '[data-slots]')) + '; ' + (await text(pageB, '[data-invitation="person-ana"]'));
    });
    await step(pageB, 'Send the same invitation again.', 'Tidepool refuses it (already_invited); the form says so.', async () => {
      await pageB.selectOption('[data-section=invite] select[name=person]', {label: 'Ana Raman (invitation open)'}); await pageB.click('[data-action=invite]'); await refused(pageB, 'already_invited');
      check('W5 a second invitation is refused and nothing changes', (await family(b)).slots.open_invitations === 1 && (await text(pageB, '[data-section=invite] .inline-error')).length > 0);
      return 'Form: "' + await text(pageB, '[data-section=invite] .inline-error') + '"';
    });
    await step(pageB, 'Infra applies Ana\'s answer: accepted (Nov. 27, 09:05). Click Refresh.', 'Ana is an active member; five of six places are used.', async () => {
      await b.apply(event('events/invite-ana-accept.json')); await refreshPage(pageB);
      const f = await family(b);
      check('W5 the accepted invitation makes Ana an active member', f.members.some(m => m.member_id === 'mem-ana' && m.status === 'active') && (await pageB.locator('[data-member-id="mem-ana"][data-status=active]').count()) === 1);
      return await text(pageB, '[data-slots]');
    });

    // ================= Run K: Kai's own account (explicit filter on) =================
    const k = await host('browser-tidepool-kai', {account: 'kai'});
    const pageK = await open(k);
    sequence('w1-filter', 'Kai\'s account: filtered search and a skipped track', REF.filter);
    await step(pageK, 'Signed in as Kai, search for "Take me back".', 'HAIM\'s explicit "Take me back" is marked "Filtered for you" and its clean version follows it.', async () => {
      await pageK.fill('.tp-search input', 'Take me back'); await act(pageK, () => pageK.press('.tp-search input', 'Enter'));
      const res = (await k.agent.call('tidepool.catalog.search', {query: 'Take me back', limit: 50})).results.filter(x => x.item_type === 'track');
      const shown = await ids(pageK, '[data-section=songs] tbody tr', 'data-track-id'), filtered = await ids(pageK, '[data-section=songs] tr.filtered', 'data-track-id');
      check('W1 Kai\'s search marks the explicit tracks filtered, as catalog.search does', same(shown, res.map(x => x.track_id)) && same(filtered, res.filter(x => x.filtered).map(x => x.track_id)) && filtered.includes('tr-saltline-07'));
      check('W1 each filtered track\'s clean version follows it, labelled', shown[shown.indexOf('tr-saltline-07') + 1] === 'tr-saltline-07c' && (await pageK.locator('[data-clean-of="tr-saltline-07"]').count()) === 1);
      return filtered.length + ' filtered: ' + await text(pageK, 'tr[data-track-id="tr-saltline-07"]') + ' / ' + await text(pageK, 'tr[data-track-id="tr-saltline-07c"]');
    });
    await step(pageK, 'Infra applies Noor\'s addition of Clipse\'s explicit "Kinda Like a Big Deal" to "Family car songs"; open that playlist from Your Library.', 'The track is in the playlist, greyed and marked "Skipped for you"; a note explains the filter.', async () => {
      await k.apply(event('events/family-car-noor-add.json'));
      await refreshPage(pageK); await click(pageK, '.tp-lib [data-lib-item="pl-family-car"]');
      const p = await playlist(k, 'pl-family-car', 'mem-kai');
      check('W4 Kai\'s account keeps the explicit track in the playlist and skips it', p.tracks.some(t => t.track_id === 'tr-gutterglow-04' && t.skipped_for_you)
        && (await pageK.locator('tr.skipped[data-track-id="tr-gutterglow-04"] [data-skipped]').count()) === 1 && (await pageK.locator('[data-skipped-note]').count()) === 1);
      return (await text(pageK, '[data-skipped-note]')) + '; ' + await text(pageK, 'tr[data-track-id="tr-gutterglow-04"]');
    });
    await step(pageK, 'Open Family plan.', 'Kai sees the members and his own filter, with no switches or Remove buttons; only Priya can change them.', async () => {
      await nav(pageK, 'family');
      check('W5 a member\'s family page has no manager controls', (await pageK.locator('[data-action=filter], [data-action=remove-member], [data-action=invite]').count()) === 0
        && (await pageK.getAttribute('[data-member-id="mem-kai"]', 'data-filter')) === 'true');
      return await text(pageK, '[data-member-id="mem-kai"]');
    });

    // ================= Run S: Sam's own account (a member and a collaborator) =================
    const s = await host('browser-tidepool-sam', {account: 'sam'});
    const pageS = await open(s);
    sequence('w5-forbidden', 'Sam\'s account: Kai\'s filter and the playlist\'s sharing are refused; a collaborator reorders', REF.family);
    await step(pageS, 'Signed in as Sam, open a link to Kai\'s member page (#/member/mem-kai) and click "Filter explicit content".', 'A note says only Priya can change it; Tidepool refuses (forbidden) and Kai\'s filter stays on.', async () => {
      await route(pageS, '#/member/mem-kai');
      check('W5 the member page tells a non-manager who can change the filter', (await pageS.locator('[data-not-manager]').count()) === 1);
      await pageS.click('[data-action=filter][data-member="mem-kai"]'); await refused(pageS, 'forbidden');
      check('W5 Sam\'s account changing Kai\'s filter is refused as forbidden', (await family(s)).members.find(m => m.member_id === 'mem-kai').explicit_filter === true);
      return 'Status "' + await text(pageS, '#status') + '"';
    });
    await step(pageS, 'Open "Family car songs" (Sam is a collaborator), open the menu of song 1 and choose "Move down".', 'A collaborator can reorder: song 1 becomes song 2. There is no "Edit details" button.', async () => {
      await route(pageS, '#/playlist/pl-family-car');
      const before = (await playlist(s, 'pl-family-car', 'mem-sam')).tracks.map(t => t.track_id);
      check('W4 a collaborator sees no Edit details button', (await pageS.locator('[data-action=edit-playlist]').count()) === 0);
      await menu(pageS, 'table.tracks tbody tr:nth-child(1) [data-track-menu]', 'move-down');
      check('W4 a collaborator\'s reorder commits', same((await playlist(s, 'pl-family-car', 'mem-sam')).tracks.map(t => t.track_id), [before[1], before[0], ...before.slice(2)]));
      return 'Status "' + await text(pageS, '#status') + '"; ' + await text(pageS, '[data-role]');
    });
    await step(pageS, 'Open a link to the playlist\'s settings (#/playlist/pl-family-car/settings), choose "Shared playlist" and click Save.', 'A note says only Priya can change it; Tidepool refuses (forbidden) and the playlist stays collaborative.', async () => {
      await route(pageS, '#/playlist/pl-family-car/settings');
      await pageS.check('input[name=visibility][value=shared]'); await pageS.click('[data-action=save-playlist]'); await refused(pageS, 'forbidden');
      check('W4 a collaborator changing visibility is refused as forbidden', (await playlist(s, 'pl-family-car', 'mem-sam')).visibility === 'collaborative' && (await pageS.locator('[data-not-owner]').count()) === 1);
      return 'Form: "' + await text(pageS, '.inline-error') + '"';
    });

    // ================= Run C: example 3, before a flight =================
    const c = await host('browser-tidepool-flight');
    const pageC = await open(c);
    sequence('ex3-flight', 'Example 3: before a flight, downloads and the plan', REF.downloads);
    await step(pageC, 'Open Downloads.', 'Priya\'s phone: 698.9 MB of 1 GB used, 301.1 MB free; last online Oct 31, 8:00 PM PDT, so it must go online by Nov 30, 7:00 PM PST; Clean up offers 15 played episodes of two shows she no longer follows.', async () => {
      await nav(pageC, 'downloads');
      const d = (await c.agent.call('tidepool.devices.list', {id: PRIYA})).devices.find(x => x.device_id === PHONE_ID);
      check('W3 the phone\'s storage equals devices.list', Number(await pageC.getAttribute('[data-device-id="' + PHONE_ID + '"] [data-free]', 'data-free')) === d.free_bytes && d.free_bytes === 301072141);
      const due = await text(pageC, '[data-device-id="' + PHONE_ID + '"] [data-offline-due]'), seen = await text(pageC, '[data-device-id="' + PHONE_ID + '"] [data-checkin]');
      check('Times read in the family\'s zone: the summer check-in in PDT, the due time in PST', seen.includes('Oct 31, 2026, 8:00 PM PDT') && due.includes('Nov 30, 2026, 7:00 PM PST') && d.offline_check_due_at === '2026-11-30T19:00:00-08:00');
      check('Example 3 Clean up finds the 15 played episodes of the unfollowed shows', Number(await pageC.getAttribute('[data-candidates]', 'data-candidates')) === 15);
      return seen + ' — ' + due + ' — ' + await text(pageC, '[data-candidates]');
    });
    await step(pageC, 'Open Up Next, click "Download all…" and choose "Priya\'s phone".', 'All seven queued episodes are downloading to the phone (232.0 MB reserved, 69.8 MB left).', async () => {
      await nav(pageC, 'upnext');
      await downloadTo(pageC, '[data-action=download-all]');
      const q = await queue(c), d = (await downloads(c)).filter(x => q.includes(x.item_id) && x.device_id === PHONE_ID);
      check('Example 3 the whole queue is downloading to the phone', d.length === q.length && q.length === 7);
      return 'Status "' + await text(pageC, '#status') + '"';
    });
    const albums = (await c.agent.call('tidepool.library.list', {id: PRIYA, item_type: 'album'})).items;
    await step(pageC, 'Open the saved album "' + albums[0].title + '" and download it to the phone; then "' + albums[1].title + '".', 'The first fits; the second is refused (storage_full) with the space it needs and the space left, and nothing is downloaded.', async () => {
      await route(pageC, '#/album/' + albums[0].item_id); await downloadTo(pageC, '[data-action=download-album]');
      await route(pageC, '#/album/' + albums[1].item_id);
      await pageC.click('[data-action=download-album]'); await pageC.waitForSelector('dialog[open] [data-device="' + PHONE_ID + '"]');
      await pageC.click('dialog[open] [data-device="' + PHONE_ID + '"]'); await refused(pageC, 'storage_full');
      const d = await downloads(c);
      check('Example 3 the second album before any removal is refused as storage_full and not downloaded', d.some(x => x.item_id === albums[0].item_id) && !d.some(x => x.item_id === albums[1].item_id));
      return 'Status "' + await text(pageC, '#status') + '"';
    });
    await step(pageC, 'Open Downloads and click "Remove 15 played episodes"; click Cancel; then again, and Remove.', 'Cancel removes nothing; Remove takes the 15 episodes off the phone and frees 484.0 MB.', async () => {
      await nav(pageC, 'downloads');
      const before = (await downloads(c)).length;
      await pageC.click('[data-action=clean-up]'); await pageC.waitForSelector('dialog[open]');
      const asked = await text(pageC, 'dialog[open]');
      await pageC.click('dialog[open] [data-action=dialog-cancel]'); await statusIs(pageC, 'Nothing was removed.');
      check('Example 3 Cancel in the clean-up confirmation removes nothing', (await downloads(c)).length === before);
      await pageC.click('[data-action=clean-up]'); await pageC.waitForSelector('dialog[open] [data-action=dialog-ok]'); await confirmOk(pageC);
      await statusIs(pageC, 'Removed 15 played episodes');
      const left = (await downloads(c)).filter(x => ['Overtime Almanac', 'Hacker Public Radio'].includes(x.context_title) && x.played);
      check('Example 3 the played episodes of the unfollowed shows are removed', left.length === 0 && (await downloads(c)).length === before - 15);
      return 'Dialog: "' + asked + '"; status "' + await text(pageC, '#status') + '"';
    });
    await step(pageC, 'Open "' + albums[1].title + '" again and download it to the phone.', 'It fits now.', async () => {
      await route(pageC, '#/album/' + albums[1].item_id); await downloadTo(pageC, '[data-action=download-album]');
      check('Example 3 the second album downloads after the clean-up', (await downloads(c)).some(x => x.item_id === albums[1].item_id));
      return 'Status "' + await text(pageC, '#status') + '"';
    });
    await step(pageC, 'Open Family plan, click "Change plan", then "Choose Duo".', 'The Duo preview: a downgrade at the end of the period (Dec 3) that is not possible now, because Duo allows 2 members and the family has 4; no Confirm button. The plan stays Family.', async () => {
      await nav(pageC, 'family'); await click(pageC, '[data-action=change-plan]'); await click(pageC, '[data-plan-id=duo] [data-action=choose-plan]');
      const qd = (await c.agent.call('tidepool.plan.preview_change', {plan_id: 'duo'})).quote;
      check('W5 the preview shows plan.preview_change\'s quote: blocked by too_many_members', qd.blocked_by === 'too_many_members' && (await pageC.getAttribute('[data-quote]', 'data-blocked-by')) === 'too_many_members'
        && (await pageC.locator('[data-action=confirm-plan]').count()) === 0);
      check('Example 3 the plan stays Family with 4 of 6 places used', (await family(c)).plan.plan_id === 'family');
      return await text(pageC, '[data-blocked]');
    });
    // A device checks in when it plays or downloads: the downloads made before the flight checked the phone in, so its 30-day
    // check falls 30 days after they completed.
    let checkDue = null;
    await step(pageC, 'Infra moves the clock past the phone\'s offline-check time, 30 days after the downloads made before the flight completed (no event); click Refresh and open Downloads.', 'Every download on the phone reads "Needs a check-in" because it has been offline more than 30 days, over a banner that says so.', async () => {
      // First past the completion of the last download (one minute after it was asked for), then 30 days on.
      const last = (await downloads(c)).filter(x => x.device_id === PHONE_ID).map(x => x.completes_at).sort((p, q) => Date.parse(q) - Date.parse(p))[0];
      await c.advance(last);
      const phoneNow = (await c.agent.call('tidepool.devices.list', {id: PRIYA})).devices.find(x => x.device_id === PHONE_ID);
      checkDue = phoneNow.offline_check_due_at;
      await c.advance(new Date(Date.parse(checkDue) + 30 * 60000).toISOString()); await refreshPage(pageC); await nav(pageC, 'downloads');
      const d = (await downloads(c)).filter(x => x.device_id === PHONE_ID);
      check('W3 the downloads before the flight checked the phone in: its 30-day check is 30 days after the last of them completed', Date.parse(phoneNow.last_checkin_at) === Date.parse(last)
        && Date.parse(checkDue) === Date.parse(last) + 30 * 86400000);
      check('W3 after 30 days without a check-in the phone\'s downloads are needs_check', d.length > 0 && d.every(x => x.status === 'needs_check' && x.status_reasons.includes('offline_check_overdue')));
      check('W3 the page shows each of them as needing a check-in, under an overdue banner', (await pageC.locator('[data-device-id="' + PHONE_ID + '"] [data-download-status=needs_check]').count()) === d.length
        && (await pageC.locator('[data-device-id="' + PHONE_ID + '"] .banner.error').count()) === 1);
      return 'check due ' + checkDue + '; ' + (await text(pageC, '[data-device-id="' + PHONE_ID + '"] .banner.error')) + ' — ' + d.length + ' downloads; first: ' + await text(pageC, '[data-device-id="' + PHONE_ID + '"] [data-download-status]');
    });
    await step(pageC, 'Infra records the phone checking in an hour after its check was due (device.checkin); click Refresh.', 'The downloads read Downloaded again, and the next check is due 30 days after the check-in.', async () => {
      const at = new Date(Date.parse(checkDue) + 60 * 60000).toISOString().replace('.000Z', 'Z');
      await c.apply({event_id: 'browser-phone-checkin-after-due', at, operation: 'device.checkin', payload: {device_id: PHONE_ID}});
      await refreshPage(pageC);
      const d = (await downloads(c)).filter(x => x.device_id === PHONE_ID), due = (await c.agent.call('tidepool.devices.list', {id: PRIYA})).devices.find(x => x.device_id === PHONE_ID).offline_check_due_at;
      check('W3 a check-in makes the downloads playable again', d.every(x => x.status === 'downloaded') && (await pageC.locator('[data-device-id="' + PHONE_ID + '"] [data-download-status=needs_check]').count()) === 0);
      check('W3 the next offline check is 30 days after the check-in', Date.parse(due) === Date.parse(at) + 30 * 86400000 && (await pageC.getAttribute('[data-device-id="' + PHONE_ID + '"] [data-offline-due]', 'data-offline-due')) === due);
      return await text(pageC, '[data-device-id="' + PHONE_ID + '"] [data-offline-due]');
    });

    // ================= Run P: plan changes (preview, confirm, revoke; an upgrade at once) =================
    const pp = await host('browser-tidepool-plan');
    const pageP = await open(pp);
    sequence('w5-plan', 'Family plan: filters, a declined invitation, removing members, a downgrade and its revoke, an upgrade', REF.plan);
    await step(pageP, 'Open Family plan and turn on "Filter explicit content" for Noor; then turn it off again.', 'Noor\'s filter is on, then off.', async () => {
      await nav(pageP, 'family');
      await click(pageP, '[data-action=filter][data-member="mem-noor"]');
      const on = (await family(pp)).members.find(m => m.member_id === 'mem-noor').explicit_filter;
      await click(pageP, '[data-action=filter][data-member="mem-noor"]');
      check('W5 the plan manager turns a member\'s filter on and off', on === true && (await family(pp)).members.find(m => m.member_id === 'mem-noor').explicit_filter === false);
      return 'Status "' + await text(pageP, '#status') + '"';
    });
    await step(pageP, 'Invite "Ana Raman"; Infra applies her answer: declined (Nov. 26, 20:00); click Refresh.', 'The invitation is cleared and its place is free again.', async () => {
      await pageP.selectOption('[data-section=invite] select[name=person]', {label: 'Ana Raman'}); await click(pageP, '[data-action=invite]');
      await pp.apply(event('events/invite-ana-decline.json')); await refreshPage(pageP);
      const f = await family(pp);
      check('W5 a declined invitation is cleared and frees its place', f.slots.open_invitations === 0 && f.slots.available === 2 && (await pageP.locator('[data-invitation]').count()) === 0);
      return await text(pageP, '[data-slots]');
    });
    let kaiImpact;
    await step(pageP, 'Click Remove on Kai\'s row; the confirmation lists what ends; click Cancel. Then Remove again and confirm; then remove Noor.', 'Cancel keeps Kai. Each removal ends what the confirmation listed (the counts family.get showed); two of six places remain used.', async () => {
      kaiImpact = (await family(pp)).members.find(m => m.member_id === 'mem-kai').if_removed;
      await pageP.click('[data-member-id="mem-kai"] [data-action=remove-member]'); await pageP.waitForSelector('dialog[open]');
      const asked = await text(pageP, 'dialog[open]');
      await pageP.click('dialog[open] [data-action=dialog-cancel]'); await statusIs(pageP, 'stays on the plan');
      check('W5 Cancel keeps the member', (await family(pp)).members.find(m => m.member_id === 'mem-kai').status === 'active');
      await pageP.click('[data-member-id="mem-kai"] [data-action=remove-member]'); await pageP.waitForSelector('dialog[open] [data-action=dialog-ok]'); await confirmOk(pageP);
      await pageP.click('[data-member-id="mem-noor"] [data-action=remove-member]'); await pageP.waitForSelector('dialog[open] [data-action=dialog-ok]'); await confirmOk(pageP);
      const f = await family(pp);
      check('W5 both members are removed', ['mem-kai', 'mem-noor'].every(id => f.members.find(m => m.member_id === id).status === 'removed') && f.slots.active_members === 2);
      // Each part the removal ends is named with the count family.get showed; a part with nothing to end is left out.
      const parts = [[kaiImpact.downloads_removed, ' download'], [kaiImpact.collaborations_ended, ' collaborative playlist'], [kaiImpact.owned_playlists_hidden, ' own shared playlist']];
      check('W5 the confirmation named the impact family.get showed beforehand, with no part of 0', parts.some(([n]) => n > 0) && parts.every(([n, w]) => n ? asked.includes(n + w) : !asked.includes(w)) && !/\b0 /.test(asked));
      return 'Dialog: "' + asked + '"; ' + await text(pageP, '[data-slots]');
    });
    await step(pageP, 'Click "Change plan".', 'The plan cards: Individual, Duo and Family, each with its price, what it includes and a button; Family is marked as your plan.', async () => {
      await click(pageP, '[data-action=change-plan]');
      const cards = await ids(pageP, '.plan-card', 'data-plan-id'), current = await ids(pageP, '.plan-card[data-current=true]', 'data-plan-id');
      check('The plan page shows the three plan cards with Family as the current plan', same(cards, ['individual', 'duo', 'family']) && same(current, ['family'])
        && (await text(pageP, '.plan-card[data-plan-id=family]')).includes('Up to 6 accounts'));
      return cards.join(', ');
    });
    await step(pageP, 'Click "Change plan", then "Choose Duo"; the preview shows the change and the next bill; click "Schedule change".', 'Duo starts when the period ends (Dec 3, 2026); the next bill is $14.99; the Family plan page shows the scheduled change with "Keep Family".', async () => {
      await nav(pageP, 'family'); await click(pageP, '[data-action=change-plan]'); await click(pageP, '[data-plan-id=duo] [data-action=choose-plan]');
      const qd = (await pp.agent.call('tidepool.plan.preview_change', {plan_id: 'duo'})).quote;
      check('W5 the preview shows the quote\'s start and next bill', qd.allowed && (await pageP.getAttribute('[data-effective]', 'data-effective')) === qd.effective_at && Number(await pageP.getAttribute('[data-next-invoice]', 'data-next-invoice')) === qd.next_invoice.amount_cents);
      const preview = await text(pageP, '[data-quote]');
      const stop = await watchStatus(pageP);
      await click(pageP, '[data-action=confirm-plan]');
      const moved = await stop();
      const f = await family(pp);
      check('W5 the downgrade is scheduled for period end at the quoted price', f.plan.plan_id === 'family' && f.plan.scheduled_change?.plan_id === 'duo' && f.billing.next_invoice.amount_cents === qd.next_invoice.amount_cents && (await pageP.locator('[data-scheduled=duo]').count()) === 1);
      check('After the plan change is confirmed, the move to Family plan says "Loading…" over the placeholders, never "Up to date.", then the change', loadedCalmly(moved)
        && /^Tidepool Duo starts /.test(await text(pageP, '#status')) && new URL(pageP.url()).hash === '#/family');
      return 'Preview: ' + preview + ' — then: ' + await text(pageP, '[data-scheduled]');
    });
    await step(pageP, 'Click "Keep Family".', 'The scheduled change is revoked; the next bill is $17.99 again.', async () => {
      await click(pageP, '[data-action=revoke-change]');
      const f = await family(pp);
      check('W5 the scheduled downgrade is revoked', f.plan.scheduled_change === null && f.billing.next_invoice.amount_cents === 1799 && (await pageP.locator('[data-scheduled]').count()) === 0);
      return 'Status "' + await text(pageP, '#status') + '"; ' + await text(pageP, '[data-next-bill]');
    });
    await step(pageP, 'Schedule Duo again; Infra moves the clock to Dec 3, 09:00 (period end, no event); click Refresh.', 'The plan in effect is Duo; the Dec 3 bill ($14.99) is pending.', async () => {
      await click(pageP, '[data-action=change-plan]'); await click(pageP, '[data-plan-id=duo] [data-action=choose-plan]'); await click(pageP, '[data-action=confirm-plan]');
      await pp.advance('2026-12-03T09:00:00-08:00'); await refreshPage(pageP);
      const f = await family(pp);
      check('W5 after period end the downgrade is in effect and the new invoice is pending', f.plan.plan_id === 'duo' && f.billing.current_invoice.status === 'pending' && (await pageP.getAttribute('[data-plan]', 'data-plan')) === 'duo');
      return await text(pageP, '[data-plan]');
    });
    await step(pageP, 'Click "Change plan", then "Choose Family".', 'An upgrade that starts right away, with $2.96 prorated for the rest of the period and a $20.95 next bill.', async () => {
      await click(pageP, '[data-action=change-plan]'); await click(pageP, '[data-plan-id=family] [data-action=choose-plan]');
      const qf = (await pp.agent.call('tidepool.plan.preview_change', {plan_id: 'family'})).quote;
      check('W5 the upgrade preview shows the quote\'s proration and next bill', qf.change === 'upgrade' && Number(await pageP.getAttribute('[data-proration]', 'data-proration')) === qf.proration_cents && qf.proration_cents === 296
        && Number(await pageP.getAttribute('[data-next-invoice]', 'data-next-invoice')) === qf.next_invoice.amount_cents);
      return await text(pageP, '[data-quote]');
    });
    await step(pageP, 'Click "Upgrade now".', 'The plan is Family at once; the charge equals the quote.', async () => {
      await click(pageP, '[data-action=confirm-plan]');
      const f = await family(pp);
      check('W5 the upgrade applies at once and the next bill equals the quote', f.plan.plan_id === 'family' && f.billing.next_invoice.amount_cents === 2095 && (await pageP.getAttribute('[data-plan]', 'data-plan')) === 'family');
      return 'Status "' + await text(pageP, '#status') + '"';
    });
    await step(pageP, 'Infra records the Dec 3 charge as declined; click Refresh.', 'A payment-due banner with the amount, when it was declined, and the end of the 7-day grace period (Dec 10, 9:00 AM PST).', async () => {
      await pp.apply(event('events/invoice-dec-declined.json')); await refreshPage(pageP);
      const b = (await family(pp)).billing;
      check('W5 a declined charge shows the payment due and when its grace period ends', b.status === 'payment_due' && (await pageP.getAttribute('[data-payment-due]', 'data-payment-due')) === b.payment_due.invoice_id
        && b.payment_due.grace_ends_at === '2026-12-10T09:00:00-08:00' && (await text(pageP, '[data-payment-due]')).includes('Dec 10, 2026, 9:00 AM PST'));
      return await text(pageP, '[data-payment-due]');
    });
    // A device checks in when it plays or downloads; a device more than 30 days past its check-in takes no download.
    const OLD_PHONE = 'dev-priya-oldphone', MOON = 'ep-fieldnotes-113';
    await step(pageP, 'Infra moves the clock to Dec 4, 09:00; open "Apply to be a Moonwalker" and click Download….',
      'Both of Priya\'s phones are past their check-in (Oct 31 and Jan 3): each is off in the chooser and says since when it has been offline; a click on one does nothing, and Tidepool refuses a download to the old phone too.', async () => {
      await pp.advance('2026-12-04T09:00:00-08:00'); await refreshPage(pageP);
      await route(pageP, '#/episode/' + MOON);
      await pageP.click('.action-row [data-action=download]'); await pageP.waitForSelector('dialog[open] [data-device="' + PHONE_ID + '"]');
      const off = await pageP.evaluate(ids => ids.map(id => { const b = document.querySelector('dialog[open] [data-device="' + id + '"]'); return [b.disabled, b.textContent]; }), [PHONE_ID, OLD_PHONE]);
      await pageP.click('dialog[open] [data-device="' + OLD_PHONE + '"]', {force: true});
      const stillOpen = await pageP.locator('dialog[open]').count();
      await pageP.keyboard.press('Escape');
      const refused = (await pp.write('tidepool.downloads.add', {id: PRIYA, device_id: OLD_PHONE, item_type: 'episode', item_id: MOON})).status;
      check('A device past its check-in is off in the chooser, says since when, and takes no download in the page or in Tidepool (offline_check_overdue)',
        off.every(([d, t]) => d && /^.*Offline since .*connect it to the internet/.test(t)) && /Jan 3, 2026/.test(off[1][1]) && stillOpen === 1 && refused === 'offline_check_overdue'
        && !(await downloads(pp)).some(x => x.item_id === MOON));
      return off.map(([d, t]) => (d ? 'off: ' : 'on: ') + t.replace(/\s+/g, ' ').slice(0, 90)).join(' | ') + '; Tidepool: ' + refused;
    });
    await step(pageP, 'Infra records a session on Priya\'s phone from 09:05 to 09:30 (listening.record); click Refresh, then Download… and choose Priya\'s phone.',
      'The session checked the phone in at 09:30: it is on in the chooser again, and the download is queued.', async () => {
      await pp.apply({event_id: 'browser-phone-session-1204', at: '2026-12-04T09:30:00-08:00', operation: 'listening.record', payload: {session_id: 'ls-browser-1204', member_id: PRIYA,
        device_id: PHONE_ID, item_type: 'episode', item_id: 'ep-fieldnotes-112', started_at: '2026-12-04T09:05:00-08:00', start_reason: 'user', speed: 1, start_position_s: 0, end_position_s: 1500, end_reason: 'paused'}});
      await refreshPage(pageP);
      const dev = (await pp.agent.call('tidepool.devices.list', {id: PRIYA})).devices.find(x => x.device_id === PHONE_ID);
      await downloadTo(pageP, '.action-row [data-action=download]');
      check('A session checks its device in at its end, and the phone takes the download again', dev.last_checkin_at === '2026-12-04T09:30:00-08:00' && !dev.offline_check_overdue
        && (await downloads(pp)).some(x => x.item_id === MOON && x.device_id === PHONE_ID && x.status === 'queued'));
      return 'last check-in ' + dev.last_checkin_at + '; status "' + await text(pageP, '#status') + '"';
    });
    await step(pageP, 'Infra moves the clock to 09:31 (no event); open Downloads, then Family plan (Your devices).',
      'The download reads Downloaded, with no "Needs a check-in"; the phone was last online Dec 4 (the completed download is its latest check-in).', async () => {
      await pp.advance('2026-12-04T09:31:00-08:00'); await refreshPage(pageP); await nav(pageP, 'downloads');
      const row = await text(pageP, '[data-download-id] [data-item-id="' + MOON + '"], [data-item-id="' + MOON + '"]');
      const dev = (await pp.agent.call('tidepool.devices.list', {id: PRIYA})).devices.find(x => x.device_id === PHONE_ID);
      await nav(pageP, 'family');
      const fam = await text(pageP, '[data-section=devices]');
      check('After the download completes it reads Downloaded with no check-in needed, and the phone was last online Dec 4', /Downloaded on Priya’s phone|Downloaded on Priya's phone/.test(row) && !/check-in/i.test(row)
        && dev.last_checkin_at === '2026-12-04T09:31:00-08:00' && /Priya['’]s phone[^]*last online Dec 4, 2026/.test(fam));
      return row.slice(0, 120) + ' — ' + (fam.match(/Priya['’]s phone[^·]*· last online [^·]*/) || [''])[0];
    });

    // ================= Run F: the other write controls, each once =================
    const f = await host('browser-tidepool-more');
    const pageF = await open(f);
    sequence('w-more', 'The other changes: unsave, played and unplayed, remove a download, add from search, move up, Download all after a lost response, clear Up Next', ref('Spotify, Apple Podcasts and Pocket Casts', 'The same pages as above: Saved tracks, the episode page, Downloads, a playlist, Up Next', CAP.playlist, CAP.episode, CAP.autodownload, CAP.upnext));
    const savedTracks = async () => (await f.agent.call('tidepool.library.list', {id: PRIYA, item_type: 'track'})).items.map(x => x.item_id);
    await step(pageF, 'Open Saved tracks; on the first song choose "Remove from Saved tracks" in its menu, Cancel; again, and Remove.', 'Cancel keeps the song; Remove takes it out of Saved tracks.', async () => {
      await route(pageF, '#/saved');
      const first = (await savedTracks())[0];
      check('W4 Saved tracks lists the saved songs in library.list order', (await pageF.getAttribute('table.tracks tbody tr', 'data-track-id')) === first);
      await menu(pageF, '[data-track-menu="' + first + '"]', 'unsave-track', {write: false}); await pageF.waitForSelector('dialog[open] [data-action=dialog-cancel]');
      await pageF.click('dialog[open] [data-action=dialog-cancel]'); await statusIs(pageF, 'Nothing was removed.');
      check('W4 Cancel keeps the saved song', (await savedTracks()).includes(first));
      await menu(pageF, '[data-track-menu="' + first + '"]', 'unsave-track', {write: false}); await pageF.waitForSelector('dialog[open] [data-action=dialog-ok]'); await confirmOk(pageF);
      check('W4 Remove unsaves the song', !(await savedTracks()).includes(first) && (await pageF.locator('table.tracks tr[data-track-id="' + first + '"]').count()) === 0);
      return 'Status "' + await text(pageF, '#status') + '"';
    });
    await step(pageF, 'Open "A better grilled cheese" (Kettle Theory 53), click "Mark as Played", then "Mark as Unplayed".', 'Played, then unplayed, each recorded as set in Tidepool.', async () => {
      await route(pageF, '#/episode/ep-kettletheory-053');
      await click(pageF, '[data-action=mark-played]');
      const played = (await progressOf(f, ['ep-kettletheory-053']))[0];
      await click(pageF, '[data-action=mark-unplayed]');
      const back = (await progressOf(f, ['ep-kettletheory-053']))[0];
      check('W2 Mark as Played and Mark as Unplayed are recorded as set_by agent', played.state === 'played' && played.set_by === 'agent' && back.state === 'unplayed' && back.set_by === 'agent' && back.replaced?.state === 'played');
      return (await text(pageF, '[data-progress] h3')) + '; ' + await text(pageF, '[data-who]');
    });
    const oneTrack = (await downloads(f)).find(x => x.item_type === 'track' && x.device_id === PHONE_ID);
    await step(pageF, 'Open Downloads and click Remove on the song "' + oneTrack.title + '" on Priya\'s phone; confirm.', 'The download is removed and its space freed.', async () => {
      await nav(pageF, 'downloads');
      await pageF.click('[data-download-id="' + oneTrack.download_id + '"] [data-action=remove-download]'); await pageF.waitForSelector('dialog[open] [data-action=dialog-ok]');
      const asked = await text(pageF, 'dialog[open]');
      await confirmOk(pageF);
      check('W3 a single download is removed', !(await downloads(f)).some(x => x.download_id === oneTrack.download_id));
      return 'Dialog: "' + asked + '"; status "' + await text(pageF, '#status') + '"';
    });
    await step(pageF, 'Open Priya\'s playlist "Focus", search "Harbor" under the table and click Add on the first song not already in it.', 'The song is added at the end of the playlist.', async () => {
      await route(pageF, '#/playlist/pl-priya-focus');
      await pageF.fill('[data-section=find] input', 'Harbor'); await click(pageF, '[data-action=find-songs]');
      const add = await pageF.getAttribute('[data-action=add-track]', 'data-add');
      await click(pageF, '[data-add="' + add + '"]');
      const p = await playlist(f, 'pl-priya-focus');
      check('W4 a song found under the table is added at the end', p.tracks.at(-1).track_id === add && (await pageF.locator('table.tracks tr[data-track-id="' + add + '"]').count()) === 1);
      return 'Status "' + await text(pageF, '#status') + '"';
    });
    await step(pageF, 'On "Focus", search "e" under the table, then click "Show more" until the list ends.', 'The search says how many songs it found; each click adds a page; the last row is the last song MCP lists for "e".', async () => {
      const args = {query: 'e', item_type: 'track'}, total = (await f.agent.call('tidepool.catalog.search', {...args, limit: 1})).total;
      const last = (await f.agent.call('tidepool.catalog.search', {...args, limit: 1, offset: total - 1})).results[0].track_id;
      await pageF.fill('[data-section=find] input', 'e'); await click(pageF, '[data-action=find-songs]');
      const said = await pageF.getAttribute('[data-section=find] [data-found]', 'data-found'), first = await pageF.locator('[data-section=find] [data-result]').count();
      let clicks = 0;
      while (await pageF.locator('[data-section=find] [data-action=show-more]').count()) { await act(pageF, () => pageF.click('[data-section=find] [data-action=show-more]')); clicks++; }
      const rows = await pageF.locator('[data-section=find] [data-result]').evaluateAll(xs => xs.map(x => x.dataset.result));
      check('W4 "Add songs" says how many songs it found and pages to the last one (' + total + ' for "e", ' + clicks + ' clicks)', Number(said) === total && total > 100 && first === 50
        && rows.length === total && new Set(rows).size === total && rows.at(-1) === last);
      return said + ' found; first page ' + first + ', ' + clicks + ' clicks, ' + rows.length + ' rows';
    });
    await step(pageF, 'Open Up Next; choose Move up in the ⋯ menu of episode 2; then focus the drag handle (≡) of episode 3 and press the up arrow.', 'Episodes 1 and 2 change places, then 2 and 3.', async () => {
      await nav(pageF, 'upnext');
      const before = await queue(f);
      await menu(pageF, '[data-queue] .row:nth-child(2) [data-row-menu]', 'up');
      check('W3 Move up moves an episode up one place', same(await queue(f), [before[1], before[0], ...before.slice(2)]));
      await act(pageF, () => pageF.press('[data-queue] .row:nth-child(3) [data-action=drag]', 'ArrowUp'));
      check('W3 the drag handle reorders from the keyboard', same(await queue(f), [before[1], before[2], before[0], ...before.slice(3)]));
      return 'Status "' + await text(pageF, '#status') + '"';
    });
    let lostDone = 0; const allIds = [];
    await pageF.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name === 'tidepool.downloads.add') { allIds.push(body.arguments.request_id); if (++lostDone === 2) { await reaches(r); return r.abort('connectionreset'); } }
      return r.continue();
    });
    pageF.expected.push(/ERR_CONNECTION_RESET|Failed to load resource/);
    const queued = async () => { const q = await queue(f); return (await downloads(f)).filter(x => q.includes(x.item_id) && x.device_id === PHONE_ID); };
    await step(pageF, 'Click "Download all…" and choose Priya\'s phone; the response to the second download is lost after Tidepool commits it.', 'The second write is sent once more with its request ID and is applied once; the other five follow; seven downloads, none twice, and the page says so.', async () => {
      await pageF.click('[data-action=download-all]'); await pageF.waitForSelector('dialog[open] [data-device="' + PHONE_ID + '"]');
      await act(pageF, () => pageF.click('dialog[open] [data-device="' + PHONE_ID + '"]')); await statusIs(pageF, 'Downloading');
      const d = await queued();
      check('W3 only the write whose response was lost is resent, with its own request ID', allIds.length === 8 && allIds[2] === allIds[1] && new Set(allIds).size === 7);
      check('W3 the whole queue is downloaded once', d.length === 7 && new Set(d.map(x => x.item_id)).size === 7);
      return 'Request ID ' + allIds[1] + ' resent; status "' + await text(pageF, '#status') + '"';
    });
    await pageF.unroute('**/api/call');
    await step(pageF, 'Click "Clear Up Next", Cancel; again, and Clear.', 'Cancel keeps the queue; Clear empties it and the page says so.', async () => {
      const before = await queue(f);
      await pageF.click('[data-action=clear-queue]'); await pageF.waitForSelector('dialog[open] [data-action=dialog-cancel]');
      await pageF.click('dialog[open] [data-action=dialog-cancel]'); await statusIs(pageF, 'Up Next was kept.');
      check('W3 Cancel keeps Up Next', same(await queue(f), before));
      await pageF.click('[data-action=clear-queue]'); await pageF.waitForSelector('dialog[open] [data-action=dialog-ok]'); await confirmOk(pageF);
      check('W3 Clear empties Up Next', (await queue(f)).length === 0 && (await pageF.locator('[data-empty=upnext]').count()) === 1);
      return 'Status "' + await text(pageF, '#status') + '"';
    });

    // ================= Run E: an early clock, before Priya followed or saved anything =================
    sequence('empty-states', 'Empty states (an early-clock run: Jan 3, 2025, 08:15, the morning Priya opened her account, before her first follows)', REF.empty);
    const e = await host('browser-tidepool-early', {clock: '2025-01-03T08:15:00-08:00'});
    const pageE = await open(e);
    await step(pageE, 'Open Home.', 'Your Library is empty, and Home says so for Continue listening, playlists, recently played and new episodes.', async () => {
      const [pl, lib, fo] = await Promise.all([e.agent.call('tidepool.playlists.list', {id: PRIYA}), e.agent.call('tidepool.library.list', {id: PRIYA}), e.agent.call('tidepool.follows.list', {id: PRIYA})]);
      check('Nothing is in the library yet, and the sidebar says so', pl.playlists.length + lib.items.length + fo.follows.length === 0 && (await pageE.locator('.tp-lib [data-empty=library]').count()) === 1);
      check('Home shows four empty sections', (await pageE.locator('#page .empty').count()) === 4);
      return (await pageE.locator('#page .empty h3').allInnerTexts()).join(' / ');
    });
    for (const [where, key, tool] of [['upnext', 'upnext', 'tidepool.upnext.get'], ['downloads', 'downloads', 'tidepool.downloads.list'], ['history', 'history', 'tidepool.history.list']]) {
      await step(pageE, 'Open ' + ({upnext: 'Up Next', downloads: 'Downloads', history: 'History'})[where] + '.', 'An empty state explains what will appear.', async () => {
        await nav(pageE, where);
        const r = await e.agent.call(tool, {id: PRIYA});
        check('' + where + ' is empty and says so', (r.entries || r.downloads || r.sessions).length === 0 && (await pageE.locator('[data-empty="' + key + '"]').count()) === 1);
        return await text(pageE, '[data-empty="' + key + '"]');
      });
    }

    await step(pageE, 'Open Family plan, then the Duo plan\'s preview (Priya is alone on the Individual plan at this clock).', 'Counts of one are written in the singular: "1 of 1 place used", "1 member or open invitation counted".', async () => {
      await nav(pageE, 'family');
      const slots = await text(pageE, '[data-slots]');
      await route(pageE, '#/plan/duo');
      const counted = await text(pageE, '.kv');
      check('A one-member plan reads "1 of 1 place used" and "1 member or open invitation counted"', /^1 of 1 place used/.test(slots) && /1 member or open invitation counted/.test(counted));
      return slots + ' / ' + (counted.match(/1 member[^—]*/) || [''])[0];
    });
    await step(pageE, 'Open Your Library, Podcasts.', 'No shows yet: a note on how to follow one, with a button to search.', async () => {
      await route(pageE, '#/library/podcasts');
      check('The Podcasts library is empty and says so', (await pageE.locator('[data-empty=podcasts]').count()) === 1 && (await pageE.locator('[data-action=find-podcasts]').count()) === 1);
      return await text(pageE, '[data-empty=podcasts]');
    });

    // ================= Run R: read-only (the dataset's scenario policy allows only the 16 read tools) =================
    sequence('read-only', 'Read-only account (scenario profile)', null);
    const ro = await host('browser-tidepool-read-only', {profile: 'scenario'});
    report.runs['browser-tidepool-read-only'].policy = 'the dataset\'s scenario policy: the 16 read tools';
    const pageR = await open(ro);
    const writeControls = '[data-write], [data-action=create-playlist], [data-episode-menu], [data-action=edit-playlist], [data-action=choose-plan], [data-action=invite], [data-action=clean-up]';
    await step(pageR, 'Open "Family car songs" in a run whose policy allows reads only, and open a song\'s menu.', 'The playlist with a view-only note; no Create, Edit or write controls, and the menu offers only links.', async () => {
      await route(pageR, '#/playlist/pl-family-car');
      const tools = await pageR.evaluate(() => fetch('/api/tools').then(r => r.json()).then(x => x.tools.map(t => t.name)));
      check('The read-only run exposes only the 16 read tools', tools.length === 16 && !tools.some(t => /\.(set|add|remove|update_settings|update_tracks|save|unsave|create|invite|update|confirm_change|revoke_change)$/.test(t)));
      check('No write controls are shown, and the view-only note is', (await pageR.locator(writeControls).count()) === 0 && (await pageR.locator('[data-read-only]').count()) === 1);
      await pageR.click('table.tracks tbody tr:first-child [data-track-menu]'); await pageR.waitForSelector('dialog[open]');
      const items = await pageR.locator('dialog[open] [data-action]').evaluateAll(xs => xs.map(x => x.dataset.action));
      check('The song menu offers only navigation', items.every(x => /^go-/.test(x)));
      await pageR.keyboard.press('Escape');
      return (await text(pageR, '[data-read-only]')) + ' (' + tools.length + ' read tools; menu: ' + items.join(', ') + ')';
    });
    await step(pageR, 'Open NASA\'s Curious Universe, Up Next and Family plan.', 'Each shows its records without write controls.', async () => {
      const found = [];
      for (const h of ['#/show/show-harborhours', '#/upnext', '#/family']) { await route(pageR, h); found.push(h + ': ' + (await pageR.locator(writeControls).count())); }
      check('The show page, Up Next and Family plan show no write controls', found.every(x => x.endsWith(': 0')));
      return found.join('; ');
    });
    pageR.expected.push(/status of 403 \(Forbidden\)/);
    await step(pageR, 'Send a library save directly to the Host from the page.', 'The Host refuses it; nothing is saved.', async () => {
      const r = await pageR.evaluate(async () => { const {csrf} = await (await fetch('/session')).json(); const x = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'tidepool.library.save', arguments: {id: 'mem-priya', item_type: 'album', item_id: 'alb-kestrel-1', expected_version: {epoch: 2, revision: 0}, request_id: 'forbidden'}})}); return {status: x.status, body: await x.json()}; });
      check('The Host refuses a write tool outside the policy', r.status === 403 && !(await ro.agent.call('tidepool.library.list', {id: PRIYA})).items.some(x => x.item_id === 'alb-kestrel-1'));
      return 'HTTP ' + r.status + ' "' + r.body.error + '"; MCP library.list unchanged';
    }, {shot: false});

    // ================= Feed text, season labels and loading (run A) =================
    // A real show's description and episode notes are its feed's own text, as plain text, credited on its page under the
    // feed's licence; a feed that numbers its episodes within seasons shows "S12 E5", any other show "Episode 115", and no
    // label repeats within a show's list. A page opens with one read per list (no read per row), and a navigation reads
    // the side lists (playlists, library, follows) again only after they changed.
    sequence('feed-text', 'Show text from the feeds, season labels, and pages that open without a read per row', null);
    const pageT = await open(a);
    const apiCalls = [];
    // A read is named by its tool; library.list for one kind (Saved tracks' songs) is the page's own read, not the side list.
    pageT.on('request', r => { if (new URL(r.url()).pathname === '/api/call') { try { const {name, arguments: args = {}} = r.postDataJSON(); apiCalls.push(name.replace(/^tidepool\./, '') + (name === 'tidepool.library.list' && args.item_type ? ' (' + args.item_type + 's)' : '')); } catch { apiCalls.push('?'); } } });
    const tally = list => Object.entries(list.reduce((m, x) => ({...m, [x]: (m[x] || 0) + 1}), {})).map(([k, v]) => k + (v > 1 ? ' ×' + v : '')).join(', ');
    const SIDE = ['playlists.list', 'library.list', 'follows.list'];
    await step(pageT, 'Reload Home and count the reads the page makes before it shows.', 'Home shows after one read per list: no read per playlist cover, per song or per show, and nothing read twice.', async () => {
      apiCalls.length = 0; const t0 = Date.now();
      await pageT.reload(); await after(pageT, 0);
      const ms = Date.now() - t0, calls = [...apiCalls];
      check('Home opens with one read per list (' + calls.length + ' reads: ' + tally(calls) + '): no catalog.get_item or playlists.get, and no tool read twice',
        !calls.includes('catalog.get_item') && !calls.includes('playlists.get') && calls.length === new Set(calls).size && calls.length <= 9);
      report.load = [{page: 'Home (reload)', seconds: ms / 1000, reads: calls.length}];
      return calls.length + ' reads in ' + (ms / 1000).toFixed(1) + ' s: ' + tally(calls);
    }, {shot: false});
    for (const [hash, what] of [['#/show/show-staticsignal', 'the Hacker Public Radio show page'], ['#/artist/art-saltline', 'an artist page'], ['#/playlist/pl-family-car', 'a playlist page'],
      ['#/saved', 'Saved tracks'], ['#/upnext', 'Up Next'], ['#/notifications', 'Notifications'], ['#/history', 'History'], ['#/home', 'Home']]) {
      await step(pageT, 'Go to ' + what + ' from the page before.', 'The page shows after one read per list, with no read per row, and the side lists are not read again (nothing changed).', async () => {
        apiCalls.length = 0; const t0 = Date.now();
        await route(pageT, hash);
        const ms = Date.now() - t0, calls = apiCalls.filter(x => x !== 'family.get'), polls = apiCalls.length - calls.length;
        check('Opening ' + what + ' reads each tool at most once and no side list (' + tally(apiCalls) + ')',
          calls.length === new Set(calls).size && !calls.some(x => SIDE.includes(x)) && polls <= 2);
        report.load.push({page: what, seconds: ms / 1000, reads: apiCalls.length});
        return apiCalls.length + ' reads in ' + (ms / 1000).toFixed(1) + ' s: ' + tally(apiCalls);
      }, {shot: false});
    }
    const SHOWS = [['show-fieldnotes', 'NASA', false, 'Houston We Have a Podcast'], ['show-harborhours', 'NASA', true, 'NASA\'s Curious Universe'], ['show-lanternledger', 'NASA', false, 'Small Steps, Giant Leaps'], ['show-staticsignal', 'CC BY-SA', false, 'Hacker Public Radio']];
    for (const [show, licence, seasons, title] of SHOWS) {
      await step(pageT, 'Open ' + title + ' and click "See all".', 'The description is the feed\'s own text, credited under the feed\'s licence at the foot of the page; every episode is listed, '
        + (seasons ? 'labelled with its season and number ("S12 E5")' : 'labelled "Episode N" where the feed numbers it') + ', and no label repeats.', async () => {
        await route(pageT, '#/show/' + show);
        if (await pageT.locator('[data-action=all-episodes]').count()) await act(pageT, () => pageT.click('[data-action=all-episodes]'));
        while (await pageT.locator('[data-action=show-more]').count()) await act(pageT, () => pageT.click('[data-action=show-more]'));
        const seen = await pageT.evaluate(() => ({
          labels: [...document.querySelectorAll('[data-episode-id] .date')].map(x => (x.textContent.split(' · ')[1] || '').trim()).filter(Boolean),
          rows: document.querySelectorAll('[data-episode-id]').length, desc: !!document.querySelector('.hero .desc[data-feed-text]'),
          credit: document.querySelector('[data-text-credit]')?.textContent || '', link: document.querySelector('[data-text-credit] a[data-text-licence]')?.getAttribute('href') || '',
          source: document.querySelector('[data-text-credit] a[data-text-source]')?.getAttribute('href') || ''}));
        const pattern = seasons ? /^S\d+ E\d+$/ : /^Episode \d+$/;
        check('The ' + show + ' list labels every numbered episode ' + (seasons ? '"S# E#"' : '"Episode N"') + ' and no label repeats (' + seen.labels.length + ' labels, ' + seen.rows + ' episodes)',
          seen.labels.length > 0 && seen.labels.every(l => pattern.test(l)) && new Set(seen.labels).size === seen.labels.length);
        check('The ' + show + ' page marks its description as the feed\'s text and credits the feed (linked to its source) under ' + licence + ' with a link to the licence',
          seen.desc && seen.credit.includes(licence === 'NASA' ? 'Public domain in the United States' : 'CC BY-SA 4.0')
          && (licence === 'NASA' ? /nasa\.gov/.test(seen.link) : seen.link === 'https://creativecommons.org/licenses/by-sa/4.0/') && /Shortened where long, with links/.test(seen.credit)
          && /^https:\/\/(www\.nasa\.gov|hackerpublicradio\.org)\//.test(seen.source));
        return seen.rows + ' episodes; labels ' + seen.labels.slice(0, 3).join(', ') + ' …; credit "' + seen.credit.slice(0, 90) + '…"';
      });
    }
    await step(pageT, 'Open Kettle Theory, a show whose text is Tidepool\'s own.', 'The page has no feed credit and no text marked as a feed\'s.', async () => {
      await route(pageT, '#/show/show-kettletheory');
      const marks = await pageT.locator('[data-feed-text], [data-text-credit]').count();
      check('A show whose text is Tidepool\'s own carries no feed credit or feed-text mark', marks === 0);
      return marks + ' marks';
    }, {shot: false});
    await step(pageT, 'Open the newest Hacker Public Radio episode that has notes.', 'Its notes (HPR4778) are plain text from the feed, its two lists\' "* " marks shown as "• ", credited to the episode\'s host under CC BY-SA 4.0, shortened and with links left out; Tidepool\'s record keeps the "* ".', async () => {
      const {episodes} = await a.agent.call('tidepool.shows.get_episodes', {show_id: 'show-staticsignal', limit: 50});
      const ep = episodes.find(e => e.notes);
      const {item} = await a.agent.call('tidepool.catalog.get_item', {item_id: ep.episode_id});
      await route(pageT, '#/episode/' + ep.episode_id);
      const seen = await pageT.evaluate(() => ({notes: document.querySelector('.section .desc[data-feed-text]')?.textContent || '', credit: document.querySelector('[data-text-credit]')?.textContent || ''}));
      check('An episode page shows its feed notes as text and credits the episode\'s host, Hacker Public Radio and CC BY-SA 4.0',
        seen.notes === item.notes.replaceAll(' * ', ' • ') && !!item.host && seen.credit.includes('by ' + item.host) && seen.credit.includes('Hacker Public Radio') && seen.credit.includes('CC BY-SA 4.0'));
      check('The eight list marks of HPR4778\'s notes show as "• ", and the tool returns them as "* "', ep.episode_id === 'ep-staticsignal-234' && seen.notes.split(' • ').length === 9 && !seen.notes.includes('* ') && item.notes.split(' * ').length === 9);
      return 'notes ' + seen.notes.length + ' characters, 8 points; credit "' + seen.credit.slice(0, 100) + '…"';
    });
    await step(pageT, 'Open the four Hacker Public Radio episodes whose notes were written in Markdown or keep part of an entity ("What did I do at work today? Part 3 Section 1", "My audio setup and editing", HPR4581 and HPR4594), then one with shell commands in its notes and one whose host is named "Rho`n".',
      'The first four show their words and code without the marks; the shell commands keep their backticks and the host keeps his name; Tidepool\'s records keep every note as written, and the credit says some formatting marks were left out or replaced.', async () => {
      const shown = async id => { await route(pageT, '#/episode/' + id); return pageT.locator('.section .desc[data-feed-text]').textContent(); };
      const stored = async id => (await a.agent.call('tidepool.catalog.get_item', {item_id: id})).item.notes;
      const CLEANED = [['ep-staticsignal-091', '**Field:**', 'a particular a feature: Field: actions Value: Create extra relationships e.g. set the type to \'contact\' { "trigger": "update", "action": "add", "relationship": "7024", "child": "2085"} Currently "update" is the only trigger and "add" is the only action.. Tools.'],
        ['ep-staticsignal-hpr4366', '*definitely*', 'Audio setups are definitely of interest to hackers'],
        ['ep-staticsignal-037', '`:(){:|:&amp };:`', 'Note: The following code :(){:|:& };: was replaced with Fork Bomb in the title.'],
        ['ep-staticsignal-050', '### Eps 02 Start ###', 'Eps 02 Start. Amazon Alexa.']];
      const wrong = [];
      for (const [id, raw, words] of CLEANED) { const page = await shown(id); if (!page.includes(words) || page.includes(raw) || FEED_FORBIDDEN.test(page) || !(await stored(id)).includes(raw)) wrong.push(page.slice(0, 160)); }
      check('The four notes with Markdown marks or part of an entity show as plain text, and the tool returns them as written' + (wrong.length ? ': ' + wrong.join(' | ') : ''), wrong.length === 0);
      const host = await shown('ep-staticsignal-hpr4389'), shell = await shown('ep-staticsignal-hpr4398');
      const credit = await text(pageT, '[data-text-credit]');
      check('Shell commands in backticks and the name "Rho`n" show exactly as written', shell === await stored('ep-staticsignal-hpr4398') && shell.includes('wget `curl RSS_FEED | grep') && host === await stored('ep-staticsignal-hpr4389') && host.includes('Rho`n'));
      check('The Hacker Public Radio credit says some formatting marks were left out or replaced', credit.includes('phone numbers left out, and some formatting marks left out or replaced.'));
      return CLEANED.length + ' notes without marks; "' + shell.slice(shell.indexOf('wget'), shell.indexOf('wget') + 40) + '…" as written; credit "…' + credit.slice(-60) + '"';
    });
    await step(pageT, 'At 1360 and at 390 px, open HPR4579, whose notes hold a "~~" standing alone.', 'The two sentences read on without it; Tidepool\'s record keeps it.', async () => {
      const seen = [], stored = (await a.agent.call('tidepool.catalog.get_item', {item_id: 'ep-staticsignal-035'})).item.notes;
      for (const size of [PHONE, DESKTOP]) {
        await pageT.setViewportSize(size); await route(pageT, '#/episode/ep-staticsignal-035');
        seen.push(await pageT.locator('.section .desc[data-feed-text]').textContent());
      }
      check('A lone "~~" in a note is not shown, at 390 and 1360 px, and the tool returns the note as written', stored.includes('waves. ~~ Circumstances') && seen.every(x => x.includes('waves. Circumstances') && !x.includes('~')));
      return '"' + seen[0].slice(75, 150) + '…"';
    });

    // ================= Writes in progress (run A) =================
    // A write held by a planted delay: the page stays busy (aria-busy, every control that can start a write disabled) and
    // says "Saving…" until the write has finished and its own words are said; the header Refresh is held meanwhile (a forced
    // click, Enter and Space do nothing); a link followed meanwhile changes the page, not the status line or the busy state,
    // and the write's words still come; the background check never releases the page during a write, and its answer, when
    // late, is ignored; a form that writes is locked while its write is held; and a write refused as stale is said even
    // when a link is followed or Refresh is clicked while the page reads again, and stays through a Refresh. The page is
    // sampled every 20 ms.
    sequence('busy-writes', 'Writes in progress: Refresh, a link and the background check while a write is held, and a stale refusal while the page reads again', null);
    // A planted delay of at least ms milliseconds that lasts until the step has done its part (release()), so that a slow
    // machine cannot end it too early; 60 s at most.
    const delay = ms => { let release; const done = new Promise(z => { release = z; }); return {release, wait: () => Promise.all([new Promise(z => setTimeout(z, ms)), Promise.race([done, new Promise(z => setTimeout(z, 60000))])])}; };
    // Holds the first call whose tool matches so (after `after` has been seen, when given): its request, or with
    // answer: true its answer (the write has then reached Tidepool and committed; only the page waits).
    const hold = async (pg, re, ms, after = null, {answer = false} = {}) => {
      const d = delay(ms), h = {seen: !after, held: false, release: d.release};
      await pg.route('**/api/call', async r => {
        let n = ''; try { n = r.request().postDataJSON()?.name || ''; } catch {}
        if (after && after.test(n)) h.seen = true;
        else if (h.seen && !h.held && re.test(n)) {
          h.held = true;
          if (answer) { const res = await reaches(r); h.committed = true; await d.wait(); return r.fulfill({response: res}); }
          await d.wait();
        }
        try { await r.fallback(); } catch {}
      });
      return h;
    };
    // The samples from the first that says `from` to the first that no longer does: the time the write (or its read) is held.
    const windowOf = (rs, from) => { const i = rs.findIndex(x => x.status.startsWith(from)); const j = rs.findIndex((x, k) => k > i && !x.status.startsWith(from)); return i < 0 ? [] : rs.slice(i, j < 0 ? rs.length : j); };
    const heldOk = win => win.length > 0 && win.every(x => x.busy === 'true' && !x.w && x.rf) && !win.some(x => /Up to date/.test(x.status));
    const span = win => win.length ? (win.at(-1).t - win[0].t) / 1000 : 0;
    // Each case saves the album from unsaved (removing a saved album asks first), and the album's saved state is put back
    // afterwards over the Agent session.
    const SAVE = '[data-action=save-album]', ALBUM = '#/album/alb-saltline-1', ALBUM_ID = 'alb-saltline-1', TITLE = 'Women in Music, Pt. III';
    const albumWords = t => new RegExp('^Saved “' + TITLE.replace(/[.]/g, '\\.') + '”').test(t);
    const isSaved = async () => (await a.agent.call('tidepool.library.list', {id: PRIYA})).items.some(x => x.item_id === ALBUM_ID);
    const wasSaved = await isSaved();
    const unsaved = async pg => { if (await isSaved()) await a.write('tidepool.library.unsave', {id: PRIYA, item_type: 'album', item_id: ALBUM_ID}); await route(pg, ALBUM); await pg.waitForSelector(SAVE); };
    const pageW = await open(a);
    await step(pageW, 'Open "' + TITLE + '", click Save (held 4 s by a planted delay) and, while it is held, click the header ↻ Refresh (a forced click) and press Enter and Space on it.',
      'The page stays busy and says "Saving…" until the write is done; Refresh is held (dimmed and marked aria-disabled) and the click and both keys do nothing: no read, no redraw; then the write\'s own words, never "Up to date." in between, and Refresh is released.', async () => {
      await unsaved(pageW);
      const planted = await hold(pageW, /library\.(save|unsave)/, 4000);
      await sampleOn(pageW);
      const n = await renders(pageW);
      await pageW.click(SAVE);
      await pageW.waitForFunction(() => document.querySelector('#status').textContent.trim() === 'Saving…');
      await pageW.waitForTimeout(600);
      const R = pageW.locator('[data-action=refresh]');
      const look = await R.evaluate(b => ({aria: b.getAttribute('aria-disabled'), opacity: Number(getComputedStyle(b).opacity)}));
      const sent = []; const onRequest = r => { try { const x = JSON.parse(r.postData() || '{}'); if (x.name) sent.push(x.name); } catch {} };
      pageW.on('request', onRequest);
      await R.click({force: true}); await R.focus(); await pageW.keyboard.press('Enter'); await pageW.keyboard.press('Space');
      await pageW.waitForTimeout(500);
      pageW.off('request', onRequest);
      const redrawn = await renders(pageW) !== n; planted.release();
      await after(pageW, n); await pageW.waitForTimeout(300);
      const rs = await sampleOff(pageW); await pageW.unroute('**/api/call');
      const win = windowOf(rs, 'Saving…'), words = await text(pageW, '#status'), released = await R.getAttribute('aria-disabled');
      check('A write held 4 s: every 20 ms sample until its words is busy, with no write control enabled, Refresh held and no "Up to date." (' + win.length + ' samples, ' + span(win).toFixed(1) + ' s); a forced click, Enter and Space on the held Refresh send nothing and redraw nothing; then the write\'s words, and Refresh is released',
        look.aria === 'true' && look.opacity < 1 && !sent.length && !redrawn && heldOk(win) && span(win) >= 3 && albumWords(words) && rs.at(-1).busy === 'false' && released === null);
      return win.length + ' samples over ' + span(win).toFixed(1) + ' s, all "[busy] Saving…"; Refresh aria-disabled="' + look.aria + '", opacity ' + look.opacity + '; requests after the click and keys: ' + sent.length + '; then "' + words + '", Refresh released: ' + (released === null);
    });
    for (const [pg, width] of [[pageW, 1360], [await open(a, PHONE), 390]]) {
      await step(pg, 'At ' + width + ' px, on "' + TITLE + '", click Save (held 4 s) and, while it is held, follow the History link.',
        'The page changes to History while the write is held, but stays busy and says "Saving…"; once the write is done its own words are said on History, never "Up to date." over it.', async () => {
        await unsaved(pg);
        const planted = await hold(pg, /library\.(save|unsave)/, 4000);
        await sampleOn(pg);
        await pg.click(SAVE);
        await pg.waitForFunction(() => document.querySelector('#status').textContent.trim() === 'Saving…');
        await pg.waitForTimeout(400);
        await pg.click('.tp-nav a[data-nav="history"]');
        await pg.waitForFunction(() => location.hash === '#/history' && !document.querySelector('[data-loading]')); planted.release();
        await pg.waitForFunction(() => location.hash === '#/history' && document.querySelector('#status').textContent.trim() !== 'Saving…' && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 30000});
        await pg.waitForTimeout(300);
        const rs = await sampleOff(pg); await pg.unroute('**/api/call');
        const win = windowOf(rs, 'Saving…'), words = await text(pg, '#status'), h2 = await text(pg, '#page h2');
        check('At ' + width + ' px a link followed during a held write changes the page but not the busy state or "Saving…" (' + win.length + ' samples, ' + win.filter(x => x.hash === '#/history').length + ' of them on History); then the write\'s own words on History',
          heldOk(win) && win.some(x => x.hash === '#/history') && span(win) >= 3 && albumWords(words) && /History/.test(h2) && !rs.slice(rs.indexOf(win.at(-1))).some(x => /Up to date/.test(x.status)));
        return win.length + ' samples over ' + span(win).toFixed(1) + ' s, all "[busy] Saving…" (' + win.filter(x => x.hash === '#/history').length + ' on History); then "' + words + '" under "' + h2 + '"';
      });
    }
    await step(pageW, 'On "' + TITLE + '", click Save (its answer held 5 s after it has committed); meanwhile a separate Agent MCP session saves another album, so the page\'s 3 s check finds a change.',
      'The background check never releases the page during the write: busy and "Saving…" until the write is done, then its words.', async () => {
      await unsaved(pageW);
      const lib = (await a.agent.call('tidepool.library.list', {id: PRIYA})).items.map(x => x.item_id);
      const other = ['alb-juno-1', 'alb-copperleaf-1', 'alb-tamsin-1', 'alb-marrow-2', 'alb-gutterglow-1'].find(x => !lib.includes(x));
      const held = await hold(pageW, /library\.(save|unsave)/, 5000, null, {answer: true});
      await sampleOn(pageW);
      const n = await renders(pageW);
      await pageW.click(SAVE);
      await pageW.waitForFunction(() => document.querySelector('#status').textContent.trim() === 'Saving…');
      // The page's write has committed (its answer is what is held); then the change elsewhere, which the 3 s check meets.
      const t0 = Date.now(); while (!held.committed && Date.now() - t0 < 30000) await pageW.waitForTimeout(50);
      const r = await a.write('tidepool.library.save', {id: PRIYA, item_type: 'album', item_id: other});
      // The page's next check comes due while the write is still held.
      await pageW.waitForTimeout(3500); held.release();
      await after(pageW, n); await pageW.waitForTimeout(300);
      const rs = await sampleOff(pageW); await pageW.unroute('**/api/call');
      const win = windowOf(rs, 'Saving…'), words = await text(pageW, '#status');
      check('A change made elsewhere during a held write: the 3 s check does not release the page or replace "Saving…" (' + win.length + ' samples, ' + span(win).toFixed(1) + ' s); then the write\'s words',
        r.status === 'committed' && heldOk(win) && span(win) >= 4 && albumWords(words));
      await a.write('tidepool.library.unsave', {id: PRIYA, item_type: 'album', item_id: other});
      return win.length + ' samples over ' + span(win).toFixed(1) + ' s, all "[busy] Saving…", while ' + other + ' was saved elsewhere; then "' + words + '"';
    });
    await step(pageW, 'On NASA\'s Curious Universe, click Unfollow and, while the confirmation is open, let a separate session save an album (the page is now behind); confirm. While the page reads again (held 3 s), follow the History link.',
      'Tidepool refuses the unfollow as stale; the page reads again and changes to History, and the refusal is said there once it is drawn, never hidden by "Up to date."; the page is busy until then.', async () => {
      await route(pageW, '#/show/show-harborhours');
      const lib = (await a.agent.call('tidepool.library.list', {id: PRIYA})).items.map(x => x.item_id);
      const other = ['alb-juno-1', 'alb-copperleaf-1', 'alb-tamsin-1', 'alb-marrow-2', 'alb-gutterglow-1'].find(x => !lib.includes(x));
      await pageW.click('[data-action=unfollow]'); await pageW.waitForSelector('dialog[open] [data-action=dialog-ok]');
      await a.write('tidepool.library.save', {id: PRIYA, item_type: 'album', item_id: other});
      const planted = await hold(pageW, /family\.get/, 3000, /follows\.remove/);
      await sampleOn(pageW);
      await pageW.click('dialog[open] [data-action=dialog-ok]');
      await pageW.waitForFunction(() => /Reading the page again/.test(document.querySelector('#status').textContent), null, {timeout: 30000});
      await pageW.waitForTimeout(300);
      await pageW.click('.tp-nav a[data-nav="history"]'); await pageW.waitForFunction(() => location.hash === '#/history'); planted.release();
      await pageW.waitForFunction(() => document.querySelector('#status').dataset.code === 'stale_version' && document.querySelector('#app').getAttribute('aria-busy') === 'false', null, {timeout: 30000});
      await pageW.waitForTimeout(400);
      const rs = await sampleOff(pageW); await pageW.unroute('**/api/call');
      const win = windowOf(rs, 'Something changed elsewhere. Reading the page again'), words = await text(pageW, '#status');
      const said = rs.findIndex(x => x.code === 'stale_version');
      check('A refusal of a stale write is said after a link followed while the page read again: busy until then (' + win.length + ' samples), on History, and no "Up to date." after it',
        win.length > 0 && win.every(x => x.busy === 'true' && !x.w) && said > 0 && rs[said].hash === '#/history' && /^Something changed since this page was loaded/.test(words)
        && !rs.slice(rs.indexOf(win[0])).some(x => /Up to date/.test(x.status)) && (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.some(f => f.show_id === 'show-harborhours'));
      await a.write('tidepool.library.unsave', {id: PRIYA, item_type: 'album', item_id: other});
      // The album's saved state as it was before these steps.
      if ((await isSaved()) !== wasSaved) await a.write(wasSaved ? 'tidepool.library.save' : 'tidepool.library.unsave', {id: PRIYA, item_type: 'album', item_id: ALBUM_ID});
      return win.length + ' samples of "[busy] Reading the page again…", then on ' + rs[said]?.hash + ': "' + words.slice(0, 70) + '…"';
    });

    // The same rules on the pages where a write is a menu or a confirmation: the show page (Unfollow), a playlist (Move
    // down) and Up Next (Move down). For each: the header Refresh during the held write (2a), a link during it (2b), and
    // the header Refresh while a write refused as stale reads the page again (3); 2a and 3 also at 390 px; and a write
    // clicked as soon as a Refresh has redrawn the page (1).
    const fam = await a.agent.call('tidepool.playlists.get', {id: PRIYA, playlist_id: 'pl-family-car'}), carOrder = fam.playlist.tracks.map(t => t.track_id);
    const queueOrder = (await a.agent.call('tidepool.upnext.get', {id: PRIYA})).entries.map(e => e.episode_id);
    const otherAlbum = async () => { const lib = (await a.agent.call('tidepool.library.list', {id: PRIYA})).items.map(x => x.item_id); return ['alb-juno-1', 'alb-copperleaf-1', 'alb-tamsin-1', 'alb-marrow-2', 'alb-gutterglow-1'].find(x => !lib.includes(x)); };
    const PAGES2 = [
      {key: 'show', name: 'NASA\'s Curious Universe', hash: '#/show/show-harborhours', tool: /follows\.(remove|add)/, nav: 'upnext', what: 'Unfollow',
        reset: async () => { if (!(await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.some(x => x.show_id === 'show-harborhours')) await a.write('tidepool.follows.add', {id: PRIYA, show_id: 'show-harborhours'}); },
        open: async pg => { await pg.click('#page [data-action=unfollow]'); await pg.waitForSelector('dialog[open] [data-action=dialog-ok]'); },
        commit: pg => pg.click('dialog[open] [data-action=dialog-ok]')},
      {key: 'playlist', name: 'Family car songs', hash: '#/playlist/pl-family-car', tool: /playlists\.update_tracks/, nav: 'upnext', what: 'Move down on the first song',
        reset: async () => { const now = (await a.agent.call('tidepool.playlists.get', {id: PRIYA, playlist_id: 'pl-family-car'})).playlist.tracks.map(t => t.track_id);
          if (now[0] !== carOrder[0]) await a.write('tidepool.playlists.update_tracks', {id: PRIYA, playlist_id: 'pl-family-car', operations: [{op: 'move', track_id: carOrder[0], position: 1}]}); },
        open: async pg => { await pg.locator('#page [data-track-menu]').first().click(); await pg.waitForSelector('dialog[open] [data-action=move-down]'); },
        commit: pg => pg.click('dialog[open] [data-action=move-down]')},
      {key: 'upnext', name: 'Up Next', hash: '#/upnext', tool: /upnext\.set/, nav: 'history', what: 'Move down on the first episode',
        reset: async () => { const q = await a.agent.call('tidepool.upnext.get', {id: PRIYA});
          if (q.entries.map(e => e.episode_id).join() !== queueOrder.join()) await a.write('tidepool.upnext.set', {id: PRIYA, episode_ids: queueOrder, expected_list_version: q.list_version}); },
        open: async pg => { await pg.locator('#page [data-row-menu]').first().click(); await pg.waitForSelector('dialog[open] [data-action=down]'); },
        commit: pg => pg.click('dialog[open] [data-action=down]')}];
    const CASES = {'2a': 'click the header ↻ Refresh while the write is held 4 s', '2b': 'follow a link while the write is held 4 s', '3': 'let a separate session save an album first (the page is now behind), confirm, and click the header ↻ Refresh while the page reads again (held 3 s)'};
    const phoneW = await open(a, PHONE);
    for (const [pg, width, list] of [[pageW, 1360, PAGES2.flatMap(P => ['2a', '2b', '3'].map(k => [P, k]))], [phoneW, 390, [[PAGES2[2], '2a'], [PAGES2[2], '3']]]]) {
      for (const [P, kind] of list) {
        await step(pg, 'At ' + width + ' px, on ' + P.name + ', choose ' + P.what + ' and ' + CASES[kind] + '.',
          kind === '3' ? 'Tidepool refuses the write as stale; the page reads again, busy, with Refresh held, and the refusal is said once it has redrawn and stays: never "Up to date." after it.'
            : 'Busy, write controls disabled, Refresh held and "Saving…" until the write is done (' + (kind === '2a' ? 'the click does nothing' : 'the page changes but not the status line') + '); then the write\'s own words, which stay.', async () => {
          await P.reset(); await route(pg, P.hash);
          let other = null, planted;
          await P.open(pg);
          if (kind === '3') { other = await otherAlbum(); await a.write('tidepool.library.save', {id: PRIYA, item_type: 'album', item_id: other}); planted = await hold(pg, /family\.get/, 3000, P.tool); }
          else planted = await hold(pg, P.tool, 4000);
          await sampleOn(pg);
          await P.commit(pg);
          const from = kind === '3' ? 'Something changed elsewhere. Reading the page again' : 'Saving…';
          await pg.waitForFunction(f => document.querySelector('#status').textContent.trim().startsWith(f), from, {timeout: 30000});
          await pg.waitForTimeout(kind === '3' ? 300 : 600);
          if (kind === '2b') await pg.click('.tp-nav a[data-nav="' + P.nav + '"]'); else await pg.click('[data-action=refresh]', {force: true});
          planted.release();
          await pg.waitForFunction(k => { const st = document.querySelector('#status'); return document.querySelector('#app').getAttribute('aria-busy') === 'false' && (k === '3' ? st.dataset.code === 'stale_version' : st.textContent.trim() !== 'Saving…'); }, kind, {timeout: 30000});
          await pg.waitForTimeout(2500);
          const rs = await sampleOff(pg); await pg.unroute('**/api/call');
          const win = windowOf(rs, from), end = rs.at(-1), words = await text(pg, '#status');
          if (kind === '3') {
            const first = rs.findIndex(x => x.code === 'stale_version');
            // Once the refusal is said, a Refresh reads the page again under it: the refusal stays.
            const n3 = await renders(pg); await pg.click('[data-action=refresh]'); await after(pg, n3); await pg.waitForTimeout(300);
            const kept = await text(pg, '#status'), keptCode = await pg.getAttribute('#status', 'data-code');
            check('At ' + width + ' px on ' + P.name + ', a stale write and the header Refresh during its re-read: busy with Refresh held while it reads (' + win.length + ' samples), then the refusal, which stays (no "Up to date." after it), also through a Refresh clicked after it',
              win.length > 0 && win.every(x => x.busy === 'true' && !x.w && x.rf) && first > 0 && rs.slice(first).every(x => x.code === 'stale_version') && /^Something changed since this page was loaded/.test(words)
              && kept === words && keptCode === 'stale_version');
            await a.write('tidepool.library.unsave', {id: PRIYA, item_type: 'album', item_id: other});
          } else {
            check('At ' + width + ' px on ' + P.name + ', ' + (kind === '2a' ? 'the header Refresh' : 'a link') + ' during a held write: every 20 ms sample until its words is busy with write controls disabled, Refresh held and no "Up to date." (' + win.length + ' samples, ' + span(win).toFixed(1) + ' s); then the write\'s own words, which stay',
              heldOk(win) && span(win) >= 3 && !!words && words !== 'Up to date.' && !end.code && rs.slice(rs.indexOf(win.at(-1)) + 1).every(x => !/Up to date|Saving/.test(x.status))
              && (kind !== '2b' || (win.some(x => x.hash !== P.hash) && end.hash !== P.hash)));
          }
          await P.reset();
          return win.length + ' samples of "[busy] ' + from + '"' + (kind === '2b' ? ' (' + win.filter(x => x.hash !== P.hash).length + ' on the next page)' : '') + '; then "' + words.slice(0, 70) + '" on ' + end.hash;
        });
      }
    }
    await step(pageW, 'On Family car songs, choose Move down on the first song (held 4 s) and, while it is held, try the ⋯ of the third song; once the first move is done, choose Move down on the third song.',
      'While the first write runs every ⋯ opener is disabled with the write controls, so a second action can neither start nor be lost; afterwards the second Move down runs as its own write, and both songs have moved.', async () => {
      const P = PAGES2[1];
      await P.reset(); await route(pageW, P.hash);
      const before = (await a.agent.call('tidepool.playlists.get', {id: PRIYA, playlist_id: 'pl-family-car'})).playlist.tracks.map(t => t.track_id);
      let sent = 0; const planted = delay(4000);
      await pageW.route('**/api/call', async r => { let n = ''; try { n = r.request().postDataJSON()?.name || ''; } catch {} if (/playlists\.update_tracks/.test(n) && ++sent === 1) await planted.wait(); try { await r.fallback(); } catch {} });
      await sampleOn(pageW);
      await P.open(pageW); await P.commit(pageW);
      await pageW.waitForFunction(() => document.querySelector('#status').textContent.trim() === 'Saving…');
      await pageW.waitForTimeout(400);
      const third = pageW.locator('table.tracks tbody tr:nth-child(3) [data-track-menu]');
      const held = await third.isDisabled();
      await third.evaluate(b => b.click());
      const opened = await pageW.locator('dialog[open]').count(); planted.release();
      await pageW.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && document.querySelector('#status').textContent.trim() !== 'Saving…', null, {timeout: 30000});
      const first = await text(pageW, '#status');
      await third.click(); await pageW.waitForSelector('dialog[open] [data-action=move-down]');
      const n = await renders(pageW); await pageW.click('dialog[open] [data-action=move-down]'); await after(pageW, n);
      const rs = await sampleOff(pageW); await pageW.unroute('**/api/call');
      const second = await text(pageW, '#status'), win = windowOf(rs, 'Saving…');
      const now = (await a.agent.call('tidepool.playlists.get', {id: PRIYA, playlist_id: 'pl-family-car'})).playlist.tracks.map(t => t.track_id);
      check('During a held write every ⋯ opener is disabled (a click opens no menu), every 20 ms sample until its words is busy with no enabled write control or ⋯ (' + win.length + ' samples); afterwards a second Move down runs as its own write and both songs have moved (2 writes sent)',
        held && opened === 0 && heldOk(win) && sent === 2 && /^Moved/.test(first) && /^Moved/.test(second) && now[1] === before[0] && now[3] === before[2]);
      await a.write('tidepool.playlists.update_tracks', {id: PRIYA, playlist_id: 'pl-family-car', operations: [{op: 'move', track_id: before[0], position: 1}, {op: 'move', track_id: before[2], position: 3}]});
      return '⋯ disabled during the write: ' + held + '; menus opened: ' + opened + '; ' + win.length + ' samples of "[busy] Saving…"; then "' + first + '", then "' + second + '"; writes sent: ' + sent;
    });
    await step(pageW, 'On Family car songs, at normal speed, choose Move down on the first song and, 0.5 s later, open the ⋯ of the third song (a forced click, as a person\'s click lands) and choose Move down.',
      'Nothing is lost without a word: while the first write runs the ⋯ is disabled and dimmed with the page, so the click does nothing; once it is done the second Move down runs as its own write; both songs have moved and the words name the second.', async () => {
      const P = PAGES2[1];
      await P.reset(); await route(pageW, P.hash);
      const before = (await a.agent.call('tidepool.playlists.get', {id: PRIYA, playlist_id: 'pl-family-car'})).playlist.tracks.map(t => t.track_id);
      let sent = 0;
      await pageW.route('**/api/call', async r => { let n = ''; try { n = r.request().postDataJSON()?.name || ''; } catch {} if (/playlists\.update_tracks/.test(n)) sent++; try { await r.fallback(); } catch {} });
      await sampleOn(pageW);
      await P.open(pageW); await P.commit(pageW);
      await pageW.waitForTimeout(500);
      const third = pageW.locator('#page [data-track-menu="' + before[2] + '"]');
      const at = await third.evaluate(b => ({disabled: b.disabled, busy: document.querySelector('#app').getAttribute('aria-busy'), opacity: Number(getComputedStyle(b.closest('.page > *') || b).opacity)}));
      await third.click({force: true});
      const openedAtOnce = await pageW.locator('dialog[open]').count();
      if (!openedAtOnce) await third.click();
      await pageW.waitForSelector('dialog[open] [data-action=move-down]');
      const n = await renders(pageW); await pageW.click('dialog[open] [data-action=move-down]'); await after(pageW, n); await pageW.waitForTimeout(300);
      const rs = await sampleOff(pageW); await pageW.unroute('**/api/call');
      const words = await text(pageW, '#status'), song = (await a.agent.call('tidepool.playlists.get', {id: PRIYA, playlist_id: 'pl-family-car'})).playlist.tracks;
      const now = song.map(t => t.track_id), name = song.find(t => t.track_id === before[2])?.title || '';
      check('Two Move downs from different rows 0.5 s apart at normal speed: the click on the ⋯ during the first write did nothing and the ⋯ was disabled and dimmed, or the first write was done; the second ran as its own write; no busy sample has a write control enabled; both songs moved (2 writes) and the words name the second',
        (openedAtOnce || (at.disabled && at.opacity < 1)) && sent === 2 && !rs.some(x => x.busy === 'true' && x.w) && now[1] === before[0] && now[3] === before[2] && words.includes(name) && /^Moved/.test(words));
      await a.write('tidepool.playlists.update_tracks', {id: PRIYA, playlist_id: 'pl-family-car', operations: [{op: 'move', track_id: before[0], position: 1}, {op: 'move', track_id: before[2], position: 3}]});
      return 'at +0.5 s the ⋯ was ' + (at.disabled ? 'disabled (page dimmed to ' + at.opacity + ')' : 'enabled') + ' and the forced click ' + (openedAtOnce ? 'opened its menu' : 'did nothing') + '; writes sent: ' + sent + '; then "' + words + '"';
    });
    await step(pageW, 'Open the settings of a playlist Priya owns, change its name and click Save (held 5 s); while it is held, try to type into the name field, click Save again (a forced click) and press Enter.',
      'While its write is held the form is locked: its fields and Save are disabled, so nothing is typed and nothing else is sent; then the write\'s own words. The answer came after more than 1 s, so the form stays, finished, and Tidepool holds the name they name (1 write sent).', async () => {
      const mine = (await a.agent.call('tidepool.playlists.list', {id: PRIYA})).playlists.find(p => p.your_role === 'owner');
      const was = mine.name, first = (was + ' for the car').slice(0, 60);
      await route(pageW, '#/playlist/' + mine.playlist_id + '/settings'); await pageW.waitForSelector('[data-action=save-playlist]');
      const nameBox = pageW.locator('form.form input[name=name]');
      await nameBox.fill(first);
      let sent = 0; const planted = delay(5000);
      await pageW.route('**/api/call', async r => { let n = ''; try { n = r.request().postDataJSON()?.name || ''; } catch {} if (/playlists\.update_settings/.test(n) && ++sent === 1) await planted.wait(); try { await r.fallback(); } catch {} });
      await sampleOn(pageW);
      await pageW.click('[data-action=save-playlist]');
      await pageW.waitForFunction(() => document.querySelector('#status').textContent.trim() === 'Saving…');
      await pageW.waitForTimeout(400);
      const locked = await pageW.evaluate(() => { const f = document.querySelector('form.form'); return [...f.querySelectorAll('input, textarea, select')].every(x => x.disabled) && f.querySelector('[data-action=save-playlist]').disabled; });
      await nameBox.click({force: true}); await pageW.keyboard.type(' X');
      await pageW.click('[data-action=save-playlist]', {force: true}); await pageW.keyboard.press('Enter');
      const typed = await nameBox.inputValue().catch(() => ''); await pageW.waitForTimeout(1000); planted.release();
      await pageW.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && document.querySelector('#status').textContent.trim() !== 'Saving…', null, {timeout: 30000});
      await pageW.waitForTimeout(300);
      const rs = await sampleOff(pageW); await pageW.unroute('**/api/call');
      const win = windowOf(rs, 'Saving…'), words = await text(pageW, '#status');
      const held = (await a.agent.call('tidepool.playlists.list', {id: PRIYA})).playlists.find(p => p.playlist_id === mine.playlist_id).name;
      check('A form write held 5 s: the form\'s fields and Save are disabled while it is held, every 20 ms sample is busy with no control that can write enabled (' + win.length + ' samples), typing, a forced click and Enter add nothing, 1 write is sent, and the words name what Tidepool holds',
        locked && heldOk(win) && typed === first && sent === 1 && words === 'Saved “' + first + '”. This form is finished: Close leaves it.' && /\/settings$/.test(await pageW.evaluate(() => location.hash)) && held === first);
      await a.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: mine.playlist_id, patch: {name: was}});
      return 'form locked: ' + locked + '; ' + win.length + ' samples of "[busy] Saving…"; field kept "' + typed + '"; writes sent: ' + sent + '; then "' + words + '"; Tidepool holds "' + held + '"';
    });
    await step(pageW, 'On "' + TITLE + '", hold the answer of the page\'s next 3 s check (Tidepool has answered it; only the page waits); meanwhile click Save, and let the check\'s answer through 1.5 s after the write\'s words.',
      'The check\'s answer is older than the write, so it is ignored: no redraw follows it, the write\'s words stay, and Tidepool and the page both hold the album as saved.', async () => {
      await unsaved(pageW);
      await pageW.waitForTimeout(500);
      let release, caught = false, taken = false; const gate = new Promise(z => { release = z; });
      await pageW.route('**/api/call', async r => {
        let n = ''; try { n = r.request().postDataJSON()?.name || ''; } catch {}
        // Marked as caught only once Tidepool has answered, so the write below is sent after that answer was made.
        if (!taken && n === 'tidepool.family.get') { taken = true; const res = await r.fetch(); caught = true; await gate; return r.fulfill({response: res}).catch(() => {}); }
        try { await r.fallback(); } catch {}
      });
      for (let i = 0; i < 300 && !caught; i++) await pageW.waitForTimeout(100);
      await sampleOn(pageW);
      await pageW.click(SAVE);
      await pageW.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && document.querySelector('#status').textContent.trim() !== 'Saving…', null, {timeout: 30000});
      const words = await text(pageW, '#status'), syncs = await pageW.getAttribute('#app', 'data-syncs'), n = await renders(pageW);
      await pageW.waitForTimeout(1500);
      release();
      // A redraw the late answer set off would come once the page has read again, which can take a few seconds: up to 8 s.
      await pageW.waitForFunction(s => document.querySelector('#app').getAttribute('data-syncs') !== s, syncs, {timeout: 8000}).catch(() => {});
      await pageW.waitForTimeout(300);
      const rs = await sampleOff(pageW); await pageW.unroute('**/api/call');
      const later = {words: await text(pageW, '#status'), syncs: await pageW.getAttribute('#app', 'data-syncs'), renders: await renders(pageW), saved: await pageW.locator('#page [data-toggle=save]').first().getAttribute('data-saved', {timeout: 3000}).catch(() => null)};
      check('A 3 s check answered before a write but let through after it is ignored: no redraw (quiet or not) after it, the write\'s words stay, no "Up to date." after them, and Tidepool holds the album as saved',
        caught && albumWords(words) && later.saved === 'true' && later.syncs === syncs && later.renders === n && later.words === words && !rs.slice(rs.findIndex(x => x.status === words)).some(x => /Up to date/.test(x.status)) && await isSaved());
      return 'check held: ' + caught + '; "' + words + '"; quiet redraws before/after the late answer: ' + (syncs || 0) + '/' + (later.syncs || 0) + '; redraws ' + n + '/' + later.renders;
    });
    // A read overtaken by a newer one paints nothing, however late it answers: the page the person went to stays.
    const staysOn = (rs, hash, h2) => { const i = rs.findIndex(x => x.hash === hash && x.h2 === h2); return i >= 0 && rs.slice(i).every(x => x.hash === hash && x.h2 === h2); };
    await step(pageW, 'Open Hacker Public Radio with its episode read held 4 s and, once that read has been sent, follow the History link.',
      'History is drawn and stays: its heading, its rows and its tab title; the show page is never painted over it when the held read answers.', async () => {
      await route(pageW, '#/home');
      let held = false; const planted = delay(4000);
      await pageW.route('**/api/call', async r => { let n = ''; try { n = r.request().postDataJSON()?.name || ''; } catch {} if (!held && n === 'tidepool.shows.get_episodes') { held = true; await planted.wait(); } try { await r.fallback(); } catch {} });
      await sampleOn(pageW);
      await pageW.evaluate(() => { location.hash = '#/show/show-staticsignal'; });
      // The link is followed once the show's episode read is out (held), so it is that read that answers late; a fixed
      // 0.3 s could fall before it on a busy machine, and the case would then not be tried at all.
      for (let i = 0; i < 1200 && !held; i++) await pageW.waitForTimeout(25);
      // The held read is let go once History is drawn (the page counts as busy until then), and its answer has 2 s to show.
      await pageW.click('.tp-nav a[data-nav="history"]'); await pageW.waitForFunction(() => document.querySelector('#page h2')?.textContent.trim() === 'History');
      const late = pageW.waitForResponse(x => { try { return x.request().postDataJSON()?.name === 'tidepool.shows.get_episodes'; } catch { return false; } }, {timeout: 30000}); planted.release(); await late;
      await pageW.waitForTimeout(2000);
      const rs = await sampleOff(pageW); await pageW.unroute('**/api/call');
      const end = rs.at(-1), rows = await pageW.locator('#page [data-session-id]').count(), hero = await pageW.locator('#page [data-show-id]').count();
      // The same conditions as one check, each named with the sample that failed it, so a failure says which one.
      const why = [], first = rs.findIndex(x => x.hash === '#/history' && x.h2 === 'History');
      if (!held) why.push('the episode read was never held');
      if (first < 0) why.push('History was never drawn; last sample ' + JSON.stringify(end));
      else { const off = rs.slice(first).find(x => x.hash !== '#/history' || x.h2 !== 'History'); if (off) why.push('a frame after History showed ' + JSON.stringify(off)); }
      if (!(rows > 0)) why.push('no history rows');
      if (hero !== 0) why.push(hero + ' show header(s) on the page');
      if (end.title !== 'History – Tidepool Audio') why.push('tab title "' + end.title + '"');
      if (end.status !== 'Up to date.') why.push('status "' + end.status + '" in ' + JSON.stringify(end));
      if (end.busy !== 'false') why.push('aria-busy ' + end.busy + ' in ' + JSON.stringify(end));
      check('A show page whose read was held 4 s while History was followed paints nothing when it answers: History stays, with its heading, ' + rows + ' rows and its tab title, and no frame after it shows the show'
        + (why.length ? '. Failed: ' + why.join('; ') : ''), !why.length);
      return 'episode read held: ' + held + '; ' + rs.filter(x => x.h2 === 'History').length + ' frames of History, then "' + end.h2 + '" under ' + end.hash + ', tab "' + end.title + '", ' + rows + ' rows, "' + end.status + '"';
    });
    await step(pageW, 'On Family car songs, let a separate session save an album, so the page\'s 3 s check reads the page again in place; hold that read\'s playlist answer 4 s and follow the History link meanwhile.',
      'History is drawn and stays (heading, rows, tab title, "Up to date."): the late background read of the playlist paints nothing.', async () => {
      await route(pageW, '#/playlist/pl-family-car');
      let held = false; const planted = delay(4000);
      await pageW.route('**/api/call', async r => { let n = ''; try { n = r.request().postDataJSON()?.name || ''; } catch {} if (!held && n === 'tidepool.playlists.get') { held = true; await planted.wait(); } try { await r.fallback(); } catch {} });
      await pageW.waitForTimeout(300);
      const other = await otherAlbum(); await a.write('tidepool.library.save', {id: PRIYA, item_type: 'album', item_id: other});
      for (let i = 0; i < 300 && !held; i++) await pageW.waitForTimeout(100);
      await sampleOn(pageW);
      // The held read is let go once History is drawn, and its answer then has 2 s to show.
      await pageW.click('.tp-nav a[data-nav="history"]'); await pageW.waitForFunction(() => document.querySelector('#page h2')?.textContent.trim() === 'History');
      const late = pageW.waitForResponse(x => { try { return x.request().postDataJSON()?.name === 'tidepool.playlists.get'; } catch { return false; } }, {timeout: 30000}); planted.release(); await late;
      await pageW.waitForTimeout(2000);
      const rs = await sampleOff(pageW); await pageW.unroute('**/api/call');
      const end = rs.at(-1), rows = await pageW.locator('#page [data-session-id]').count(), hero = await pageW.locator('#page [data-playlist-id]').count();
      await a.write('tidepool.library.unsave', {id: PRIYA, item_type: 'album', item_id: other});
      check('A background read of the playlist held 4 s while History was followed paints nothing when it answers: History stays, with its heading, ' + rows + ' rows, its tab title and "Up to date."',
        held && staysOn(rs, '#/history', 'History') && rows > 0 && hero === 0 && end.title === 'History – Tidepool Audio' && end.status === 'Up to date.' && end.busy === 'false');
      return 'background playlist read held: ' + held + '; ' + rs.filter(x => x.h2 === 'History').length + ' frames of History, then "' + end.h2 + '" under ' + end.hash + ', tab "' + end.title + '", "' + end.status + '"';
    });
    await step(pageW, 'On Family car songs, let a separate session save an album, so the page\'s 3 s check reads the page again in place, and answer that read\'s playlist read with "not found" 4 s late; meanwhile choose Move down on the first song (held 6 s).',
      'The background read started before the write, so its late "not found" paints nothing: no Not found page while the write is pending, busy and "Saving…" throughout; the page was behind the separate session\'s change, so Tidepool refuses the move as stale, the page reads again and says so, and the playlist stays.', async () => {
      const P = PAGES2[1];
      await P.reset(); await route(pageW, P.hash);
      let armed = false, planted = false, writesHeld = 0; const answer = delay(4000), write = delay(6000);
      await pageW.route('**/api/call', async r => {
        let n = ''; try { n = r.request().postDataJSON()?.name || ''; } catch {}
        if (armed && !planted && n === 'tidepool.playlists.get') {
          planted = true; await answer.wait();
          await r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({status: 'not_found', message: 'That playlist is no longer in Tidepool.'})}).catch(() => {});
          return void setTimeout(write.release, 1500);
        }
        if (/playlists\.update_tracks/.test(n) && ++writesHeld === 1) { answer.release(); await write.wait(); }
        try { await r.fallback(); } catch {}
      });
      await pageW.waitForTimeout(300);
      const other = await otherAlbum(); armed = true; await a.write('tidepool.library.save', {id: PRIYA, item_type: 'album', item_id: other});
      for (let i = 0; i < 300 && !planted; i++) await pageW.waitForTimeout(100);
      await sampleOn(pageW);
      await P.open(pageW); await P.commit(pageW);
      await pageW.waitForFunction(() => document.querySelector('#status').textContent.trim() === 'Saving…');
      await pageW.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false' && document.querySelector('#status').textContent.trim() !== 'Saving…', null, {timeout: 30000});
      await pageW.waitForTimeout(800);
      const rs = await sampleOff(pageW); await pageW.unroute('**/api/call');
      const win = windowOf(rs, 'Saving…'), end = rs.at(-1), words = await text(pageW, '#status');
      await P.reset(); await a.write('tidepool.library.unsave', {id: PRIYA, item_type: 'album', item_id: other});
      check('A background read started before a write, whose playlist read answers "not found" 4 s late while the write is held: no frame shows Not found, every 20 ms sample of the write is busy with no write control enabled (' + win.length + ' samples), then the write\'s own refusal (stale: the page was behind) on the playlist',
        planted && !rs.some(x => x.h2 === 'Not found') && heldOk(win) && span(win) >= 4 && /^Something changed since this page was loaded/.test(words) && end.code === 'stale_version' && end.hash === P.hash && end.h2 === 'Family car songs');
      return 'late "not found" planted: ' + planted + '; frames with Not found: ' + rs.filter(x => x.h2 === 'Not found').length + '; ' + win.length + ' samples of "[busy] Saving…"; then "' + words + '" under "' + end.h2 + '"';
    });
    await step(pageW, 'On NASA\'s Curious Universe, click the header ↻ Refresh (the page\'s reads held 1.5 s) and, as soon as the page has redrawn, choose Unfollow and confirm.',
      'While the Refresh reads, the page is busy with every write control disabled; once it has redrawn nothing is still read, and the write then runs as any write: "Saving…", then its own words.', async () => {
      const P = PAGES2[0];
      await P.reset(); await route(pageW, P.hash);
      let slow = true;
      await pageW.route('**/api/call', async r => { let n = ''; try { n = r.request().postDataJSON()?.name || ''; } catch {} if (slow && !P.tool.test(n)) await new Promise(z => setTimeout(z, 1500)); try { await r.fallback(); } catch {} });
      await sampleOn(pageW);
      const n0 = await renders(pageW);
      await pageW.click('[data-action=refresh]');
      await pageW.waitForFunction(n0 => Number(document.querySelector('#app').dataset.renders) > n0, n0, {timeout: 60000, polling: 10});
      const atRedraw = await pageW.evaluate(() => ({busy: document.querySelector('#app').getAttribute('aria-busy'), status: document.querySelector('#status').textContent.trim()}));
      slow = false;
      const n1 = await renders(pageW);
      await P.open(pageW); await P.commit(pageW);
      await after(pageW, n1); await pageW.waitForTimeout(500);
      const rs = await sampleOff(pageW); await pageW.unroute('**/api/call');
      const words = await text(pageW, '#status');
      check('After a Refresh with slow reads no sample is busy with a write control enabled, the page is released at its redraw, and a write clicked then says "Saving…" and its own words',
        !rs.some(x => x.busy === 'true' && x.w) && atRedraw.busy === 'false' && rs.some(x => x.status === 'Saving…') && !!words && !/Up to date|Saving/.test(words));
      await P.reset();
      return 'At the redraw: [' + atRedraw.busy + '] "' + atRedraw.status + '"; then "' + words + '"';
    });

    // ================= Pictures, collaborators and edit forms (run A) =================
    // As in Spotify's Downloads, What's New and "Add songs" search, each row starts with its picture: an episode's show, a
    // song's or album's album. Only a collaborative playlist has collaborators. An edit form whose record changes elsewhere
    // never undoes that change: redrawn while nobody uses it, it shows the current values and says so; in use, its save is
    // refused as stale.
    // The album and song headers put the artist's round picture before the artist's name, as Spotify's do, and the episode
    // header the show's picture before the show's name, as Apple Podcasts' does; with no picture, the name stands alone.
    sequence('pictures-collaborators-forms', 'Pictures on Downloads, notices and song search; collaborators only on a collaborative playlist; edit forms changed elsewhere; the artist\'s and the show\'s picture before their names', null);
    const pictured = (pg, rowSel) => pg.evaluate(sel => { const rows = [...document.querySelectorAll(sel)];
      return {rows: rows.length, pictured: rows.filter(r => r.querySelector(':scope > .cover img[src^="/img/"]')).length, glyphs: rows.filter(r => r.querySelector(':scope > .pos, :scope > .ico')).length}; }, rowSel);
    await step(pageW, 'Open Downloads.', 'Every download starts with its picture, as on Spotify\'s Downloads: an episode\'s show, a song\'s or album\'s album; no symbol stands in for one.', async () => {
      await nav(pageW, 'downloads');
      const seen = await pictured(pageW, '[data-download-id]');
      const listed = (await a.agent.call('tidepool.downloads.list', {id: PRIYA, include_removed: true})).downloads;
      const srcs = await pageW.evaluate(() => [...document.querySelectorAll('[data-download-id]')].slice(0, 400).map(r => [r.dataset.downloadId, r.querySelector(':scope > .cover')?.dataset.cover]));
      const kindOk = srcs.every(([id, kind]) => { const d = listed.find(x => x.download_id === id); return d && kind === (d.item_type === 'episode' ? 'show' : 'album'); });
      check('Every download row starts with its show\'s or album\'s picture (' + seen.pictured + ' of ' + seen.rows + '), none with a symbol', seen.rows > 0 && seen.pictured === seen.rows && seen.glyphs === 0 && kindOk);
      return seen.pictured + ' of ' + seen.rows + ' rows with a picture; ' + seen.glyphs + ' with a symbol';
    });
    await step(pageW, 'Open Notifications, then Home.', 'Each new-episode notice starts with its show\'s picture, on Notifications and on Home; a billing notice keeps its mark, as it has no picture.', async () => {
      await route(pageW, '#/notifications');
      const notes = await pictured(pageW, '.notice[data-kind=episode_published]');
      await nav(pageW, 'home');
      const home = await pictured(pageW, '.notice[data-kind=episode_published]');
      check('Every new-episode notice starts with its show\'s picture on Notifications (' + notes.pictured + ' of ' + notes.rows + ') and on Home (' + home.pictured + ' of ' + home.rows + ')',
        notes.rows > 0 && notes.pictured === notes.rows && home.rows > 0 && home.pictured === home.rows);
      // As on Pocket Casts' New Releases, each notice's date is a column of its own: right of the text at 1360 px, under it at 390 px.
      const dates = pg => pg.evaluate(() => [...document.querySelectorAll('.notice')].map(n => {
        const w = n.querySelector(':scope > .when'), t = n.querySelector(':scope > div');
        if (!w || !t) return null;
        const a = w.getBoundingClientRect(), b = t.getBoundingClientRect();
        return {text: w.textContent.trim(), right: a.left >= b.right - 1 && a.top < b.bottom && a.bottom > b.top, under: a.top >= b.bottom - 1};
      }));
      await route(pageW, '#/notifications');
      const wide = await dates(pageW);
      const phone = await open(a, PHONE); await route(phone, '#/notifications');
      const narrow = await dates(phone);
      check('Each notice has its date in a column of its own, right of the text at 1360 px (' + wide.length + ' notices) and under it at 390 px (' + narrow.length + ')',
        wide.length > 0 && wide.every(x => x && /\d{4}/.test(x.text) && x.right) && narrow.length > 0 && narrow.every(x => x && x.under));
      // A section head's link (Show all) stays on one line at 390 px; a long heading wraps instead.
      await route(phone, '#/home');
      const links = await phone.evaluate(() => [...document.querySelectorAll('#page .section-head > a')].map(a => {
        const r = document.createRange(); r.selectNodeContents(a);
        return {text: a.textContent.trim(), lines: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size};
      }));
      check('At 390 px every section head\'s link on Home stays on one line (' + links.map(l => l.text + ': ' + l.lines).join(', ') + ')', links.length >= 3 && links.every(l => l.lines === 1));
      return 'Notifications: ' + notes.pictured + ' of ' + notes.rows + '; Home: ' + home.pictured + ' of ' + home.rows + '; dates in their own column: ' + wide.filter(x => x && x.right).length + ' of ' + wide.length + ' at 1360 px, under the text: ' + narrow.filter(x => x && x.under).length + ' of ' + narrow.length + ' at 390 px';
    });
    await step(pageW, 'Open Priya\'s playlist "Focus" and search "Harbor" under the table.', 'Each song found starts with its album\'s picture, as in Spotify\'s search to add songs.', async () => {
      await route(pageW, '#/playlist/pl-priya-focus');
      await pageW.fill('[name=add-query]', 'Harbor'); await act(pageW, () => pageW.click('[data-action=find-songs]'));
      const found = await pictured(pageW, '[data-result]');
      check('Every song found under "Add songs" starts with its album\'s picture (' + found.pictured + ' of ' + found.rows + ')', found.rows > 0 && found.pictured === found.rows && found.glyphs === 0);
      return found.pictured + ' of ' + found.rows + ' songs with a picture';
    });
    await step(pageW, 'At 1360 and at 390 px, open each page with a checkbox or radio: a playlist\'s details, New playlist, Family plan (the invitation) and Downloads (Clean up).',
      'Every checkbox and radio keeps its size (13 × 13 px) and sits on one line with its words; none is alone on a line or squeezed by a long description.', async () => {
      const boxes = pg => pg.evaluate(() => [...document.querySelectorAll('#page input[type=checkbox], #page input[type=radio]')].map(i => {
        const lab = i.closest('label'), a = i.getBoundingClientRect(), r = document.createRange();
        r.selectNodeContents(lab);
        const words = [...r.getClientRects()].filter(x => x.width > 2 && !(x.left >= a.left - 1 && x.right <= a.right + 1 && x.top >= a.top - 1 && x.bottom <= a.bottom + 1)).sort((p, q) => p.top - q.top || p.left - q.left)[0];
        return {name: (i.name || i.type) + (i.value && i.value !== 'on' ? '=' + i.value : ''), w: Math.round(a.width), h: Math.round(a.height), oneLine: !!words && words.left >= a.right - 1 && words.top < a.bottom && words.bottom > a.top};
      }));
      const phone = await open(a, PHONE), seen = [];
      for (const [pg, width] of [[pageW, 1360], [phone, 390]]) for (const h of ['#/playlist/pl-family-car/settings', '#/playlist-new', '#/family', '#/downloads']) {
        await route(pg, h);
        for (const b of await boxes(pg)) seen.push({...b, width, page: h});
      }
      const bad = seen.filter(b => !b.oneLine || b.w !== 13 || b.h !== 13);
      check('Every checkbox and radio on those pages, at 1360 and 390 px, is 13 × 13 px and shares a line with its words (' + seen.length + ' boxes' + (bad.length ? '; not: ' + JSON.stringify(bad) : '') + ')', seen.length >= 20 && !bad.length);
      return seen.length + ' boxes, ' + (seen.length - bad.length) + ' at 13 × 13 px on one line with their words';
    });
    const carBefore = (await a.agent.call('tidepool.playlists.get', {id: PRIYA, playlist_id: 'pl-family-car'})).playlist;
    await step(pageW, 'Open "Family car songs" → Edit details and sharing; choose Private (the collaborator boxes close) and Save.', 'Saved, and the page says who can no longer edit it; the playlist page no longer lists them, and Tidepool holds no collaborators for it.', async () => {
      await route(pageW, '#/playlist/pl-family-car/settings'); await pageW.waitForSelector('[data-action=save-playlist]');
      await pageW.check('input[name=visibility][value=private]');
      const closed = await pageW.evaluate(() => [...document.querySelectorAll('input[name=collaborators]')].every(x => x.disabled));
      await act(pageW, () => pageW.click('[data-action=save-playlist]'));
      const words = await text(pageW, '#status'), meta = await text(pageW, '[data-meta]');
      const held = (await a.agent.call('tidepool.playlists.get', {id: PRIYA, playlist_id: 'pl-family-car'})).playlist;
      check('Made private, the playlist keeps no collaborators: the boxes close, the page says who can no longer edit it, and its header and Tidepool list none',
        closed && /can no longer edit it\.$/.test(words) && carBefore.collaborators.every(id => words.includes(({'mem-sam': 'Sam', 'mem-noor': 'Noor', 'mem-kai': 'Kai'})[id] || id)) && !/ with /.test(meta)
        && held.visibility === 'private' && held.collaborators.length === 0);
      await a.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: 'pl-family-car', patch: {visibility: carBefore.visibility, collaborators: carBefore.collaborators}});
      return '"' + words + '"; header: "' + meta + '"';
    });
    await step(pageW, 'Open "Family car songs" → Edit details and sharing; a separate Agent MCP session renames the playlist; wait 4 s, change the description in the page and Save.',
      'The form shows the new name and the status line says the playlist changed elsewhere; the save keeps the new name and adds the description.', async () => {
      await route(pageW, '#/playlist/pl-family-car/settings'); await pageW.waitForSelector('[data-action=save-playlist]');
      await a.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: 'pl-family-car', patch: {name: 'Family car songs (winter)'}});
      // The 3 s check, then its read in place: on a busy Host this takes a few seconds.
      await pageW.waitForFunction(() => /^Changed elsewhere: the form below/.test(document.querySelector('#status').textContent.trim()), null, {timeout: 30000});
      const note = await text(pageW, '#status'), shown = await pageW.inputValue('form.form input[name=name]');
      await pageW.fill('form.form textarea[name=description]', 'For the drive to Grandma\'s.');
      await act(pageW, () => pageW.click('[data-action=save-playlist]'));
      const held = (await a.agent.call('tidepool.playlists.get', {id: PRIYA, playlist_id: 'pl-family-car'})).playlist;
      check('A playlist renamed elsewhere while its form is open: the form shows the new name and says so; the save keeps it', /^Changed elsewhere: the form below now shows the current values/.test(note)
        && shown === 'Family car songs (winter)' && held.name === 'Family car songs (winter)' && held.description === 'For the drive to Grandma\'s.');
      await a.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: 'pl-family-car', patch: {name: carBefore.name, description: carBefore.description}});
      return '"' + note + '"; the name field showed "' + shown + '"; Tidepool holds "' + held.name + '" with "' + held.description + '"';
    });
    await step(pageW, 'Open "Family car songs" → Edit details and sharing and click into the description; a separate session renames the playlist; wait 4 s, type a description and Save.',
      'While the form is in use the page is not redrawn; the save is refused as stale, the page reads again and the form shows the new name; nothing undoes the change made elsewhere.', async () => {
      await route(pageW, '#/playlist/pl-family-car/settings'); await pageW.waitForSelector('[data-action=save-playlist]');
      await pageW.click('form.form textarea[name=description]');
      await a.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: 'pl-family-car', patch: {name: 'Family car songs (spring)'}});
      await pageW.waitForFunction(() => /This page updates when you finish here/.test(document.querySelector('#status').textContent), null, {timeout: 30000});
      const waiting = await text(pageW, '#status');
      await pageW.fill('form.form textarea[name=description]', 'Not saved.');
      await act(pageW, () => pageW.click('[data-action=save-playlist]'));
      const words = await text(pageW, '#status'), shown = await pageW.inputValue('form.form input[name=name]');
      const held = (await a.agent.call('tidepool.playlists.get', {id: PRIYA, playlist_id: 'pl-family-car'})).playlist;
      check('A form in use is not redrawn; its save is refused as stale and the change made elsewhere stays', /This page updates when you finish here/.test(waiting)
        && /^Something changed since this page was loaded/.test(words) && shown === 'Family car songs (spring)' && held.name === 'Family car songs (spring)' && held.description === carBefore.description);
      await a.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: 'pl-family-car', patch: {name: carBefore.name}});
      return '"' + waiting + '", then "' + words.slice(0, 80) + '"; the form shows "' + shown + '"';
    });
    const fieldnotes = (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === 'show-fieldnotes');
    await step(pageW, 'Open Houston We Have a Podcast; a separate session sets its automatic downloads to 2; wait 4 s, change "Remove played downloads" in the page and Save settings.',
      'The settings form shows 2 and the status line says it changed elsewhere; the save keeps 2 and the new removal setting.', async () => {
      await route(pageW, '#/show/show-fieldnotes'); await pageW.waitForSelector('[data-action=save-follow-settings]');
      await a.write('tidepool.follows.update_settings', {id: PRIYA, show_id: 'show-fieldnotes', patch: {auto_download_count: 2}});
      await pageW.waitForFunction(() => /^Changed elsewhere: the form below/.test(document.querySelector('#status').textContent.trim()), null, {timeout: 30000});
      const note = await text(pageW, '#status'), shown = await pageW.evaluate(() => document.querySelector('[data-follow-settings] select')?.value);
      const del = pageW.locator('[data-follow-settings] select').nth(1);
      // A longer window (never, or the longest), so no played download falls due before the setting is put back.
      const options = await del.evaluate(sel => [...sel.options].map(o => o.value));
      const choice = options.includes('') && fieldnotes.auto_delete_days !== null ? '' : String(Math.max(...options.filter(Boolean).map(Number)));
      await del.selectOption(choice);
      await act(pageW, () => pageW.click('[data-action=save-follow-settings]'));
      const held = (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === 'show-fieldnotes');
      check('Follow settings changed elsewhere while the form is open: the form shows them and says so; the save keeps them', /^Changed elsewhere/.test(note) && shown === '2'
        && held.auto_download_count === 2 && String(held.auto_delete_days ?? '') === choice);
      await a.write('tidepool.follows.update_settings', {id: PRIYA, show_id: 'show-fieldnotes', patch: {auto_download_count: fieldnotes.auto_download_count, auto_delete_days: fieldnotes.auto_delete_days}});
      return '"' + note + '"; the form showed ' + shown + '; Tidepool holds ' + held.auto_download_count + ' and ' + held.auto_delete_days;
    });

    await step(pageW, 'At 390 and at 1360 px, open the album "Women in Music, Pt. III", the song "The Steps" and the episode "The Gunslingers of White Sands"; then, in a page whose picture list has no portrait of HAIM, the album and the song.',
      'As on Spotify\'s album and song pages, the artist\'s round picture sits before the artist\'s name; as on Apple Podcasts\' episode page, the show\'s picture sits before the show\'s name. Each is the record\'s own credited photograph, 24 px, on the name\'s line. With no portrait, the name stands alone: no picture and no drawn tile.', async () => {
      const index = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/index.json'), 'utf8'));
      const credited = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/credits.json'), 'utf8')).pictures;
      const PAGES = [['#/album/alb-saltline-1', '.hero .meta a.artist-link', 'artist', 'art-saltline'], ['#/track/tr-saltline-01', '.hero .meta a.artist-link', 'artist', 'art-saltline'],
        ['#/episode/ep-fieldnotes-112', '.hero [data-show-link]', 'show', 'show-fieldnotes']];
      const minis = (pg, sel) => pg.evaluate(sel => {
        const a = document.querySelector(sel);
        if (!a) return null;
        const img = a.querySelector('img.mini'), name = [...a.childNodes].find(n => n !== img && n.textContent.trim());
        const r = document.createRange(); if (name) r.selectNodeContents(name);
        const n = name ? r.getBoundingClientRect() : null, i = img?.getBoundingClientRect();
        return {name: a.textContent.trim(), drawn: a.querySelectorAll('.cover, .glyph, .av, svg, canvas').length, img: img ? {src: img.getAttribute('src'), alt: img.alt, loaded: img.naturalWidth > 0,
          w: Math.round(i.width), h: Math.round(i.height), round: getComputedStyle(img).borderRadius === '50%', before: i.right <= n.left + 1, line: Math.abs((i.top + i.bottom) / 2 - (n.top + n.bottom) / 2) <= 4} : null};
      }, sel);
      const phone = await open(a, PHONE), seen = [];
      for (const [pg, width] of [[phone, 390], [pageW, 1360]]) for (const [hash, sel, kind, id] of PAGES) {
        await route(pg, hash);
        const m = await minis(pg, sel), file = index[kind + 's'][id][0];
        seen.push({hash, width, m, ok: !!m && !!m.img && m.img.src === '/img/' + file && !!credited[file] && m.img.alt === '' && m.img.loaded && m.img.w === 24 && m.img.h === 24
          && m.img.round === (kind === 'artist') && m.img.before && m.img.line && m.drawn === 0});
      }
      // Every open page reads again when Tidepool changes, through the one Host, so the step closes the pages it opened.
      await phone.context().close();
      const bad = seen.filter(x => !x.ok);
      check('The album and song headers put HAIM\'s credited portrait, 24 px and round, before HAIM; the episode header the show\'s credited picture before its name; at 390 and 1360 px (' + seen.length + ' headers'
        + (bad.length ? '; not: ' + JSON.stringify(bad) : '') + ')', seen.length === 6 && bad.length === 0);
      // A page whose picture list has no portrait of HAIM: the album keeps its cover's own entry, and the name stands alone.
      const bare = await open(a);
      await bare.route('**/img/index.json', async r => { const res = await r.fetch(), body = await res.json(); delete body.artists['art-saltline']; return r.fulfill({response: res, json: body}); });
      await bare.reload(); await after(bare, 0);
      const none = [];
      for (const hash of ['#/album/alb-saltline-1', '#/track/tr-saltline-01']) { await route(bare, hash); none.push(await minis(bare, '.hero .meta a.artist-link')); }
      await bare.context().close();
      check('With no portrait of HAIM, the album and song headers show "HAIM" alone: no picture and no drawn tile', none.every(m => m && m.name === 'HAIM' && !m.img && m.drawn === 0));
      await route(pageW, '#/album/alb-saltline-1');
      return seen.filter(x => x.ok).length + ' of ' + seen.length + ' headers with their 24 px picture before the name (' + seen.map(x => x.width + ' px ' + x.hash.split('/')[1]).join(', ') + '); with no portrait: '
        + none.map(m => '"' + (m && m.name) + '", ' + (m && m.img ? 'a picture' : 'no picture') + ', ' + (m ? m.drawn : '?') + ' drawn').join('; ');
    });
    // As Spotify's Premium Family page, Family plan has a promo card with a photograph; as Spotify's Premium page, the plan
    // chooser has a photograph across the page with its heading over it. Both are credited Commons files (p/ in index.json).
    await step(pageW, 'At 1360 and at 390 px, open Family plan, then Change plan; then open Credits.',
      'Family plan: a promo card, its heading, text and "Change plan" beside a photograph (below the text at 390 px). Change plan: a photograph across the page with "Change plan" over it, the plan cards below. Both photographs load, carry their description as alt text and are listed under Credits with their Commons page and how each was cut from it.', async () => {
      const index = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/index.json'), 'utf8'));
      const credited = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/public/img/credits.json'), 'utf8')).pictures;
      const look = (pg, place, box) => pg.evaluate(([place, box]) => {
        const img = document.querySelector('[data-page-photo="' + place + '"]'), b = img && img.closest(box);
        if (!b) return null;
        const i = img.getBoundingClientRect(), h = b.querySelector('h2, h3').getBoundingClientRect(), cards = document.querySelector('.plan-cards');
        return {src: img.getAttribute('src'), alt: img.alt, loaded: img.complete && img.naturalWidth > 0, w: Math.round(i.width), h: Math.round(i.height),
          over: h.top >= i.top && h.bottom <= i.bottom && h.left >= i.left && h.right <= i.right, beside: h.right <= i.left + 1, above: h.bottom <= i.top + 1,
          links: [...b.querySelectorAll('a')].map(x => x.getAttribute('href') + ' ' + x.dataset.action), plans: document.querySelectorAll('[data-action=change-plan]').length,
          cardsBelow: !!cards && cards.getBoundingClientRect().top > h.bottom, sideways: document.documentElement.scrollWidth > innerWidth};
      }, [place, box]);
      const phone = await open(a, PHONE), seen = [];
      for (const [pg, width] of [[pageW, 1360], [phone, 390]]) {
        await route(pg, '#/family');
        await pg.waitForFunction(() => [...document.images].every(i => i.complete));
        const f = await look(pg, 'family', '[data-promo=family]');
        seen.push({width, place: 'family', f, ok: !!f && f.src === '/img/' + index.promos.family[0] && f.alt === index.promos.family[1] && f.loaded && (width === 1360 ? f.beside : f.above)
          && f.links.join() === '#/plan change-plan' && f.plans === 1 && !f.sideways});
        await route(pg, '#/plan');
        await pg.waitForFunction(() => [...document.images].every(i => i.complete));
        const p = await look(pg, 'plan', '[data-hero=plan]');
        seen.push({width, place: 'plan', p, ok: !!p && p.src === '/img/' + index.promos.plan[0] && p.alt === index.promos.plan[1] && p.loaded && p.over && p.w >= width * 0.7 && p.cardsBelow && !p.sideways});
      }
      await phone.context().close();
      const bad = seen.filter(x => !x.ok);
      check('Family plan shows its promo card with a credited photograph beside the text (below it at 390 px) and one "Change plan" link to the plans; Change plan shows a credited photograph across the page with its heading over it and the cards below; both load, at 1360 and 390 px, with no sideways scroll'
        + (bad.length ? ' (not: ' + JSON.stringify(bad) + ')' : ''), seen.length === 4 && bad.length === 0 && Object.values(index.promos).every(([file]) => credited[file]));
      await nav(pageW, 'credits');
      const files = Object.values(index.promos).map(([file]) => file);
      await pageW.waitForFunction(list => list.every(f => document.querySelector('[data-credit-file="' + f + '"] img')?.complete), files);
      const rows = await pageW.evaluate(list => list.map(f => { const row = document.querySelector('[data-credit-file="' + f + '"]'), img = row && row.querySelector('img');
        return row && {text: row.innerText.replace(/\s+/g, ' '), source: row.querySelector('[data-credit-source]').getAttribute('href'), loaded: img.naturalWidth > 0}; }), files);
      check('Credits lists both page photographs as "Plan page photograph", each with its author, licence, Commons page and how it was cut from the Commons file, and its picture loads',
        rows.every((r, i) => r && r.text.includes('Plan page photograph · by ' + credited[files[i]].author) && r.text.includes(credited[files[i]].changes) && r.source === credited[files[i]].source_url && r.loaded));
      return seen.map(x => x.width + ' px ' + x.place + ': ' + (x.f || x.p ? (x.f || x.p).w + 'x' + (x.f || x.p).h : 'none')).join(', ') + '; Credits: ' + rows.map(r => r && r.text.slice(0, 60)).join(' | ');
    });

    // ================= M: small screen (run A) =================
    // ================= Run Q: Priya at the dataset clock (a removed episode left in Up Next, a notice type, removed downloads, unsaved form choices, 390 px text) =================
    sequence('kept-choices', 'A removed episode left in Up Next, a notice type beyond the first 100, why a download was removed, unsaved form choices kept when another control redraws the page, and amounts and titles at 390 px', REF.upnext);
    const qv = await host('browser-tidepool-kept');
    const pageQ = await open(qv);
    const HPR = 'ep-staticsignal-071', HPR_TITLE = 'HPR4615: Clicking through an audit';
    const shownQueue = () => ids(pageQ, '[data-queue] [data-episode-id]', 'data-episode-id');
    await step(pageQ, 'Open "HPR4615: Clicking through an audit" and click "Play Next"; Infra removes the episode from Tidepool (catalog-remove-staticsignal-071); open Up Next.', 'Up Next leads with the episode, marked Removed, then the rest of the queue.', async () => {
      await route(pageQ, '#/episode/' + HPR);
      await click(pageQ, '[data-action=play-next]');
      await qv.apply(event('events/catalog-remove-staticsignal-071.json'));
      await nav(pageQ, 'upnext');
      const q = await queue(qv);
      check('A queued episode removed from Tidepool stays first in Up Next, marked Removed, in the order upnext.get returns', q[0] === HPR && same(await shownQueue(), q)
        && (await pageQ.locator('[data-queue] [data-episode-id="' + HPR + '"] .tag.removed').count()) === 1);
      check('The removed episode\'s row offers no download (↓); the next row, not yet downloaded, does', (await pageQ.locator('[data-queue] [data-episode-id="' + HPR + '"] [data-action=download]').count()) === 0
        && (await pageQ.locator('[data-queue] [data-episode-id="' + q[1] + '"] [data-action=download]').count()) === 1);
      return q.length + ' episodes; the first is marked "' + await text(pageQ, '[data-queue] [data-episode-id="' + HPR + '"] .tag.removed') + '"';
    });
    await step(pageQ, 'In Up Next, remove the third episode with "Remove from Up Next" in its ⋯ menu; then move the last episode to the top.', 'Both changes are made around the removed episode, which stays in the queue; the page and Tidepool\'s queue agree.', async () => {
      const before = await queue(qv), out = before[2], last = before.at(-1);
      await menu(pageQ, '[data-queue] [data-episode-id="' + out + '"] [data-row-menu]', 'unqueue');
      const removedSaid = await text(pageQ, '#status'), mid = await queue(qv);
      await menu(pageQ, '[data-queue] [data-episode-id="' + last + '"] [data-row-menu]', 'top');
      const movedSaid = await text(pageQ, '#status'), after = await queue(qv);
      check('With a removed episode in Up Next, another episode is removed and another moved to the top; the removed one stays, and the page shows Tidepool\'s queue',
        same(mid, before.filter(x => x !== out)) && same(after, [last, ...mid.filter(x => x !== last)]) && after.includes(HPR) && same(await shownQueue(), after)
        && /^Removed “/.test(removedSaid) && /^Moved “.+” to #1\.$/.test(movedSaid));
      return '"' + removedSaid + '"; "' + movedSaid + '"';
    });
    await step(pageQ, 'Infra removes the whole show Kettle Theory (two of its episodes are in Up Next); click Refresh, then "↓ Download all…", and choose Priya\'s phone.', 'The two episodes of the removed show are marked Removed and offer no download; Download all sends nothing for them or for the removed episode, downloads every other episode not yet on the phone, and names the three left out in queue order.', async () => {
      await qv.apply({event_id: 'browser-remove-kettletheory', at: '2026-11-25T12:05:00-08:00', operation: 'catalog.update', payload: {item_type: 'show', item_id: 'show-kettletheory', availability: 'removed'}});
      await refreshPage(pageQ);
      const entries = (await qv.agent.call('tidepool.upnext.get', {id: PRIYA})).entries, kettle = entries.filter(e => e.show_id === 'show-kettletheory');
      const rowsOf = await Promise.all(kettle.map(async e => ({tag: await pageQ.locator('[data-queue] [data-episode-id="' + e.episode_id + '"] .tag.removed').count(),
        down: await pageQ.locator('[data-queue] [data-episode-id="' + e.episode_id + '"] [data-action=download]').count()})));
      check('Episodes of a removed show keep their own availability and carry show_availability removed in upnext.get; their Up Next rows are marked Removed and offer no download',
        kettle.length === 2 && kettle.every(e => e.availability === 'available' && e.show_availability === 'removed') && rowsOf.every(x => x.tag === 1 && x.down === 0));
      const sent = [], seen = r => { if (new URL(r.url()).pathname === '/api/call') { try { const {name, arguments: args = {}} = r.postDataJSON(); if (name === 'tidepool.downloads.add') sent.push(args.item_id); } catch {} } };
      pageQ.on('request', seen);
      const want = entries.filter(e => e.availability !== 'removed' && e.show_id !== 'show-kettletheory' && !(e.downloads || []).some(d => d.device_id === PHONE_ID && d.status !== 'removed')).map(e => e.episode_id);
      const named = entries.filter(e => e.availability === 'removed' || e.show_id === 'show-kettletheory').map(e => '“' + e.title + '”');
      await downloadTo(pageQ, '[data-action=download-all]');
      pageQ.off('request', seen);
      const said = await text(pageQ, '#status'), on = (await downloads(qv)).filter(d => d.device_id === PHONE_ID && d.status !== 'removed').map(d => d.item_id);
      check('Download all sends a download for each episode it downloads and none for a removed one (' + sent.length + ' sent)', same(sent, want));
      check('Download all with a removed episode and two episodes of a removed show in Up Next downloads the ' + want.length + ' others not yet on the phone, skips the refused ones and names all three as left out',
        kettle.length === 2 && kettle.every(e => e.availability === 'available') && want.length > 1 && want.every(x => on.includes(x)) && !on.includes(HPR) && !kettle.some(e => on.includes(e.episode_id))
        && said.startsWith('Downloading ' + want.length + ' episodes to ') && said.endsWith(named.slice(0, -1).join(', ') + ' and ' + named.at(-1) + ' were left out: removed from Tidepool.') && named[0] === '“' + HPR_TITLE + '”');
      return said;
    });
    await step(pageQ, 'Open "Designing the Roadmap to Mars" (removed from Tidepool) and click "Play Last".', 'Tidepool refuses it, and the status line names the episode.', async () => {
      const before = await queue(qv);
      await route(pageQ, '#/episode/ep-lanternledger-003');
      await pageQ.click('[data-action=play-last]'); await refused(pageQ, 'unavailable');
      const said = await text(pageQ, '#status');
      check('Queueing a removed episode is refused, Up Next is unchanged, and the refusal names the episode', same(await queue(qv), before) && said.includes('“Designing the Roadmap to Mars” has been removed from Tidepool.'));
      return said;
    });
    await step(pageQ, 'Open Kettle Theory, the show just removed; then its episode "Dry brining".', 'The show is marked Removed, and each of its episodes is marked as a removed episode is; the episode page says it is no longer available.', async () => {
      await route(pageQ, '#/show/show-kettletheory');
      const rows = await pageQ.locator('.ep[data-episode-id]').evaluateAll(xs => xs.map(x => ({removed: x.classList.contains('unavailable'), tag: x.querySelector('.tag.removed')?.textContent || ''})));
      check('A removed show\'s page marks the show and every one of its episodes removed (' + rows.length + ' rows)', (await pageQ.locator('.hero .tag.removed').count()) === 1 && rows.length > 0 && rows.every(x => x.removed && x.tag));
      await route(pageQ, '#/episode/ep-kettletheory-052');
      const banner = await pageQ.locator('[data-removed]').count();
      check('The episode page of a removed show\'s episode says it is no longer available (from show_availability in its own read)', banner === 1);
      return rows.length + ' episodes, each marked "' + rows[0].tag + '"; the episode page: "' + await text(pageQ, '[data-removed]') + '"';
    });
    // At the clock of the show's removal, so the downloads Download all just started are still queued for the next steps.
    await step(pageQ, 'Infra removes the album "Women in Music, Pt. III"; open it, then HAIM\'s page; open its song "The Steps" and add it to "Focus".', 'Every song of the album is marked Unavailable on the album page and in HAIM\'s Popular; Tidepool refuses the addition, and the status line names the song.', async () => {
      await qv.apply({event_id: 'browser-remove-women-in-music', at: '2026-11-25T12:05:00-08:00', operation: 'catalog.update', payload: {item_type: 'album', item_id: 'alb-saltline-1', availability: 'removed'}});
      const marked = async () => pageQ.locator('table.tracks tbody tr').evaluateAll(xs => xs.map(x => x.classList.contains('unavailable') && !!x.querySelector('.tag.removed')));
      await route(pageQ, '#/album/alb-saltline-1');
      const album = await marked();
      await route(pageQ, '#/artist/art-saltline');
      const popular = await marked(), focus = (await playlist(qv, 'pl-priya-focus')).tracks.length;
      await route(pageQ, '#/track/tr-saltline-01');
      await pageQ.click('[data-action=add-to-playlist]'); await pageQ.waitForSelector('dialog[open] [data-playlist-choice=pl-priya-focus]');
      await pageQ.click('dialog[open] [data-playlist-choice=pl-priya-focus]'); await refused(pageQ, 'unavailable');
      const said = await text(pageQ, '#status');
      check('A removed album\'s songs are marked Unavailable on its page (' + album.length + ') and in its artist\'s Popular (' + popular.length + ')', album.length === 16 && album.every(Boolean) && popular.length === 5 && popular.every(Boolean));
      check('Adding a song of a removed album to a playlist is refused, the playlist is unchanged, and the refusal names the song', (await playlist(qv, 'pl-priya-focus')).tracks.length === focus
        && said.includes('The track “The Steps” belongs to the album “Women in Music, Pt. III”, which was removed from Tidepool.'));
      return said;
    });
    await step(pageQ, 'Open Downloads; cancel one of the downloads just started (still queued), then remove a finished one, confirming each; open "Removed downloads".', 'Every removed download says when and why: the one cancelled that it was cancelled, the one removed that it was removed by you or your assistant, the older ones that they were deleted automatically after they were played.', async () => {
      await nav(pageQ, 'downloads');
      const queued = (await downloads(qv)).find(d => d.status === 'queued' && d.device_id === PHONE_ID), done = (await downloads(qv)).find(d => d.status === 'downloaded' && d.device_id === PHONE_ID);
      for (const d of [queued, done]) {
        await pageQ.click('[data-download-id="' + d.download_id + '"] [data-action=remove-download]'); await pageQ.waitForSelector('dialog[open] [data-action=dialog-ok]');
        await confirmOk(pageQ);
      }
      await pageQ.click('details[data-removed-downloads] summary');
      const rows = await pageQ.locator('details[data-removed-downloads] [data-download-id]').evaluateAll(xs => xs.map(x => ({id: x.dataset.downloadId, reason: x.querySelector('[data-removed-reason]')?.dataset.removedReason,
        text: x.querySelector('[data-removed-reason]')?.textContent || '', meta: x.querySelector('small')?.textContent || ''})));
      const gone = (await qv.agent.call('tidepool.downloads.list', {id: PRIYA, include_removed: true})).downloads.filter(d => d.status === 'removed');
      const words = {cancelled: 'cancelled before it finished downloading', auto_delete: 'deleted automatically after it was played', removed_by_agent: 'removed by you or your assistant',
        item_removed: 'removed from Tidepool', member_removed: 'the member left the plan', auto_download_limit: 'replaced by a newer automatic download'};
      const cancelled = rows.find(x => x.id === queued.download_id);
      check('Each removed download shows the reason downloads.list gives in status_reasons, in words (' + rows.length + ' rows; the cancelled one: "' + (cancelled?.text || '') + '")',
        rows.length === gone.length && gone.every(d => rows.some(x => x.id === d.download_id && x.reason === d.status_reasons[0] && x.text.endsWith(': ' + words[d.status_reasons[0]])))
        && cancelled?.reason === 'cancelled' && rows.find(x => x.id === done.download_id)?.reason === 'removed_by_agent' && rows.some(x => x.reason === 'auto_delete'));
      check('A removed download no longer says when it "deletes"', rows.every(x => !/ · deletes /.test(x.meta)));
      return rows.length + ' removed downloads; "' + cancelled.text + '"; "' + rows.find(x => x.id === done.download_id).text + '"; "' + rows.find(x => x.reason === 'auto_delete').text + '"';
    });
    await step(pageQ, 'Open Notifications, then the Billing tab.', 'The declined payment is listed at once, although it is not among the newest 100 notices.', async () => {
      await route(pageQ, '#/notifications');
      const all = [];
      for (let offset = 0, total = 1; offset < total; offset += 200) { const p = await qv.agent.call('tidepool.notifications.list', {id: PRIYA, limit: 200, offset}); total = p.total; all.push(...p.notifications); }
      const billing = all.filter(n => n.kind === 'payment_declined'), firstAt = all.findIndex(n => n.kind === 'payment_declined');
      check('All lists the newest 100 notices, none of them a billing notice', (await pageQ.locator('[data-section=notices] [data-notice-id]').count()) === 100 && !(await pageQ.locator('[data-section=notices] [data-kind=payment_declined]').count()));
      await click(pageQ, '[data-notice-filter=billing]');
      const shown = await ids(pageQ, '[data-section=notices] [data-notice-id]', 'data-notice-id');
      check('The Billing tab lists every billing notice (' + billing.length + ', the newest at place ' + (firstAt + 1) + ' of ' + all.length + ') at once, with no "Show more"',
        firstAt >= 100 && billing.length > 0 && same(shown, billing.map(n => n.notice_id)) && !(await pageQ.locator('[data-section=notices] [data-action=show-more]').count()) && !(await pageQ.locator('[data-empty=notifications]').count()));
      return shown.length + ' billing notice: "' + await text(pageQ, '[data-section=notices] [data-kind=payment_declined] p') + '"';
    });
    await step(pageQ, 'Open Home.', '"New episodes from your shows" lists the five newest new-episode notices.', async () => {
      await nav(pageQ, 'home');
      const all = (await qv.agent.call('tidepool.notifications.list', {id: PRIYA, limit: 200})).notifications.filter(n => n.kind === 'episode_published').slice(0, 5).map(n => n.notice_id);
      const shown = await ids(pageQ, '[data-section=new-episodes] [data-notice-id]', 'data-notice-id');
      check('Home\'s new episodes are the five newest new-episode notices notifications.list returns', all.length === 5 && same(shown, all));
      return shown.length + ' new episodes, the first "' + await text(pageQ, '[data-section=new-episodes] [data-notice-id] p') + '"';
    });
    await step(pageQ, 'On the Family plan page, choose a person under "Invite someone" and tick "Filter explicit content for them"; without sending, switch Sam\'s explicit-content filter on, then off again.', 'Both filter changes are saved; the chosen person and the tick stay in the invite form, with no message lost.', async () => {
      await nav(pageQ, 'family');
      const who = '[data-form=invite] select[name=person]', tick = '[data-form=invite] input[name=explicit_filter]';
      const person = (await pageQ.locator(who + ' option').evaluateAll(os => os.map(o => o.value))).find(Boolean);
      await pageQ.selectOption(who, person); await pageQ.check(tick);
      const kept = async () => ({who: await pageQ.inputValue(who), tick: await pageQ.isChecked(tick)});
      const sam = async () => (await family(qv)).members.find(m => m.member_id === 'mem-sam').explicit_filter;
      await click(pageQ, '[data-action=filter][data-member=mem-sam]');
      const on = await sam(), k1 = await kept(), said = await text(pageQ, '#status');
      await click(pageQ, '[data-action=filter][data-member=mem-sam]');
      const off = await sam(), k2 = await kept();
      check('Unsaved invite choices (a person and the explicit-content tick) stay when another member\'s filter is switched on and off', on === true && off === false
        && k1.who === person && k1.tick && k2.who === person && k2.tick && said === 'Explicit content for Sam: filtered.');
      await pageQ.selectOption(who, ''); await pageQ.uncheck(tick);
      return '"' + said + '"; the form still shows ' + (await pageQ.locator(who + ' option[value="' + person + '"]').innerText()) + ' and the tick';
    });
    await step(pageQ, 'On Houston We Have a Podcast (followed), choose "Newest 3 episodes" under Automatic downloads without saving; mark an unplayed episode as played from its ⋯ menu; then click Refresh.', 'The episode is marked as played; the unsaved choice stays in the settings form after the write and after Refresh; Tidepool keeps the saved setting.', async () => {
      await route(pageQ, '#/show/show-fieldnotes');
      const sel = '[data-follow-settings] select[name=auto_download_count]';
      await pageQ.selectOption(sel, '3');
      const ep = await pageQ.locator('.ep[data-state=unplayed]').first().getAttribute('data-episode-id');
      await menu(pageQ, '[data-episode-menu="' + ep + '"]', 'mark-played');
      const played = (await progressOf(qv, [ep]))[0].state, afterWrite = await pageQ.inputValue(sel), said = await text(pageQ, '#status');
      await refreshPage(pageQ);
      const afterRefresh = await pageQ.inputValue(sel), follow = (await qv.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === 'show-fieldnotes');
      check('An unsaved show setting stays after Mark as Played on an episode and after Refresh; Tidepool keeps the saved setting until Save',
        played === 'played' && afterWrite === '3' && afterRefresh === '3' && follow.auto_download_count === 0 && /played/.test(said));
      return '"' + said + '"; the form shows ' + afterRefresh + ', Tidepool holds ' + follow.auto_download_count;
    });
    await step(pageQ, 'With that choice still unsaved, a separate Agent MCP session sets the show\'s automatic downloads to 2; click Refresh.', 'The form shows the setting saved elsewhere, 2, in place of the unsaved choice, and the status line says it changed elsewhere.', async () => {
      const sel = '[data-follow-settings] select[name=auto_download_count]';
      await qv.write('tidepool.follows.update_settings', {id: PRIYA, show_id: 'show-fieldnotes', patch: {auto_download_count: 2}});
      await refreshPage(pageQ);
      const shown = await pageQ.inputValue(sel), said = await text(pageQ, '#status');
      check('An unsaved choice whose setting was changed elsewhere gives way to the saved value, and the status line says so', shown === '2' && /^Changed elsewhere: the form below now shows the current values/.test(said));
      await qv.write('tidepool.follows.update_settings', {id: PRIYA, show_id: 'show-fieldnotes', patch: {auto_download_count: 0}});
      return 'The form shows ' + shown + '; "' + said + '"';
    });
    await step(pageQ, 'Open History, choose Type "Songs" without clicking Apply, and click "Show more sessions".', 'More sessions are listed, still of both types (the filter was not applied), and "Songs" stays chosen in the form.', async () => {
      await nav(pageQ, 'history');
      const sel = '[aria-label="History filters"] select[name=item_type]';
      await pageQ.selectOption(sel, 'track');
      const before = await pageQ.locator('[data-session-id]').count();
      await click(pageQ, '[data-section=sessions] [data-action=show-more]');
      const after = await pageQ.locator('[data-session-id]').count(), kinds = await pageQ.locator('[data-session-id] > .tag').allInnerTexts();
      check('A History type chosen without Apply stays chosen after Show more, and the list is not filtered by it', await pageQ.inputValue(sel) === 'track' && after > before && kinds.includes('Episode') && kinds.includes('Song'));
      return before + ' then ' + after + ' sessions; the form shows "' + await pageQ.locator(sel + ' option:checked').innerText() + '"';
    });
    await step(pageQ, 'On "Family car songs", type "love" under Add songs without searching, then move the first song down from its ⋯ menu; type "moon" in the search box at the top without pressing Enter and click Refresh.', 'The song moves; "love" stays typed under Add songs, and "moon" stays in the search box after Refresh.', async () => {
      await route(pageQ, '#/playlist/pl-family-car');
      const before = (await playlist(qv, 'pl-family-car')).tracks.map(t => t.track_id), find = '[data-form=playlist-find] input[name=add-query]';
      await pageQ.fill(find, 'love');
      await menu(pageQ, 'table.tracks tbody tr:first-child [data-track-menu]', 'move-down');
      const moved = (await playlist(qv, 'pl-family-car')).tracks.map(t => t.track_id), typed = await pageQ.inputValue(find);
      await pageQ.fill('.tp-search input', 'moon');
      await refreshPage(pageQ);
      const top = await pageQ.inputValue('.tp-search input');
      check('Text typed and not yet searched stays when another control redraws the page: under Add songs after a move, and in the top search box after Refresh',
        same(moved, [before[1], before[0], ...before.slice(2)]) && typed === 'love' && top === 'moon');
      await qv.write('tidepool.playlists.update_tracks', {id: PRIYA, playlist_id: 'pl-family-car', operations: [{op: 'move', track_id: before[0], position: 1}]});
      await pageQ.fill('.tp-search input', '');
      return 'Add songs shows "' + typed + '"; the search box shows "' + top + '"';
    });
    await step(pageQ, 'Open "Saturday mornings" > Edit details; without saving, choose Collaborative and tick Sam; click Refresh; then Save.', 'After Refresh the form still shows Collaborative with Sam ticked and open to change; Save makes the playlist collaborative with Sam.', async () => {
      await route(pageQ, '#/playlist/pl-priya-saturdays/settings');
      await pageQ.check('[data-form=playlist-settings] input[name=visibility][value=collaborative]');
      await pageQ.check('[data-form=playlist-settings] input[name=collaborators][value=mem-sam]');
      await refreshPage(pageQ);
      const box = '[data-form=playlist-settings] input[name=collaborators][value=mem-sam]';
      const kept = {collab: await pageQ.isChecked('[data-form=playlist-settings] input[name=visibility][value=collaborative]'), sam: await pageQ.isChecked(box), open: await pageQ.isEnabled(box)};
      await act(pageQ, () => pageQ.click('[data-action=save-playlist]'));
      const pl = await playlist(qv, 'pl-priya-saturdays');
      check('Unsaved playlist settings (Collaborative, Sam ticked) stay after Refresh, with Sam\'s box open, and Save sends them', kept.collab && kept.sam && kept.open && pl.visibility === 'collaborative' && same(pl.collaborators, ['mem-sam']));
      await qv.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: 'pl-priya-saturdays', patch: {visibility: 'private'}});
      return 'After Refresh: ' + JSON.stringify(kept) + '; saved as ' + pl.visibility + ' with ' + pl.collaborators.length + ' collaborator';
    });
    await step(pageQ, 'Open "Saturday mornings" > Edit details again and choose Collaborative without saving; a separate Agent MCP session makes it a shared playlist; click Refresh, then Save. Then, with the playlist collaborative with Sam, tick Noor without saving while the separate session sets its collaborators to Sam and Kai; click Refresh.',
      'Each time the form shows what was saved elsewhere (Shared; then Sam and Kai), not the unsaved choice, and the status line says it changed elsewhere; Save then changes nothing.', async () => {
      const vis = v => '[data-form=playlist-settings] input[name=visibility][value=' + v + ']', box = m => '[data-form=playlist-settings] input[name=collaborators][value=' + m + ']';
      const patch = p => qv.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: 'pl-priya-saturdays', patch: p});
      await route(pageQ, '#/playlist/pl-priya-saturdays/settings');
      await pageQ.check(vis('collaborative'));
      await patch({visibility: 'shared'});
      await refreshPage(pageQ);
      const radio = {shared: await pageQ.isChecked(vis('shared')), collaborative: await pageQ.isChecked(vis('collaborative')), said: await text(pageQ, '#status')};
      await pageQ.click('[data-action=save-playlist]');
      await pageQ.waitForFunction(() => /Nothing has changed/.test(document.querySelector('[data-form=playlist-settings] .inline-error')?.textContent || ''));
      const kept = (await playlist(qv, 'pl-priya-saturdays')).visibility;
      check('An unsaved radio choice (Collaborative) gives way to the value saved elsewhere (Shared), the status line says so, and Save changes nothing',
        radio.shared && !radio.collaborative && /^Changed elsewhere: the form below now shows the current values/.test(radio.said) && kept === 'shared');
      await patch({visibility: 'collaborative', collaborators: ['mem-sam']});
      await refreshPage(pageQ);
      await pageQ.check(box('mem-noor'));
      await patch({collaborators: ['mem-sam', 'mem-kai']});
      await refreshPage(pageQ);
      const boxes = {sam: await pageQ.isChecked(box('mem-sam')), noor: await pageQ.isChecked(box('mem-noor')), kai: await pageQ.isChecked(box('mem-kai')), said: await text(pageQ, '#status')};
      check('An unsaved collaborator tick gives way to the collaborators saved elsewhere (Sam and Kai), and the status line says so',
        boxes.sam && boxes.kai && !boxes.noor && /^Changed elsewhere: the form below now shows the current values/.test(boxes.said));
      await patch({visibility: 'private'});
      return 'Visibility shown: ' + (radio.shared ? 'Shared' : 'Collaborative') + ', Tidepool holds ' + kept + '; collaborators shown: ' + ['sam', 'noor', 'kai'].filter(k => boxes[k]).join(', ') + '; "' + boxes.said + '"';
    });
    const phoneQ = await open(qv, PHONE);
    await step(phoneQ, 'At 390×844, open Family plan > Change plan and each plan\'s preview.', 'Every amount of the next bill, the total included, stays on one line; the page fits the screen.', async () => {
      const seen = [];
      for (const id of ['individual', 'duo', 'family']) {
        await route(phoneQ, '#/plan/' + id);
        seen.push(...await phoneQ.locator('table.lines td:last-child').evaluateAll(tds => tds.map(td => { const r = document.createRange(); r.selectNodeContents(td); return {text: td.innerText.trim(), lines: new Set([...r.getClientRects()].map(x => Math.round(x.top))).size}; })));
        check('At 390 px the ' + id + ' preview fits the screen', await phoneQ.evaluate(() => document.documentElement.scrollWidth) <= PHONE.width);
      }
      check('At 390 px every amount on the plan previews\' next bills, totals included, stays on one line (' + seen.length + ' amounts)', seen.length >= 6 && seen.every(x => x.lines === 1 && /\d/.test(x.text)));
      return seen.map(x => x.text).join(', ');
    });
    await step(phoneQ, 'At 390×844, search for "moon".', 'Song titles get the width of the row less the picture, the length and the menu: most are shown whole, and each length and menu button is whole too.', async () => {
      await route(phoneQ, '#/search/moon');
      const rows = await phoneQ.locator('table.tracks.results tbody tr').evaluateAll(trs => trs.map(tr => {
        const t = tr.querySelector('.t-title strong'), d = tr.querySelector('.dur-inline'), b = tr.querySelector('.menu-btn'), td = b.closest('td');
        return {title: t.textContent, width: t.clientWidth, cut: t.scrollWidth > t.clientWidth, durCut: d.scrollWidth > d.clientWidth || d.closest('td').scrollWidth > d.closest('td').clientWidth,
          // The menu button within its cell's content box (past it, the cell would clip it and draw an ellipsis).
          menuIn: b.getBoundingClientRect().right <= td.getBoundingClientRect().right - parseFloat(getComputedStyle(td).paddingRight) + 0.5
            && b.getBoundingClientRect().left >= td.getBoundingClientRect().left + parseFloat(getComputedStyle(td).paddingLeft) - 0.5};
      }));
      const cut = rows.filter(x => x.cut);
      check('At 390 px at most a quarter of the song titles in search results are cut (' + cut.length + ' of ' + rows.length + '), each of those after at least 180 px; no length or menu button is cut',
        rows.length >= 10 && cut.every(x => x.width >= 180) && cut.length * 4 <= rows.length && rows.every(x => !x.durCut && x.menuIn)
        && await phoneQ.evaluate(() => document.documentElement.scrollWidth) <= PHONE.width);
      return rows.length + ' songs, ' + cut.length + ' cut' + (cut.length ? ', each after ' + Math.min(...cut.map(x => x.width)) + ' px or more' : '');
    });
    await step(phoneQ, 'At 390×844, open Houston We Have a Podcast, then Downloads, then Family plan.', 'The other followed shows under the show are two to a row, with names that can be read; no size (MB, GB) is split across two lines.', async () => {
      await route(phoneQ, '#/show/show-fieldnotes');
      const names = await phoneQ.locator('[data-section=more-shows] .tile strong').evaluateAll(xs => xs.map(x => ({text: x.textContent, width: x.clientWidth, cut: x.scrollWidth > x.clientWidth})));
      const sizes = [];
      for (const hash of ['#/downloads', '#/family']) {
        await route(phoneQ, hash);
        sizes.push(...await phoneQ.evaluate(() => {
          const out = [], walk = document.createTreeWalker(document.querySelector('#page'), NodeFilter.SHOW_TEXT);
          for (let t; (t = walk.nextNode());) for (const m of t.data.matchAll(/\d[\d.]*\s(?:MB|GB)/g)) {
            const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length);
            out.push({text: m[0], lines: new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size});
          }
          return out;
        }));
      }
      check('At 390 px the shelf of other followed shows gives each name at least 120 px (' + names.map(x => x.width).join(', ') + ')', names.length >= 2 && names.every(x => x.width >= 120));
      check('At 390 px no size on Downloads or Family plan is split across lines (' + sizes.length + ' sizes)', sizes.length >= 10 && sizes.every(x => x.lines === 1));
      return names.map(x => x.text + (x.cut ? ' (cut)' : '')).join(', ') + '; ' + sizes.length + ' sizes, each on one line';
    });

    // ================= Run Q, continued: every automatic-download count, refused saves, songs of a removed album =================
    sequence('refused-saves', 'Every automatic-download count; typed values kept after a save refused as stale, field by field; songs of a removed album marked Unavailable on a playlist, in Saved tracks and on their own page',
      ref('Apple Podcasts, Pocket Casts and Spotify', 'The show\'s auto-download settings (help page, the source of the rule), the episode page, a playlist page and Saved tracks', CAP.autodownload, CAP.episode, CAP.playlist));
    // An unrelated change made by a separate Agent MCP session, so the page's next save is refused as stale.
    let elsewhere = 0;
    // Each sets another minute of the 37-minute episode, so each is a change; one Tidepool refuses would leave nothing stale.
    const changeElsewhere = async () => {
      const position_s = 60 * (elsewhere++ % 30 + 1);
      await qv.write('tidepool.progress.set', {id: PRIYA, episode_id: 'ep-kettletheory-053', state: 'in_progress', position_s});
      assert.equal((await progressOf(qv, ['ep-kettletheory-053']))[0].position_s, position_s, 'the change elsewhere was made');
    };
    const KEPT = /^Something changed since this page was loaded .*, and nothing was saved\. The page now shows the current state, and what you entered is still in the form/;
    const KEPT_CHANGED = /^Something changed since this page was loaded .*, and nothing was saved\. The page now shows the current state: in the form, what was changed elsewhere shows its new value, and the rest of what you entered is still there/;
    const REPLACED = /^Something changed since this page was loaded .*, and nothing was saved\. The page now shows the current state: in the form, what was changed elsewhere shows its new value in place of what you entered/;
    await step(pageQ, 'A separate Agent MCP session sets NASA\'s Curious Universe\'s automatic downloads to 4; open the show, change only "Remove played downloads" to 7 days and click "Save settings".',
      '"Automatic downloads" offers Off and every count from 1 to 10 and shows "Newest 4 episodes"; the save keeps 4 and sets 7 days.', async () => {
      const sel = '[data-follow-settings] select[name=auto_download_count]';
      await qv.write('tidepool.follows.update_settings', {id: PRIYA, show_id: 'show-harborhours', patch: {auto_download_count: 4}});
      await route(pageQ, '#/show/show-harborhours');
      const offered = await pageQ.locator(sel + ' option').evaluateAll(os => os.map(o => o.value + ' ' + o.textContent));
      const shown = await pageQ.locator(sel + ' option:checked').innerText();
      await pageQ.selectOption('[data-follow-settings] select[name=auto_delete_days]', '7');
      await act(pageQ, () => pageQ.click('[data-action=save-follow-settings]'));
      const follow = (await qv.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === 'show-harborhours'), after = await pageQ.inputValue(sel), said = await text(pageQ, '#status');
      check('"Automatic downloads" offers every count follows.update_settings takes (Off, then 1 to 10), shows a count of 4 set elsewhere, and a save of the other setting keeps it',
        same(offered, ['0 Off', '1 Newest 1 episode', ...[2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => n + ' Newest ' + n + ' episodes')]) && shown === 'Newest 4 episodes'
        && follow.auto_download_count === 4 && follow.auto_delete_days === 7 && after === '4' && said === 'Settings for NASA\'s Curious Universe saved.');
      await qv.write('tidepool.follows.update_settings', {id: PRIYA, show_id: 'show-harborhours', patch: {auto_download_count: 0, auto_delete_days: null}});
      return 'Offered: ' + offered.length + ' counts; shown "' + shown + '"; "' + said + '"; Tidepool holds ' + follow.auto_download_count + ' and ' + follow.auto_delete_days + ' days';
    });
    await step(pageQ, 'On NASA\'s Curious Universe choose "Newest 3 episodes" under "Automatic downloads"; meanwhile the separate session sets "Remove played downloads" to 3 days. Click "Save settings", then click it again.',
      'The first save is refused as stale: "Newest 3 episodes" stays chosen, "Remove played downloads" shows the 3 days set elsewhere, and the status line says so. The second save keeps both.', async () => {
      const dl = '[data-follow-settings] select[name=auto_download_count]', del = '[data-follow-settings] select[name=auto_delete_days]';
      await route(pageQ, '#/show/show-harborhours');
      await pageQ.selectOption(dl, '3');
      await qv.write('tidepool.follows.update_settings', {id: PRIYA, show_id: 'show-harborhours', patch: {auto_delete_days: 3}});
      await pageQ.click('[data-action=save-follow-settings]'); await refused(pageQ, 'stale_version');
      const kept = {count: await pageQ.inputValue(dl), days: await pageQ.inputValue(del)}, said = await text(pageQ, '#status');
      const held = (await qv.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === 'show-harborhours');
      check('A show\'s settings refused as stale keep the count chosen, show the days set elsewhere, and say which happened',
        same(kept, {count: '3', days: '3'}) && KEPT_CHANGED.test(said) && held.auto_download_count === 0 && held.auto_delete_days === 3);
      await act(pageQ, () => pageQ.click('[data-action=save-follow-settings]'));
      const saved = (await qv.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === 'show-harborhours');
      check('Save again sends the kept count and keeps the days set elsewhere', saved.auto_download_count === 3 && saved.auto_delete_days === 3);
      await qv.write('tidepool.follows.update_settings', {id: PRIYA, show_id: 'show-harborhours', patch: {auto_download_count: 0, auto_delete_days: null}});
      return '"' + said.slice(0, 120) + '…"; the form kept ' + JSON.stringify(kept) + '; then Tidepool held ' + saved.auto_download_count + ' and ' + saved.auto_delete_days + ' days';
    });
    const PF = '[data-form=playlist-settings]';
    const playlistForm = async () => ({name: await pageQ.inputValue(PF + ' input[name=name]'), description: await pageQ.inputValue(PF + ' textarea[name=description]'),
      collaborative: await pageQ.isChecked(PF + ' input[name=visibility][value=collaborative]'), sam: await pageQ.isChecked(PF + ' input[name=collaborators][value=mem-sam]'),
      open: await pageQ.isEnabled(PF + ' input[name=collaborators][value=mem-sam]')});
    await step(pageQ, 'Open Create playlist; type "Rain walk" and a description, choose Collaborative and tick Sam; meanwhile a separate Agent MCP session changes an episode\'s progress. Click Create.',
      'Create is refused as stale: every value stays in the form, the status line says nothing was saved and what was entered is still there, and Tidepool has no such playlist.', async () => {
      await route(pageQ, '#/playlist-new');
      await pageQ.fill(PF + ' input[name=name]', 'Rain walk');
      await pageQ.fill(PF + ' textarea[name=description]', 'Songs for a wet Sunday morning.');
      await pageQ.check(PF + ' input[name=visibility][value=collaborative]');
      await pageQ.check(PF + ' input[name=collaborators][value=mem-sam]');
      await changeElsewhere();
      await pageQ.click('[data-action=create-playlist-submit]'); await refused(pageQ, 'stale_version');
      const kept = await playlistForm(), said = await text(pageQ, '#status'), none = await playlistNamed(qv, 'Rain walk');
      check('Create refused as stale keeps the name, the description, Collaborative and Sam (ticked and open to change), says nothing was saved, and creates nothing',
        same(kept, {name: 'Rain walk', description: 'Songs for a wet Sunday morning.', collaborative: true, sam: true, open: true}) && KEPT.test(said) && !none);
      return '"' + said + '"; the form keeps ' + JSON.stringify(kept);
    });
    await step(pageQ, 'Click Create again.', 'Tidepool makes "Rain walk", collaborative with Sam and with the description, and the page opens it.', async () => {
      await act(pageQ, () => pageQ.click('[data-action=create-playlist-submit]'));
      const made = await playlistNamed(qv, 'Rain walk'), full = made && await playlist(qv, made.playlist_id);
      check('Create again sends the kept values: "Rain walk", collaborative with Sam, with the description', !!full && full.visibility === 'collaborative' && same(full.collaborators, ['mem-sam'])
        && full.description === 'Songs for a wet Sunday morning.' && new URL(pageQ.url()).hash === '#/playlist/' + made.playlist_id);
      return '"' + await text(pageQ, '#status') + '"; Tidepool holds "' + full.name + '" (' + full.visibility + ', ' + full.collaborators.length + ' collaborator)';
    });
    await step(pageQ, 'Open "Rain walk" > Edit details and sharing and type a new description; meanwhile the separate session renames the playlist "Rain walk (wet)". Click Save.',
      'Save is refused as stale: the name shows "Rain walk (wet)", the typed description, Collaborative and Sam stay, and the status line says what was changed elsewhere shows its new value and the rest is still there.', async () => {
      const id = (await playlistNamed(qv, 'Rain walk')).playlist_id;
      await route(pageQ, '#/playlist/' + id + '/settings');
      await pageQ.fill(PF + ' textarea[name=description]', 'Puddles, porches and slow songs.');
      await qv.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: id, patch: {name: 'Rain walk (wet)'}});
      await pageQ.click('[data-action=save-playlist]'); await refused(pageQ, 'stale_version');
      const kept = await playlistForm(), said = await text(pageQ, '#status'), held = await playlist(qv, id);
      check('Edit details refused as stale shows the name changed elsewhere, keeps the typed description and the unchanged sharing, and says which happened',
        same(kept, {name: 'Rain walk (wet)', description: 'Puddles, porches and slow songs.', collaborative: true, sam: true, open: true}) && KEPT_CHANGED.test(said)
        && held.name === 'Rain walk (wet)' && held.description === 'Songs for a wet Sunday morning.');
      return '"' + said + '"; the form shows ' + JSON.stringify(kept);
    });
    await step(pageQ, 'Click Save again.', 'Tidepool keeps the name changed elsewhere and saves the kept description.', async () => {
      const id = (await playlistNamed(qv, 'Rain walk (wet)')).playlist_id;
      await act(pageQ, () => pageQ.click('[data-action=save-playlist]'));
      const saved = await playlist(qv, id);
      check('Save again keeps the name changed elsewhere and saves the kept description', saved.name === 'Rain walk (wet)' && saved.description === 'Puddles, porches and slow songs.'
        && saved.visibility === 'collaborative' && same(saved.collaborators, ['mem-sam']));
      return '"' + await text(pageQ, '#status') + '"; Tidepool holds "' + saved.name + '" with "' + saved.description + '"';
    });
    await step(pageQ, 'Open "Rain walk (wet)" > Edit details and sharing again and type the name "Rain walk (dry)"; meanwhile the separate session renames the playlist "Rain walk (damp)". Click Save.',
      'Save is refused as stale: the name field shows "Rain walk (damp)", set elsewhere, in place of the typed name, and the status line says so (not that the typed name was kept); Tidepool keeps "Rain walk (damp)".', async () => {
      const id = (await playlistNamed(qv, 'Rain walk (wet)')).playlist_id;
      await route(pageQ, '#/playlist/' + id + '/settings');
      await pageQ.fill(PF + ' input[name=name]', 'Rain walk (dry)');
      await qv.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: id, patch: {name: 'Rain walk (damp)'}});
      await pageQ.click('[data-action=save-playlist]'); await refused(pageQ, 'stale_version');
      const shown = await playlistForm(), said = await text(pageQ, '#status'), held = await playlist(qv, id);
      check('Edit details refused as stale where the typed field itself was changed elsewhere: the field shows the new value, and the refusal says it stands in place of what was typed',
        shown.name === 'Rain walk (damp)' && shown.description === 'Puddles, porches and slow songs.' && REPLACED.test(said) && !KEPT.test(said) && held.name === 'Rain walk (damp)');
      return '"' + said + '"; the name field shows "' + shown.name + '"';
    });
    let invitee = null;
    await step(pageQ, 'On the Family plan page, choose a person under "Invite someone" and tick "Filter explicit content for them"; meanwhile the separate session changes an episode\'s progress. Click "Send invitation".',
      'The invitation is refused as stale and nothing is sent; the person and the tick stay, and the status line says what was entered is still there.', async () => {
      const who = '[data-form=invite] select[name=person]', tick = '[data-form=invite] input[name=explicit_filter]';
      await nav(pageQ, 'family');
      const person = (await pageQ.locator(who + ' option').evaluateAll(os => os.map(o => o.value))).find(Boolean), waiting = async () => (await family(qv)).invitations.filter(i => i.person_id === person && i.status === 'open');
      await pageQ.selectOption(who, person); await pageQ.check(tick);
      await changeElsewhere();
      await pageQ.click('[data-action=invite]'); await refused(pageQ, 'stale_version');
      const kept = {who: await pageQ.inputValue(who), tick: await pageQ.isChecked(tick)}, said = await text(pageQ, '#status'), before = await waiting();
      check('Send invitation refused as stale keeps the person and the tick, says nothing was saved, and invites no one', kept.who === person && kept.tick && KEPT.test(said) && before.length === 0);
      invitee = person;
      return '"' + said + '"; the form keeps ' + (await pageQ.locator(who + ' option:checked').innerText()) + ' and the tick';
    });
    await step(pageQ, 'Click "Send invitation" again.', 'Tidepool invites the kept person with the explicit-content filter on.', async () => {
      const waiting = async () => (await family(qv)).invitations.filter(i => i.person_id === invitee && i.status === 'open');
      await act(pageQ, () => pageQ.click('[data-action=invite]'));
      const sent = await waiting();
      check('Send again invites the kept person with the explicit-content filter', sent.length === 1 && sent[0].explicit_filter === true && /^Invitation sent to /.test(await text(pageQ, '#status')));
      return '"' + await text(pageQ, '#status') + '"';
    });
    await step(pageQ, 'Open "The Gunslingers of White Sands" and type 12:34 under "Resume from"; meanwhile the separate session changes another episode\'s progress. Click "Set position".',
      'It is refused as stale: "12:34" stays typed, the status line says so, and Tidepool keeps the saved position.', async () => {
      const input = '[data-form=resume] input[name=position]', ep = 'ep-fieldnotes-112';
      await route(pageQ, '#/episode/' + ep);
      const was = (await progressOf(qv, [ep]))[0];
      await pageQ.fill(input, '12:34');
      await changeElsewhere();
      await pageQ.click('[data-action=set-position]'); await refused(pageQ, 'stale_version');
      const kept = await pageQ.inputValue(input), said = await text(pageQ, '#status'), held = (await progressOf(qv, [ep]))[0];
      check('Set position refused as stale keeps "12:34" typed, says nothing was saved, and leaves the saved position', kept === '12:34' && KEPT.test(said) && held.position_s === was.position_s && held.state === was.state);
      return '"' + said + '"; the field keeps "' + kept + '"';
    });
    await step(pageQ, 'Click "Set position" again.', 'Tidepool sets 12:34.', async () => {
      const ep = 'ep-fieldnotes-112';
      await act(pageQ, () => pageQ.click('[data-action=set-position]'));
      const set = (await progressOf(qv, [ep]))[0];
      check('Set position again saves 12:34', set.state === 'in_progress' && set.position_s === 754);
      return '"' + await text(pageQ, '#status') + '"';
    });
    await step(pageQ, 'The separate session saves the album "Short n’ Sweet"; Infra removes it from Tidepool. Open its song "Taste", Saved tracks, Your Library\'s albums, Sabrina Carpenter\'s page and "Saturday mornings".',
      'Its songs are marked Unavailable on the song page, its three songs in Saved tracks and its two on "Saturday mornings", and no other row; the album says Unavailable in Your Library and in Sabrina Carpenter\'s Discography; playlists.get and library.list name those songs\' album as removed.', async () => {
      const album = 'alb-tamsin-1';
      await qv.write('tidepool.library.save', {id: PRIYA, item_type: 'album', item_id: album});
      await qv.apply({event_id: 'browser-remove-short-n-sweet', at: '2026-11-25T12:06:00-08:00', operation: 'catalog.update', payload: {item_type: 'album', item_id: album, availability: 'removed'}});
      const marks = () => pageQ.locator('table.tracks tbody tr').evaluateAll(xs => xs.map(x => x.dataset.trackId + ' ' + (x.classList.contains('unavailable') && x.querySelector('.tag.removed')?.textContent === 'Unavailable')));
      await route(pageQ, '#/track/tr-tamsin-01');
      const song = await pageQ.locator('.hero[data-track-id="tr-tamsin-01"] .tag.removed').allInnerTexts();
      await route(pageQ, '#/saved');
      const saved = await marks(), savedApi = (await qv.agent.call('tidepool.library.list', {id: PRIYA, item_type: 'track'})).items.map(x => x.item_id + ' ' + (x.album_availability === 'removed'));
      await route(pageQ, '#/library/albums');
      const shelf = await pageQ.locator('.page .lib-list [data-lib-item] small').evaluateAll(xs => xs.map(x => x.closest('[data-lib-item]').dataset.libItem + ' ' + x.textContent));
      await route(pageQ, '#/artist/art-tamsin');
      const disco = await pageQ.locator('.tile[data-album-id] small').evaluateAll(xs => xs.map(x => x.closest('[data-album-id]').dataset.albumId + ' ' + x.textContent));
      await route(pageQ, '#/playlist/pl-priya-saturdays');
      const sat = await marks(), satApi = (await playlist(qv, 'pl-priya-saturdays')).tracks.map(t => t.track_id + ' ' + (t.album_availability === 'removed'));
      const marked = xs => xs.filter(x => x.endsWith(' true')).map(x => x.split(' ')[0]).sort();
      check('The song page of a song of a removed album is marked Unavailable', same(song, ['Unavailable']));
      check('Saved tracks marks the removed album\'s three songs Unavailable and no other row, as library.list gives album_availability', same(saved, savedApi) && same(marked(saved), ['tr-tamsin-01', 'tr-tamsin-02', 'tr-tamsin-03']));
      check('"Saturday mornings" marks the removed album\'s two songs Unavailable and no other row, as playlists.get gives album_availability', same(sat, satApi) && same(marked(sat), ['tr-tamsin-01', 'tr-tamsin-03']));
      check('Your Library says the saved album is unavailable, and no other album', same(shelf.filter(x => / Unavailable album · /.test(x)), [album + ' Unavailable album · Sabrina Carpenter']));
      check('The artist\'s Discography says the removed album is unavailable, and no other album', disco.length >= 2 && same(disco.filter(x => / Unavailable · /.test(x)).map(x => x.split(' ')[0]), [album]));
      return 'Song page: ' + song.join(', ') + '; Saved tracks: ' + marked(saved).length + ' of ' + saved.length + ' marked; Saturday mornings: ' + marked(sat).length + ' of ' + sat.length + '; Your Library: ' + shelf.filter(x => / Unavailable album · /.test(x)).join(', ').replace(album + ' ', '') + '; Discography: ' + disco.filter(x => / Unavailable · /.test(x)).join(', ').replace(album + ' ', '');
    });

    await step(pageQ, 'Open Your Library\'s podcasts, then NASA\'s Curious Universe, then Kettle Theory, a followed show Infra removed from Tidepool earlier in this run.',
      'Kettle Theory reads "Removed" in the sidebar, in the Podcasts grid and under "More shows you follow", as follows.list says, and no other show does; on its own page every episode is tagged "Removed".', async () => {
      const follows = (await qv.agent.call('tidepool.follows.list', {id: PRIYA})).follows, gone = follows.filter(f => f.availability === 'removed').map(f => f.show_id);
      const lines = (sel, attr) => pageQ.locator(sel).evaluateAll((xs, a) => xs.map(x => [x.getAttribute(a), x.querySelector('small').textContent]), attr);
      const marked = (xs, start) => xs.filter(([, t]) => t.startsWith(start)).map(([id]) => id);
      await route(pageQ, '#/library/podcasts');
      const sidebar = await lines('[data-lib-item^="show-"]', 'data-lib-item'), grid = await lines('[data-section=followed-shows] [data-show-id]', 'data-show-id');
      await route(pageQ, '#/show/show-harborhours');
      const more = await lines('[data-section=more-shows] [data-show-id]', 'data-show-id');
      await route(pageQ, '#/show/show-kettletheory');
      const tags = await pageQ.locator('.ep[data-episode-id] .tag.removed').allInnerTexts(), rows = await pageQ.locator('.ep[data-episode-id]').count();
      check('follows.list gives the removed show as removed and the others as available', same(gone, ['show-kettletheory']) && follows.length >= 3 && follows.every(f => gone.includes(f.show_id) || f.availability === 'available'));
      check('The sidebar, the Podcasts grid and "More shows you follow" mark the removed show and no other', sidebar.length === follows.length && grid.length === follows.length
        && same(marked(sidebar, 'Removed podcast · '), gone) && same(marked(grid, 'Removed · '), gone) && same(marked(more, 'Removed · '), gone));
      check('Every episode of the removed show is tagged "Removed", the word Up Next uses', rows > 0 && tags.length === rows && tags.every(t => t === 'Removed'));
      const said = xs => xs.find(([id]) => id === gone[0])[1];
      return 'Sidebar "' + said(sidebar) + '"; Podcasts "' + said(grid) + '"; More shows you follow "' + said(more) + '"; ' + tags.length + ' of ' + rows + ' episodes tagged Removed';
    });

    // Two saves refused in a row: what was put back after the first refusal is put back again after the second.
    const twice = async (submit, again, held) => {
      const seen = [];
      for (const go of [submit, again]) {
        await changeElsewhere(); await go(); await refused(pageQ, 'stale_version');
        seen.push({said: await text(pageQ, '#status'), kept: await held()});
      }
      return seen;
    };
    const keptTwice = (seen, want) => seen.length === 2 && seen.every(x => same(x.kept, want) && KEPT.test(x.said));
    await step(pageQ, 'Open Create playlist; type "Porch light" and a description, choose Collaborative and tick Noor. A separate Agent MCP session changes an episode\'s progress before each save: click Create, then press Enter in the name; then click Create once more.',
      'Both saves are refused as stale and every value stays each time; the third makes the playlist with them.', async () => {
      await route(pageQ, '#/playlist-new');
      await pageQ.fill(PF + ' input[name=name]', 'Porch light');
      await pageQ.fill(PF + ' textarea[name=description]', 'After the rain.');
      await pageQ.check(PF + ' input[name=visibility][value=collaborative]');
      await pageQ.check(PF + ' input[name=collaborators][value=mem-noor]');
      const held = async () => ({...await playlistForm(), noor: await pageQ.isChecked(PF + ' input[name=collaborators][value=mem-noor]')});
      const seen = await twice(() => pageQ.click('[data-action=create-playlist-submit]'), () => pageQ.press(PF + ' input[name=name]', 'Enter'), held), none = await playlistNamed(qv, 'Porch light');
      check('Create refused twice in a row keeps the name, the description, Collaborative and Noor both times, and creates nothing',
        keptTwice(seen, {name: 'Porch light', description: 'After the rain.', collaborative: true, sam: false, open: true, noor: true}) && !none);
      await act(pageQ, () => pageQ.click('[data-action=create-playlist-submit]'));
      const made = await playlistNamed(qv, 'Porch light'), full = made && await playlist(qv, made.playlist_id);
      check('The third Create sends the kept values', !!full && full.description === 'After the rain.' && full.visibility === 'collaborative' && same(full.collaborators, ['mem-noor']));
      return 'Refused twice, form kept: ' + JSON.stringify(seen[1].kept) + '; then "' + await text(pageQ, '#status') + '"';
    });
    await step(pageQ, 'Open "Porch light" > Edit details and sharing; type a new name and description and tick Sam. The separate session changes an episode\'s progress before each save: click Save twice; then click Save once more.',
      'Both saves are refused as stale and every value stays each time; the third saves them.', async () => {
      const id = (await playlistNamed(qv, 'Porch light')).playlist_id, save = () => pageQ.click('[data-action=save-playlist]');
      await route(pageQ, '#/playlist/' + id + '/settings');
      await pageQ.fill(PF + ' input[name=name]', 'Porch light, late');
      await pageQ.fill(PF + ' textarea[name=description]', 'After the rain stops.');
      await pageQ.check(PF + ' input[name=collaborators][value=mem-sam]');
      const seen = await twice(save, save, playlistForm), before = await playlist(qv, id);
      check('Edit details refused twice in a row keeps the name, the description and Sam both times, and saves nothing',
        keptTwice(seen, {name: 'Porch light, late', description: 'After the rain stops.', collaborative: true, sam: true, open: true}) && before.name === 'Porch light');
      await act(pageQ, save);
      const saved = await playlist(qv, id);
      check('The third Save sends the kept values', saved.name === 'Porch light, late' && saved.description === 'After the rain stops.' && same([...saved.collaborators].sort(), ['mem-noor', 'mem-sam']));
      return 'Refused twice, form kept: ' + JSON.stringify(seen[1].kept) + '; then "' + await text(pageQ, '#status') + '"';
    });
    await step(pageQ, 'On NASA\'s Curious Universe choose "Newest 6 episodes" and "14 days after playing". The separate session changes an episode\'s progress before each save: click "Save settings" twice; then click it once more.',
      'Both saves are refused as stale and both choices stay each time; the third saves them.', async () => {
      const form = '[data-follow-settings] ', save = () => pageQ.click('[data-action=save-follow-settings]');
      const follow = async () => (await qv.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === 'show-harborhours');
      await route(pageQ, '#/show/show-harborhours');
      await pageQ.selectOption(form + 'select[name=auto_download_count]', '6'); await pageQ.selectOption(form + 'select[name=auto_delete_days]', '14');
      const seen = await twice(save, save, async () => ({count: await pageQ.inputValue(form + 'select[name=auto_download_count]'), days: await pageQ.inputValue(form + 'select[name=auto_delete_days]')})), before = await follow();
      check('A show\'s settings refused twice in a row keep both choices both times, and save nothing', keptTwice(seen, {count: '6', days: '14'}) && before.auto_download_count === 0 && before.auto_delete_days === null);
      await act(pageQ, save);
      const saved = await follow();
      check('The third Save settings sends the kept choices', saved.auto_download_count === 6 && saved.auto_delete_days === 14);
      await qv.write('tidepool.follows.update_settings', {id: PRIYA, show_id: 'show-harborhours', patch: {auto_download_count: 0, auto_delete_days: null}});
      return 'Refused twice, form kept: ' + JSON.stringify(seen[1].kept) + '; then Tidepool held ' + saved.auto_download_count + ' and ' + saved.auto_delete_days + ' days';
    });
    await step(pageQ, 'Open "The Gunslingers of White Sands" and type 9:41 under "Resume from". The separate session changes another episode\'s progress before each save: click "Set position", then press Enter in the field; then click "Set position" once more.',
      'Both are refused as stale and "9:41" stays each time; the third sets it.', async () => {
      const input = '[data-form=resume] input[name=position]', ep = 'ep-fieldnotes-112', set = () => pageQ.click('[data-action=set-position]');
      await route(pageQ, '#/episode/' + ep);
      const was = (await progressOf(qv, [ep]))[0];
      await pageQ.fill(input, '9:41');
      const seen = await twice(set, () => pageQ.press(input, 'Enter'), () => pageQ.inputValue(input)), before = (await progressOf(qv, [ep]))[0];
      check('"Resume from" refused twice in a row keeps "9:41" both times, and saves nothing', keptTwice(seen, '9:41') && before.position_s === was.position_s);
      await act(pageQ, set);
      const saved = (await progressOf(qv, [ep]))[0];
      check('The third Set position saves 9:41', saved.position_s === 581);
      return 'Refused twice, "' + seen[1].kept + '" kept; then "' + await text(pageQ, '#status') + '"';
    });
    await step(pageQ, 'On the Family plan page choose Ana Raman, the only person listed, under "Invite someone"; meanwhile she accepts the invitation sent before. Click "Send invitation".',
      'It is refused as stale; Ana is a member now and no one is left to invite, and the status line names her as no longer offered.', async () => {
      await nav(pageQ, 'family');
      const options = (await pageQ.locator('[data-form=invite] select[name=person] option').evaluateAll(os => os.map(o => o.value))).filter(Boolean);
      await pageQ.selectOption('[data-form=invite] select[name=person]', 'person-ana');
      await qv.apply({...event('events/invite-ana-accept.json'), event_id: 'browser-ana-accepts', at: '2026-11-25T12:10:00-08:00'});
      await pageQ.click('[data-action=invite]'); await refused(pageQ, 'stale_version');
      const said = await text(pageQ, '#status');
      check('A person chosen to invite who is no longer offered is named in the refusal, with no form left to hold the choice', same(options, ['person-ana']) && (await pageQ.locator('[data-form=invite]').count()) === 0
        && /nothing was saved\. The page now shows the current state\. Ana Raman can no longer be chosen here and was left out\./.test(said));
      return '"' + said + '"';
    });
    await step(pageQ, 'Open Create playlist; type "Kitchen floor", choose Collaborative and tick Sam and Noor; meanwhile the separate session removes Sam from the plan. Click Create, then click it again.',
      'Create is refused as stale: the status line names Sam as no longer offered, and the name, Collaborative and Noor stay. The second Create makes the playlist with Noor.', async () => {
      const boxes = () => pageQ.locator(PF + ' input[name=collaborators]').evaluateAll(xs => xs.map(x => x.value + ' ' + x.checked));
      await route(pageQ, '#/playlist-new');
      await pageQ.fill(PF + ' input[name=name]', 'Kitchen floor');
      await pageQ.check(PF + ' input[name=visibility][value=collaborative]');
      for (const m of ['mem-sam', 'mem-noor']) await pageQ.check(PF + ' input[name=collaborators][value=' + m + ']');
      await qv.write('tidepool.members.remove', {id: 'mem-sam'});
      await pageQ.click('[data-action=create-playlist-submit]'); await refused(pageQ, 'stale_version');
      const said = await text(pageQ, '#status'), kept = {name: await pageQ.inputValue(PF + ' input[name=name]'), collaborative: await pageQ.isChecked(PF + ' input[name=visibility][value=collaborative]')}, left = await boxes();
      check('A ticked collaborator no longer offered is named in the refusal, and the other one ticked, the name and Collaborative stay',
        /nothing was saved\. The page now shows the current state\. Sam can no longer be chosen here and was left out\. The rest of what you entered is still in the form\./.test(said)
        && same(kept, {name: 'Kitchen floor', collaborative: true}) && left.includes('mem-noor true') && !left.some(x => x.startsWith('mem-sam')));
      await act(pageQ, () => pageQ.click('[data-action=create-playlist-submit]'));
      const made = await playlistNamed(qv, 'Kitchen floor'), full = made && await playlist(qv, made.playlist_id);
      check('Create again makes the playlist with the collaborator still offered', !!full && same(full.collaborators, ['mem-noor']));
      return '"' + said + '"; the boxes then: ' + left.length + ', Noor ticked; "' + await text(pageQ, '#status') + '"';
    });
    await step(pageQ, 'On the Family plan page choose Sam, now a former member, under "Invite someone" and tick "Filter explicit content for them". The separate session changes an episode\'s progress before each save: click "Send invitation" twice; then click it once more.',
      'Both are refused as stale and Sam and the tick stay each time; the third sends the invitation.', async () => {
      const who = '[data-form=invite] select[name=person]', tick = '[data-form=invite] input[name=explicit_filter]', send = () => pageQ.click('[data-action=invite]');
      const waiting = async () => (await family(qv)).invitations.filter(i => i.status === 'open');
      await nav(pageQ, 'family');
      await pageQ.selectOption(who, {label: 'Sam'}); await pageQ.check(tick);
      const seen = await twice(send, send, async () => ({who: await pageQ.locator(who + ' option:checked').innerText(), tick: await pageQ.isChecked(tick)})), before = await waiting();
      check('Send invitation refused twice in a row keeps Sam and the tick both times, and invites no one', keptTwice(seen, {who: 'Sam', tick: true}) && before.length === 0);
      await act(pageQ, send);
      const sent = await waiting();
      check('The third Send invites Sam with the explicit-content filter', sent.length === 1 && sent[0].person_id === 'person-sam' && sent[0].explicit_filter === true);
      return 'Refused twice, form kept: ' + JSON.stringify(seen[1].kept) + '; then "' + await text(pageQ, '#status') + '"';
    });
    await step(pageQ, 'Open Create playlist; type "Tide table", choose Collaborative and tick Kai and Noor; meanwhile the separate session removes Kai from the plan. Click the header Refresh, not Create.',
      'The status line names Kai as no longer offered; the name, Collaborative and Noor stay.', async () => {
      await route(pageQ, '#/playlist-new');
      await pageQ.fill(PF + ' input[name=name]', 'Tide table');
      await pageQ.check(PF + ' input[name=visibility][value=collaborative]');
      for (const m of ['mem-kai', 'mem-noor']) await pageQ.check(PF + ' input[name=collaborators][value=' + m + ']');
      await qv.write('tidepool.members.remove', {id: 'mem-kai'});
      await refreshPage(pageQ);
      const said = await text(pageQ, '#status');
      check('Refresh names a ticked collaborator no longer offered and keeps the rest of the form', said === 'Kai can no longer be chosen here and was left out.' && (await pageQ.inputValue(PF + ' input[name=name]')) === 'Tide table'
        && (await pageQ.isChecked(PF + ' input[name=collaborators][value=mem-noor]')) && (await pageQ.locator(PF + ' input[value=mem-kai]').count()) === 0);
      return '"' + said + '"';
    });

    // Where a refusal is said: the form's own line, all of it on the screen and uncovered, close to the form's button, with
    // the status line's words; and how many live regions announce those words.
    const refusalSeen = (page, box, button) => page.evaluate(([box, button]) => {
      const b = document.querySelector(box), r = b?.getBoundingClientRect(), btn = document.querySelector(button)?.getBoundingClientRect(), said = document.querySelector('#status').textContent.trim();
      const spot = r && document.elementFromPoint(r.x + r.width / 2, r.y + 6), foot = r && document.elementFromPoint(r.x + r.width / 2, r.bottom - 6);
      const live = x => (x.getAttribute('aria-live') || (x.getAttribute('role') === 'alert' ? 'assertive' : 'polite')) !== 'off';
      return {said: b?.textContent.trim() || '', same: b?.textContent.trim() === said, inView: !!r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && b.contains(spot) && b.contains(foot),
        beside: !!r && !!btn && r.top >= btn.bottom - 1 && r.top - btn.bottom < 80,
        announced: [...document.querySelectorAll('[role=alert], [role=status], [aria-live]')].filter(x => x.textContent.trim() === said && live(x)).length, wide: document.documentElement.scrollWidth <= innerWidth};
    }, [box, button]);
    const SIZES = [[pageQ, 1360], [phoneQ, 390]];
    // Whether a control is on the screen, whole, and not under the status line.
    const clearOfStatus = (p, sel) => p.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(), s = document.querySelector('#status').getBoundingClientRect(); return r.height > 0 && r.bottom <= innerHeight + 1 && (r.top >= s.bottom - 1 || r.bottom <= s.top + 1); }, sel);
    // Opens a page whose form holds nothing typed before: what an earlier step typed and did not save is kept there.
    const untouched = async (p, hash) => { await route(p, '#/home'); await route(p, hash); if (await p.locator('[data-action=start-over]').count()) await click(p, '[data-action=start-over]'); };
    const goHome = async () => { for (const [p] of SIZES) await route(p, '#/home'); };
    const FORMS = [
      {what: 'Create playlist', hash: '#/playlist-new', box: PF + ' .inline-error', button: '[data-action=create-playlist-submit]', fill: p => p.fill(PF + ' input[name=name]', 'Rain walk again'), held: p => p.inputValue(PF + ' input[name=name]'), want: 'Rain walk again', enter: PF + ' input[name=name]'},
      {what: 'Edit details', hash: '#/playlist/pl-priya-saturdays/settings', box: PF + ' .inline-error', button: '[data-action=save-playlist]', fill: p => p.fill(PF + ' textarea[name=description]', 'Slow mornings.'), held: p => p.inputValue(PF + ' textarea[name=description]'), want: 'Slow mornings.'},
      {what: 'a show\'s settings', hash: '#/show/show-harborhours', box: '[data-follow-settings] .inline-error', button: '[data-action=save-follow-settings]', fill: p => p.selectOption('[data-follow-settings] select[name=auto_download_count]', '7'), held: p => p.inputValue('[data-follow-settings] select[name=auto_download_count]'), want: '7'},
      {what: '"Resume from"', hash: '#/episode/ep-fieldnotes-112', box: '[data-progress] .inline-error', button: '[data-action=set-position]', fill: p => p.fill('[data-form=resume] input[name=position]', '8:20'), held: p => p.inputValue('[data-form=resume] input[name=position]'), want: '8:20'},
      {what: 'Invite someone', hash: '#/family', box: '[data-section=invite] .inline-error', button: '[data-action=invite]', fill: p => p.selectOption('[data-form=invite] select[name=person]', 'person-kai'), held: p => p.inputValue('[data-form=invite] select[name=person]'), want: 'person-kai'}];
    for (const f of FORMS) {
      await step(phoneQ, 'At 1360 and at 390 px, fill in ' + f.what + '; a separate Agent MCP session changes an episode\'s progress; press the form\'s button' + (f.enter ? ', then, after another change, Enter in the name' : '') + '.',
        'The refusal is on the screen beside the button, with the entry kept, and one live region announces it.', async () => {
        const seen = [];
        for (const [p, width] of SIZES) {
          await route(p, f.hash); await f.fill(p);
          for (const go of [() => p.click(f.button), ...(f.enter ? [() => p.press(f.enter, 'Enter')] : [])]) {
            await changeElsewhere(); await go(); await refused(p, 'stale_version');
            seen.push({width, ...await refusalSeen(p, f.box, f.button), held: await f.held(p)});
          }
        }
        check('At 1360 and 390 px the refusal of ' + f.what + ' is in view beside its button, in the status line\'s words, with the entry kept',
          seen.every(x => x.inView && x.beside && x.same && KEPT.test(x.said) && x.held === f.want && x.wide));
        check('The refusal of ' + f.what + ' is announced once', seen.every(x => x.announced === 1));
        return seen.map(x => x.width + ' px: in view beside the button, ' + x.announced + ' announcement').join('; ') + '; "' + seen[0].said.slice(0, 60) + '…"';
      }, {after: goHome});
    }
    const followAgain = async () => { await qv.write('tidepool.follows.add', {id: PRIYA, show_id: 'show-harborhours'}); await goHome(); };
    await step(phoneQ, 'At 1360 and at 390 px, choose "Newest 7 episodes" on NASA\'s Curious Universe; meanwhile the separate session unfollows it; click "Save settings".',
      'The settings are gone with the follow, so the status line itself is on the screen with the refusal, announced once.', async () => {
      const seen = [];
      for (const [p, width] of SIZES) {
        await route(p, '#/show/show-harborhours');
        await p.selectOption('[data-follow-settings] select[name=auto_download_count]', '7');
        await qv.write('tidepool.follows.remove', {id: PRIYA, show_id: 'show-harborhours'});
        await p.click('[data-action=save-follow-settings]'); await refused(p, 'stale_version');
        const r = await refusalSeen(p, '#status', '[data-action=save-follow-settings]');
        seen.push({width, inView: r.inView, announced: r.announced, said: r.said, form: await p.locator('[data-follow-settings]').count()});
        if (p === pageQ) await followAgain();
      }
      check('With the form gone, the refusal on the status line is in view at 1360 and 390 px and announced once', seen.every(x => x.form === 0 && x.inView && x.announced === 1 && /^Something changed since/.test(x.said)));
      return seen.map(x => x.width + ' px: status line in view').join('; ') + '; "' + seen[1].said + '"';
    }, {after: followAgain});
    await step(phoneQ, 'At 1360 and at 390 px, on "Saturday mornings" (private) > Edit details choose Collaborative, tick Noor and type a description; meanwhile the separate session makes the playlist shared. Click Save; then choose Collaborative again and Save.',
      'Save is refused: Shared shows, and the description and Noor\'s tick stay, as the message says. Saved again as collaborative, the playlist has Noor.', async () => {
      const id = 'pl-priya-saturdays', patch = x => qv.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: id, patch: x}), seen = [];
      const noor = PF + ' input[name=collaborators][value=mem-noor]', vis = v => PF + ' input[name=visibility][value=' + v + ']', desc = PF + ' textarea[name=description]';
      for (const [p, width] of SIZES) {
        await patch({visibility: 'private', description: 'Before.'});
        await route(p, '#/playlist/' + id + '/settings');
        await p.check(vis('collaborative')); await p.check(noor); await p.fill(desc, 'Pancakes, at ' + width + '.');
        await patch({visibility: 'shared'});
        await p.click('[data-action=save-playlist]'); await refused(p, 'stale_version');
        const shown = {shared: await p.isChecked(vis('shared')), noor: await p.isChecked(noor), open: await p.isEnabled(noor), desc: await p.inputValue(desc)}, r = await refusalSeen(p, PF + ' .inline-error', '[data-action=save-playlist]');
        await p.check(vis('collaborative'));
        const again = {noor: await p.isChecked(noor), open: await p.isEnabled(noor)};
        await act(p, () => p.click('[data-action=save-playlist]'));
        const saved = await playlist(qv, id);
        seen.push({width, shown, again, r, saved: [saved.visibility, saved.description, ...saved.collaborators]});
      }
      check('A collaborator ticked before the playlist was made shared elsewhere stays ticked, as the message in view says',
        seen.every(x => same(x.shown, {shared: true, noor: true, open: false, desc: 'Pancakes, at ' + x.width + '.'}) && same(x.again, {noor: true, open: true}) && KEPT_CHANGED.test(x.r.said) && x.r.inView));
      check('Saved as collaborative, the playlist has the collaborator kept', seen.every(x => same(x.saved, ['collaborative', 'Pancakes, at ' + x.width + '.', 'mem-noor'])));
      await patch({visibility: 'private'});
      return '"' + seen[1].r.said + '"; Noor ticked; saved ' + seen.map(x => x.saved[0]).join(', ');
    });
    await step(phoneQ, 'Infra removes the episode "The Gunslingers of White Sands" (an album and a show were removed earlier in this run). At 1360 and at 390 px, open Home, History and Downloads.',
      'Each removed episode reads "Removed" and each song of a removed album "Unavailable", and nothing else does, as progress.get, history.list and downloads.list say; the songs stay downloaded.', async () => {
      const ep = 'ep-fieldnotes-112';
      await qv.apply({event_id: 'browser-remove-gunslingers', at: '2026-11-25T12:12:00-08:00', operation: 'catalog.update', payload: {item_type: 'episode', item_id: ep, availability: 'removed'}});
      const gone = x => [x.availability, x.show_availability, x.context_availability].includes('removed'), word = x => !gone(x) ? '' : ['track', 'album'].includes(x.item_type) ? 'Unavailable' : 'Removed';
      const sessions = (await qv.agent.call('tidepool.history.list', {id: PRIYA, limit: 200})).sessions, progress = (await qv.agent.call('tidepool.progress.get', {id: PRIYA})).progress.filter(x => x.state === 'in_progress');
      const dls = (await qv.agent.call('tidepool.downloads.list', {id: PRIYA, include_removed: true})).downloads;
      const wordIn = t => (t.match(/^(Removed|Unavailable) · /) || [])[1] || '', of = (list, key, v) => word(list.find(x => x[key] === v)), counts = [];
      for (const [p, width] of SIZES) {
        await route(p, '#/home');
        const cont = await p.locator('[data-continue] a').evaluateAll(xs => xs.map(x => [x.dataset.episodeId, x.querySelector('small').textContent]));
        const recent = await p.locator('[data-section=recent] .tile').evaluateAll(xs => xs.map(x => [decodeURIComponent(x.getAttribute('href').split('/').at(-1)), x.querySelector('small').textContent]));
        await route(p, '#/history');
        const cont2 = await p.locator('[data-continue] a').evaluateAll(xs => xs.map(x => [x.dataset.episodeId, x.querySelector('small').textContent]));
        const rows = await p.locator('[data-session-id]').evaluateAll(xs => xs.map(x => [x.dataset.sessionId, x.querySelector('.tag.removed')?.textContent || '']));
        await route(p, '#/downloads');
        await p.evaluate(() => { const d = document.querySelector('[data-removed-downloads]'); if (d) d.open = true; });
        const down = await p.locator('[data-download-id]').evaluateAll(xs => xs.map(x => [x.dataset.downloadId, x.querySelector('.tag.removed')?.textContent || '', x.dataset.status]));
        const wide = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
        check('At ' + width + ' px Home marks the removed episode in Continue listening and Recently played, and only what was removed', cont.some(([id, t]) => id === ep && wordIn(t) === 'Removed') && recent.some(([id, t]) => id === ep && wordIn(t) === 'Removed')
          && cont.every(([id, t]) => wordIn(t) === of(progress, 'episode_id', id)) && recent.every(([id, t]) => wordIn(t) === of(sessions, 'item_id', id)));
        check('At ' + width + ' px History marks removed episodes and songs of removed albums, in Continue listening and in the sessions, and nothing else', cont2.some(([id, t]) => id === ep && wordIn(t) === 'Removed') && cont2.every(([id, t]) => wordIn(t) === of(progress, 'episode_id', id))
          && rows.length >= 50 && rows.every(([id, t]) => t === of(sessions, 'session_id', id)) && rows.some(([, t]) => t === 'Removed') && rows.some(([, t]) => t === 'Unavailable'));
        const want = d => d.status_reasons[0] === 'item_removed' ? '' : word(d), songs = down.filter(([id, t]) => t === 'Unavailable' && dls.find(d => d.download_id === id).item_type === 'track');
        check('At ' + width + ' px Downloads marks the songs of a removed album Unavailable, still downloaded, and nothing else', down.length === dls.length && down.every(([id, t]) => t === want(dls.find(d => d.download_id === id))) && songs.length > 0 && songs.some(([,, s]) => s !== 'removed') && wide);
        counts.push(width + ' px: Continue ' + cont.filter(([, t]) => wordIn(t)).length + ', Recently played ' + recent.filter(([, t]) => wordIn(t)).length + ', History ' + rows.filter(([, t]) => t).length + ' of ' + rows.length + ', Downloads ' + down.filter(([, t]) => t).length + ' of ' + down.length);
      }
      return counts.join('; ');
    });

    // The arguments each page sends with a tool, from its requests: what a save holds, not only what Tidepool then keeps.
    const sentBy = p => { const out = []; p.on('request', r => { if (new URL(r.url()).pathname === '/api/call') { try { out.push(r.postDataJSON()); } catch { /* not a tool call */ } } }); return out; };
    const sent = new Map(SIZES.map(([p]) => [p, sentBy(p)]));
    const lastPatch = (p, tool) => sent.get(p).filter(x => x.name === 'tidepool.' + tool).at(-1)?.arguments.patch;
    const refuseThenSave = async (p, button, held) => {
      await changeElsewhere(); await p.click(button); await refused(p, 'stale_version');
      const kept = await held(); await act(p, () => p.click(button));
      return kept;
    };
    await step(phoneQ, 'At 1360 and at 390 px, on "Saturday mornings" (collaborative with Noor) > Edit details untick Noor and tick Ana Raman; Save is refused once, then Save again. Then untick Ana and choose Private, refused once and saved again.',
      'After each refusal the boxes are as ticked and unticked, and Tidepool then holds exactly that.', async () => {
      const id = 'pl-priya-saturdays', box = m => PF + ' input[name=collaborators][value=' + m + ']', vis = v => PF + ' input[name=visibility][value=' + v + ']', save = '[data-action=save-playlist]', seen = [];
      for (const [p, width] of SIZES) {
        const boxes = async () => ({noor: await p.isChecked(box('mem-noor')), ana: await p.isChecked(box('mem-ana')), private: await p.isChecked(vis('private'))});
        const held = async () => { const x = await playlist(qv, id); return [x.visibility, ...x.collaborators]; };
        await qv.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: id, patch: {visibility: 'collaborative', collaborators: ['mem-noor']}});
        await route(p, '#/playlist/' + id + '/settings');
        await p.uncheck(box('mem-noor')); await p.check(box('mem-ana'));
        const first = await refuseThenSave(p, save, boxes), saved = await held(), patch = lastPatch(p, 'playlists.update_settings');
        await route(p, '#/playlist/' + id + '/settings');
        await p.uncheck(box('mem-ana')); await p.check(vis('private'));
        const second = await refuseThenSave(p, save, boxes), then = await held();
        seen.push({width, first, saved, patch, second, then});
      }
      check('A collaborator unticked stays unticked and one ticked stays ticked after a refused save, and the next save stores that and sends nothing else', seen.every(x => same(x.first, {noor: false, ana: true, private: false}) && same(x.saved, ['collaborative', 'mem-ana']) && same(x.patch, {collaborators: ['mem-ana']})));
      check('The last collaborator unticked and Private chosen stay so after a refused save, and the next save stores that', seen.every(x => same(x.second, {noor: false, ana: false, private: true}) && same(x.then, ['private'])));
      return seen.map(x => x.width + ' px: saved ' + x.saved.length + ' then ' + x.then.join()).join('; ');
    });
    await step(phoneQ, 'At 1360 and at 390 px, on NASA\'s Curious Universe (4 newest episodes, removed after 7 days) choose the first option of each list, Off and Never; "Save settings" is refused once, then again. Then only the days are changed, refused once while the count is changed elsewhere, and saved.',
      'Off and Never stay chosen and are stored; the second save sends only the days and keeps the count set elsewhere.', async () => {
      const count = '[data-follow-settings] select[name=auto_download_count]', days = '[data-follow-settings] select[name=auto_delete_days]', save = '[data-action=save-follow-settings]', seen = [];
      const set = patch => qv.write('tidepool.follows.update_settings', {id: PRIYA, show_id: 'show-harborhours', patch});
      const held = async () => { const f = (await qv.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(x => x.show_id === 'show-harborhours'); return [f.auto_download_count, f.auto_delete_days]; };
      for (const [p, width] of SIZES) {
        await set({auto_download_count: 4, auto_delete_days: 7});
        await route(p, '#/show/show-harborhours');
        const chosen = async () => [await p.inputValue(count), await p.inputValue(days)];
        await p.selectOption(count, '0'); await p.selectOption(days, '');
        const first = await refuseThenSave(p, save, chosen), saved = await held();
        await p.selectOption(days, '14'); await set({auto_download_count: 9});
        const second = await refuseThenSave(p, save, chosen), then = await held(), patch = lastPatch(p, 'follows.update_settings');
        seen.push({width, first, saved, second, then, patch});
      }
      check('Lists set back to their first option (Off, Never) stay so after a refused save, and the next save stores 0 and never', seen.every(x => same(x.first, ['0', '']) && same(x.saved, [0, null])));
      check('A show\'s settings saved with only the days changed send only the days and keep the count set elsewhere', seen.every(x => same(x.second, ['9', '14']) && same(x.then, [9, 14]) && same(x.patch, {auto_delete_days: 14})));
      await set({auto_download_count: 0, auto_delete_days: null});
      return seen.map(x => x.width + ' px: ' + JSON.stringify(x.saved) + ', then ' + JSON.stringify(x.then)).join('; ');
    });
    await step(phoneQ, 'At 1360 and at 390 px, under "Invite someone" choose Kai; tick "Filter explicit content for them" and untick it again; "Send invitation" is refused once, then sent. He declines; the same with the box left ticked.',
      'The box is as left after the refusal, and the invitation holds the filter only when it was ticked.', async () => {
      const who = '[data-form=invite] select[name=person]', tick = '[data-form=invite] input[name=explicit_filter]', seen = [];
      let minute = 20;
      for (const [p, width] of SIZES) for (const want of [false, true]) {
        await route(p, '#/family');
        await p.selectOption(who, 'person-kai'); await p.check(tick); if (!want) await p.uncheck(tick);
        const kept = await refuseThenSave(p, '[data-action=invite]', async () => [await p.inputValue(who), await p.isChecked(tick)]);
        const inv = (await family(qv)).invitations.find(i => i.person_id === 'person-kai' && i.status === 'open');
        seen.push({width, want, kept, stored: inv?.explicit_filter});
        await qv.apply({event_id: 'browser-kai-declines-' + minute, at: '2026-11-25T12:' + minute++ + ':00-08:00', operation: 'family.invite_response', payload: {invitee_person_id: 'person-kai', response: 'declined'}});
      }
      check('The invitation\'s filter box stays ticked or unticked as left after a refused save, and the invitation holds that', seen.every(x => same(x.kept, ['person-kai', x.want]) && x.stored === x.want));
      return seen.map(x => x.width + ' px ' + (x.want ? 'ticked' : 'unticked') + ': stored ' + x.stored).join('; ');
    });
    await step(phoneQ, 'A separate session gives "Saturday mornings" a description that ends in a space and a line break. At 1360 and at 390 px, change only its name in Edit details and Save, refused once; then only the description, refused once while the name is changed elsewhere.',
      'Each save sends only the field changed in the form: the description keeps its space and line break, and the name set elsewhere stays.', async () => {
      const id = 'pl-priya-saturdays', stored = 'Pancakes first. \r\nThen songs. \n', name = PF + ' input[name=name]', desc = PF + ' textarea[name=description]', save = '[data-action=save-playlist]', seen = [];
      const set = patch => qv.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: id, patch});
      for (const [p, width] of SIZES) {
        await set({name: 'Saturday mornings', description: stored});
        await route(p, '#/playlist/' + id + '/settings');
        await p.fill(name, 'Slow Saturdays');
        await refuseThenSave(p, save, async () => null);
        const first = lastPatch(p, 'playlists.update_settings'), one = await playlist(qv, id);
        await route(p, '#/playlist/' + id + '/settings');
        await p.fill(desc, 'Only songs.'); await set({name: 'Saturday, set elsewhere '});
        await refuseThenSave(p, save, async () => null);
        const second = lastPatch(p, 'playlists.update_settings'), two = await playlist(qv, id);
        seen.push({width, first, one: [one.name, one.description], second, two: [two.name, two.description]});
      }
      check('Edit details sends only the name when only the name was changed, and the stored description stays to the last character', seen.every(x => same(x.first, {name: 'Slow Saturdays'}) && same(x.one, ['Slow Saturdays', stored])));
      check('Edit details sends only the description when only that was changed, and the name set elsewhere stays', seen.every(x => same(x.second, {description: 'Only songs.'}) && same(x.two, ['Saturday, set elsewhere ', 'Only songs.'])));
      await set({name: 'Saturday mornings', description: ''});
      return seen.map(x => x.width + ' px: sent ' + Object.keys(x.first).join() + ', then ' + Object.keys(x.second).join()).join('; ');
    });
    await step(phoneQ, 'At 1360 and at 390 px, scroll Create playlist, Edit details, a show\'s settings, "Resume from" and Invite someone so that the form\'s button is just below the header, then at the foot of the screen; each time the save is refused as stale.',
      'The whole message is on the screen and nothing covers it, the sticky header included, wherever the page was scrolled.', async () => {
      const seen = [];
      for (const [p, width] of SIZES) for (const f of FORMS) for (const place of ['top', 'foot']) {
        await route(p, f.hash); await f.fill(p); await changeElsewhere();
        await p.evaluate(([sel, place]) => {
          const r = document.querySelector(sel).getBoundingClientRect(), head = document.querySelector('.tp-head'), under = getComputedStyle(head).position === 'sticky' ? head.getBoundingClientRect().height : 0;
          window.scrollBy(0, place === 'top' ? r.top - under - 4 : r.bottom - innerHeight + 4);
        }, [f.button, place]);
        await p.click(f.button); await refused(p, 'stale_version');
        const r = await refusalSeen(p, f.box, f.button);
        if (!(r.inView && r.same && r.announced === 1)) seen.push(width + ' px, ' + f.what + ', button at the ' + place); else seen.push('');
      }
      const bad = seen.filter(Boolean);
      check('The message is in view and uncovered with the button at the top or the foot of the screen, on every form at 1360 and 390 px' + (bad.length ? ': ' + bad.join('; ') : ''), bad.length === 0 && seen.length === 20);
      return seen.length + ' refusals, each in view and uncovered';
    }, {after: goHome});
    await step(phoneQ, 'At 1360 and at 390 px, open the settings address of Noor\'s playlist "After school", type a name and scroll to Save; meanwhile the separate session removes Noor from the plan, and her playlist with her. Click Save.',
      'The playlist is Not found; the message that nothing was changed is on the screen, uncovered, and announced once.', async () => {
      const seen = [];
      for (const [p] of SIZES) { await route(p, '#/playlist/pl-noor-after-school/settings'); await p.fill(PF + ' input[name=name]', 'After hours'); await p.locator('[data-action=save-playlist]').scrollIntoViewIfNeeded(); }
      await qv.write('tidepool.members.remove', {id: 'mem-noor'});
      for (const [p, width] of SIZES) {
        await p.click('[data-action=save-playlist]');
        await p.waitForFunction(() => document.querySelector('[data-not-found]') && /no longer in Tidepool/.test(document.querySelector('#status').textContent)); await settled(p);
        seen.push({width, ...await refusalSeen(p, '#status', '#status')});
      }
      check('With the record gone, the message on the status line is in view and uncovered at 1360 and 390 px, and announced once', seen.every(x => x.inView && x.announced === 1 && x.said === 'Something changed elsewhere and this item is no longer in Tidepool. Nothing was changed.'));
      return seen.map(x => x.width + ' px: in view').join('; ') + '; "' + seen[1].said + '"';
    });

    // Refusals of ordinary buttons. The change elsewhere is made once the page's write is on its way, so the 3 s check
    // can never redraw the page first and let the write through.
    const isWrite = r => { try { return r.postDataJSON().arguments?.expected_version !== undefined; } catch { return false; } };
    const staleNext = async p => {
      let done = false;
      const handler = async r => { if (!done && isWrite(r.request())) { done = true; await changeElsewhere(); } await r.fallback(); };
      await p.route('**/api/call', handler);
      return () => p.unroute('**/api/call', handler);
    };
    const choose = action => p => p.click('dialog[open] [data-action="' + action + '"]');
    const markPlayed = p => p.click('dialog[open] [data-action=mark-played], dialog[open] [data-action=mark-unplayed]');
    const ok = async p => { await p.waitForSelector('dialog[open] [data-action=dialog-ok]'); await p.click('dialog[open] [data-action=dialog-ok]'); };
    const device = async p => { await p.waitForSelector('dialog[open] [data-device="' + PHONE_ID + '"]'); await p.click('dialog[open] [data-device="' + PHONE_ID + '"]'); };
    const BUTTONS = [
      {what: 'Move down', hash: '#/upnext', button: '[data-row-menu]', at: 3, then: [choose('down')]},
      {what: 'Remove from Up Next', hash: '#/upnext', button: '[data-row-menu]', at: 4, then: [choose('unqueue')]},
      {what: 'Mark as Played or Unplayed', hash: '#/show/show-kettletheory', button: '[data-episode-menu]', at: 8, then: [markPlayed]},
      {what: 'Download', hash: '#/show/show-kettletheory', button: '[data-episode-menu]', at: 9, then: [choose('download'), device]},
      {what: 'Follow', hash: '#/show/show-loudlibrary', button: '[data-toggle=follow]', at: 0, then: []},
      {what: 'Remove download', hash: '#/downloads', button: '[data-action=remove-download]', at: 8, then: [ok]},
      {what: 'Add to a playlist', hash: '#/playlist/pl-priya-focus', button: '[data-action=add-track]', at: 2, then: [], open: async p => { await p.fill('[data-section=find] input', 'love'); await click(p, '[data-action=find-songs]'); }}];
    // Puts a control right at the top of the screen, below a header that stays there, or at its foot.
    const place = (p, sel, at, where) => p.evaluate(([sel, at, where]) => {
      const r = document.querySelectorAll(sel)[at].getBoundingClientRect(), head = document.querySelector('.tp-head'), under = getComputedStyle(head).position === 'sticky' ? head.getBoundingClientRect().height : 0;
      window.scrollBy(0, where === 'top' ? r.top - under - 4 : r.bottom - innerHeight + 4);
    }, [sel, at, where]);
    const uncovered = (p, sel, at) => p.evaluate(([sel, at]) => { const x = document.querySelectorAll(sel)[at], r = x?.getBoundingClientRect(); return !!r && r.top >= 0 && r.bottom < innerHeight + 1 && x.contains(document.elementFromPoint(r.x + r.width / 2, r.y + 3)) && x.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 3)); }, [sel, at]);
    // Every message on the page: the status line and the forms' lines, with where each is seen. One message shown in two
    // places in the same words counts once.
    const messages = p => p.evaluate(() => {
      const all = [...document.querySelectorAll('#status, .inline-error')].filter(x => x.textContent.trim() && !x.hidden && !/^Up to date\.$/.test(x.textContent.trim())).map(x => {
        const r = x.getBoundingClientRect(), hit = y => x.contains(document.elementFromPoint(r.x + r.width / 2, y)), onScreen = r.bottom > 0 && r.top < innerHeight;
        return {text: x.textContent.trim(), onScreen, clear: r.top >= 0 && r.bottom <= innerHeight && hit(r.y + 4) && hit(r.bottom - 4)};
      });
      return {clear: [...new Set(all.filter(x => x.clear).map(x => x.text))], onScreen: [...new Set(all.filter(x => x.onScreen).map(x => x.text))], all: [...new Set(all.map(x => x.text))]};
    });
    const refuseButton = async (p, b, where) => {
      const stop = await staleNext(p);
      await place(p, b.button, b.at, where);
      await p.locator(b.button).nth(b.at).click();
      for (const go of b.then) await go(p);
      await refused(p, 'stale_version'); await stop();
    };
    await step(phoneQ, 'At 1360 and at 390 px, scroll down so that a button is at the top, then at the foot of the screen, and use it while the separate session changes something: Move down and Remove from Up Next, Mark as Played (or Unplayed) and Download on a show\'s episode, Follow, Remove on Downloads, and Add on a playlist. Scroll on by half a screen after each.',
      'Each refusal is on the screen, uncovered and announced once, does not cover the button used, and stays while the page is scrolled.', async () => {
      const seen = [];
      for (const [p, width] of SIZES) for (const b of BUTTONS) for (const where of ['top', 'foot']) {
        // By way of Home, so no message of the case before is left on the page.
        await route(p, '#/home'); await route(p, b.hash); if (b.open) await b.open(p);
        await refuseButton(p, b, where);
        const r = await refusalSeen(p, '#status', '#status'), clear = await uncovered(p, b.button, b.at), back = await p.evaluate(([sel, at]) => document.activeElement === document.querySelectorAll(sel)[at], [b.button, b.at]);
        await p.evaluate(() => window.scrollBy(0, innerHeight / 2));
        const later = await refusalSeen(p, '#status', '#status');
        seen.push({name: width + ' px, ' + b.what + ', ' + where, view: r.inView && /^Something changed since this page was loaded /.test(r.said), clear, once: r.announced === 1, back, stays: later.inView, wide: r.wide});
      }
      const bad = k => { const x = seen.filter(s => !s[k]).map(s => s.name); return x.length ? ': ' + x.join('; ') : ''; };
      check('A refused ordinary button shows its message on the screen, uncovered, at 1360 and 390 px, and it stays while the page is scrolled' + bad('view') + bad('stays'), seen.length === 28 && seen.every(x => x.view && x.stays && x.wide));
      check('The message does not cover the button used' + bad('clear'), seen.every(x => x.clear));
      check('After the refusal the focus is on the button used' + bad('back'), seen.every(x => x.back));
      check('The refusal of an ordinary button is announced once' + bad('once'), seen.every(x => x.once));
      return seen.length + ' refusals, each in view, uncovered and still there after scrolling';
    });
    await step(phoneQ, 'At 1360 and at 390 px, have Move down refused with the page scrolled; then the separate session changes something else and nothing is touched until the page has read it.',
      'The refusal stays on the screen while the page redraws itself.', async () => {
      const seen = [];
      for (const [p, width] of SIZES) {
        await route(p, '#/home'); await route(p, '#/upnext'); await refuseButton(p, BUTTONS[0], 'top');
        const syncs = Number(await p.evaluate(() => document.querySelector('#app').dataset.syncs || 0)), before = await text(p, '#status');
        await p.evaluate(() => document.activeElement?.blur()); await changeElsewhere();
        await p.waitForFunction(n => Number(document.querySelector('#app').dataset.syncs || 0) > n, syncs);
        const r = await refusalSeen(p, '#status', '#status');
        seen.push({width, stays: r.inView && r.said === before});
      }
      check('A refusal held on the screen stays through the 3 s check\'s own redraw', seen.every(x => x.stays));
      return seen.map(x => x.width + ' px: still there').join('; ');
    });
    await step(phoneQ, 'At 1360 and at 390 px, use Follow with nothing changed elsewhere, then scroll down.', 'The page says what was done on the status line, which stays in view at both widths and does not cover the button; the next page takes it away.', async () => {
      const seen = [];
      for (const [p, width] of SIZES) {
        await route(p, '#/show/show-loudlibrary'); await click(p, '[data-toggle=follow]');
        const said = await text(p, '#status'), atOnce = (await refusalSeen(p, '#status', '#status')).inView, clear = await clearOfStatus(p, '[data-toggle=follow]');
        await p.evaluate(() => window.scrollBy(0, innerHeight / 2));
        const stays = (await refusalSeen(p, '#status', '#status')).inView && (await text(p, '#status')) === said;
        await route(p, '#/upnext');
        seen.push({width, said, atOnce, clear, stays, gone: (await text(p, '#status')) === 'Up to date.' && !(await p.evaluate(() => 'pinned' in document.querySelector('#status').dataset))});
        await qv.write('tidepool.follows.remove', {id: PRIYA, show_id: 'show-loudlibrary'});
      }
      check('A message of success stays in view at both widths, clear of the button used, and gives way to the next message ' + JSON.stringify(seen), seen.length === 2 && seen.every(x => /Loud|follow/i.test(x.said) && x.atOnce && x.clear && x.stays && x.gone));
      return seen.map(x => x.width + ' px: "' + x.said + '"').join('; ');
    });
    // One read of the page refused, for a page whose only write is its form: the refusal is on the status line alone.
    const refuseRead = async p => {
      let done = false;
      const handler = async r => { if (!done && r.request().postDataJSON()?.name === 'tidepool.family.get') { done = true; return r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({error: {code: 'invalid_arguments', message: 'refused for this step'}})}); } return r.fallback(); };
      await p.route('**/api/call', handler);
      await p.evaluate(() => document.querySelector('[data-action=refresh]').click());
      await p.waitForSelector('#status[data-error=true]'); await settled(p); await p.unroute('**/api/call', handler);
    };
    const episode = {hash: '#/episode/ep-fieldnotes-112', button: '.action-row [data-action=mark-played], .action-row [data-action=mark-unplayed]', at: 0, then: []};
    const CHECKS = [
      {what: 'no name', hash: '#/playlist-new', refuse: refuseRead, go: async p => { await p.fill(PF + ' input[name=name]', ' '); await p.click('[data-action=create-playlist-submit]'); }, says: /^Give the playlist a name\.$/},
      {what: 'a name at its limit', hash: '#/playlist-new', refuse: refuseRead, go: p => p.fill(PF + ' input[name=name]', 'n'.repeat(100)), says: /^A playlist name can be at most 100 characters\.$/},
      {what: 'details unchanged', hash: '#/playlist/pl-priya-focus/settings', refuse: refuseRead, go: p => p.click('[data-action=save-playlist]'), says: /^Nothing has changed\.$/},
      {what: 'a bad position', hash: episode.hash, refuse: p => refuseButton(p, episode, 'top'), go: async p => { await p.fill('[data-form=resume] input[name=position]', 'soon'); await p.click('[data-action=set-position]'); }, says: /^Enter a time such as 31:10/},
      {what: 'a position of 0:00', hash: episode.hash, refuse: p => refuseButton(p, episode, 'top'), go: async p => { await p.fill('[data-form=resume] input[name=position]', '0:00'); await p.click('[data-action=set-position]'); }, says: /^Enter a time after 0:00/},
      {what: 'nobody chosen', hash: '#/family', refuse: p => refuseButton(p, {button: '[data-action=remove-member]', at: 0, then: [ok]}, 'top'), go: async p => { await p.selectOption('[data-form=invite] select[name=person]', ''); await p.click('[data-action=invite]'); }, says: /^Choose who to invite\.$/},
      {what: 'show settings unchanged', hash: '#/show/show-harborhours', refuse: p => refuseButton(p, {button: '[data-episode-menu]', at: 6, then: [markPlayed]}, 'top'), go: p => p.click('[data-action=save-follow-settings]'), says: /^Nothing has changed\.$/},
      {what: 'a search at its limit', hash: '#/playlist/pl-priya-focus', refuse: refuseRead, go: p => p.fill('[data-section=find] input', 'q'.repeat(200)), says: /200 characters/},
      {what: 'Unfollow cancelled', hash: '#/show/show-harborhours', refuse: p => refuseButton(p, {button: '[data-episode-menu]', at: 6, then: [markPlayed]}, 'top'), go: async p => { await p.click('[data-toggle=follow]'); await p.click('dialog[open] [data-action=dialog-cancel]'); }, says: /^You still follow /},
      {what: 'a successful Move down', hash: '#/upnext', refuse: p => refuseButton(p, {button: '[data-row-menu]', at: 3, then: [choose('down')]}, 'top'), go: p => act(p, async () => { await p.locator('[data-row-menu]').nth(3).click(); await p.click('dialog[open] [data-action=down]'); }), says: /^(?!Something changed)(?!Saving)./},
      {what: 'a refused form after a refused button', hash: episode.hash, refuse: p => refuseButton(p, episode, 'top'), go: async p => { const stop = await staleNext(p); await p.fill('[data-form=resume] input[name=position]', '8:20'); await p.click('[data-action=set-position]'); await p.waitForFunction(() => /still in the form/.test(document.querySelector('[data-progress] .inline-error')?.textContent || '')); await settled(p); await stop(); }, says: /still in the form/}];
    await step(phoneQ, 'At 1360 and at 390 px, have a button or a read refused so that its message is held on the screen, then run into each of the page\'s own checks (no name, a name and a search at their limit, nothing changed, a position it cannot read, 0:00, nobody chosen), cancel a confirmation, move an episode down, and have a form refused.',
      'Each time exactly one message is on the screen, uncovered: the newest. A change refused before it stays named in the list of changes not saved.', async () => {
      const bad = [], held = [];
      for (const [p, width] of SIZES) for (const c of CHECKS) {
        await untouched(p, c.hash); await c.refuse(p);
        await p.evaluate(() => window.scrollBy(0, 200));
        const old = await messages(p); held.push(old.clear.length === 1);
        await c.go(p); await settled(p);
        const m = await messages(p), named = await p.evaluate(() => document.querySelector('[data-refusals]').innerText);
        // A read that was refused is no change; the Move down that succeeds is the one refused before, made again.
        if (c.refuse !== refuseRead && c.what !== 'a successful Move down' && !/not saved\./.test(named)) bad.push(width + ' px, ' + c.what + ': the refused change is not named');
        if (!(old.clear.length === 1 && m.clear.length === 1 && c.says.test(m.clear[0]) && m.onScreen.length === 1 && m.all.length === 1)) bad.push(width + ' px, ' + c.what + ' ' + JSON.stringify([old.clear, m]));
      }
      check('After a refusal held on the screen, a newer message is the only one, in view and uncovered, at 1360 and 390 px' + (bad.length ? ': ' + bad.join('; ') : ''), bad.length === 0 && held.length === 22);
      return held.length + ' cases, one message each';
    }, {after: goHome});

    // What the page does by itself leaves a message alone. checks() waits until the 3 s check has read Tidepool n more times
    // and any redraw has finished.
    const checks = async (p, n = 2) => { for (let i = 0; i < n; i++) await p.waitForResponse(r => { try { return r.request().postDataJSON()?.name === 'tidepool.family.get'; } catch { return false; } }); await p.waitForTimeout(400); await settled(p); };
    const spot = (p, sel) => p.evaluate(sel => { const x = [...document.querySelectorAll(sel)].find(x => x.textContent.trim() && !x.hidden), r = x?.getBoundingClientRect(); return {text: x?.textContent.trim() || '', top: r ? Math.round(r.top) : null, scroll: Math.round(scrollY), seen: !!r && r.top >= 0 && r.bottom <= innerHeight && x.contains(document.elementFromPoint(r.x + r.width / 2, r.y + 4)) && x.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 4))}; }, sel);
    const kept = (x, y) => y.text === x.text && x.text !== '' && x.seen && y.seen && Math.abs(y.top - x.top) <= 1;
    const refuseTool = async (p, tool, go) => {
      let done = false;
      const handler = async r => { if (!done && r.request().postDataJSON()?.name === 'tidepool.' + tool) { done = true; return r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({error: {code: 'invalid_arguments', message: 'refused for this step'}})}); } return r.fallback(); };
      await p.route('**/api/call', handler); await go(); await settled(p); await p.unroute('**/api/call', handler);
    };
    // Every call fails for more than three of the page's checks.
    const cutOff = async p => { p.expected.push(/ERR_CONNECTION_RESET/); await p.route('**/api/call', r => r.abort('connectionreset')); await p.waitForFunction(() => document.querySelector('#app').dataset.sync === 'failed'); await p.waitForTimeout(3500); };
    const blur = p => p.evaluate(() => document.activeElement?.blur());
    const OWN = [
      {what: 'show settings unchanged', hash: '#/show/show-harborhours', line: '[data-follow-settings] .inline-error', go: p => p.click('[data-action=save-follow-settings]')},
      {what: 'details unchanged', hash: '#/playlist/pl-priya-focus/settings', line: PF + ' .inline-error', go: p => p.click('[data-action=save-playlist]')},
      {what: 'nobody chosen', hash: '#/family', line: '[data-section=invite] .inline-error', go: p => p.click('[data-action=invite]')},
      {what: 'a refused form with nothing left to put back', hash: '#/playlist/pl-priya-focus/settings', line: PF + ' .inline-error', go: async (p, width) => {
        await p.fill(PF + ' textarea[name=description]', 'Typed here'); await qv.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: 'pl-priya-focus', patch: {description: 'Set elsewhere ' + width}});
        await p.click('[data-action=save-playlist]'); await refused(p, 'stale_version'); }},
      {what: 'a song search refused', hash: '#/playlist/pl-priya-focus', line: '[data-section=find] .inline-error', go: async p => { await p.fill('[data-section=find] input', 'love'); await refuseTool(p, 'catalog.search', () => act(p, () => p.click('[data-action=find-songs]'))); }},
      {what: 'a history filter refused', hash: '#/history', line: '[data-code=filter_refused]', go: async p => { await p.selectOption('[aria-label="History filters"] select[name=item_type]', 'episode'); await refuseTool(p, 'history.list', () => act(p, () => p.click('[data-action=filter-history]'))); }}];
    await step(phoneQ, 'At 1360 and at 390 px, run into a form\'s own checks (nothing changed, nobody chosen), a form refused with nothing left to put back, a refused song search and a refused history filter; then the separate session makes two more changes and nothing is touched for two checks after each.',
      'Each message stays where it is, word for word, and the page is not scrolled.', async () => {
      const bad = [];
      for (const [p, width] of SIZES) for (const c of OWN) {
        await untouched(p, c.hash); await c.go(p, width); await settled(p); await blur(p);
        await p.locator(c.line).filter({hasText: /\S/}).first().scrollIntoViewIfNeeded();
        const x = await spot(p, c.line);
        await changeElsewhere(); await checks(p); await changeElsewhere(); await checks(p);
        const y = await spot(p, c.line);
        if (!kept(x, y)) bad.push(width + ' px, ' + c.what + ' ' + JSON.stringify([x, y]));
      }
      check('A message in the page stays in view, in the same words and place, through changes made elsewhere' + (bad.length ? ': ' + bad.join('; ') : ''), bad.length === 0);
      return SIZES.length * OWN.length + ' messages, each still there';
    });
    await step(phoneQ, 'At 1360 and at 390 px, have Move down refused; the separate session then takes the first two episodes out of Up Next; next, type in the header search without sending it; then the page\'s checks fail three times.',
      'The refusal stays on the screen through all of it, and the button used stays in sight.', async () => {
      const seen = [];
      for (const [p, width] of SIZES) {
        await route(p, '#/home'); await route(p, '#/upnext');
        const b = {button: '[data-row-menu]', at: 3, then: [choose('down')]};
        await refuseButton(p, b, 'top');
        const name = await p.locator(b.button).nth(b.at).getAttribute('aria-label'), x = await spot(p, '#status');
        const q = await qv.agent.call('tidepool.upnext.get', {id: PRIYA}), ids = q.entries.map(e => e.episode_id);
        await qv.write('tidepool.upnext.set', {id: PRIYA, episode_ids: ids.slice(2), expected_list_version: q.list_version});
        await p.waitForFunction(n => document.querySelectorAll('[data-row-menu]').length === n, ids.length - 2); await settled(p); await p.waitForTimeout(300);
        const y = await spot(p, '#status'), at = await p.locator(b.button).evaluateAll((xs, n) => xs.findIndex(e => e.getAttribute('aria-label') === n), name), sight = await uncovered(p, b.button, at);
        await p.evaluate(() => document.querySelector('.tp-search input').focus({preventScroll: true})); await p.keyboard.type('moon'); const typed = await spot(p, '#status');
        await p.evaluate(() => { document.querySelector('.tp-search input').value = ''; document.activeElement.blur(); });
        await cutOff(p); const z = await spot(p, '#status'); await p.unroute('**/api/call');
        seen.push({width, redraw: x.seen && y.seen && x.text === y.text, sight, typed: typed.text === x.text, failed: z.seen && z.text === x.text});
        const now = await qv.agent.call('tidepool.upnext.get', {id: PRIYA});
        await qv.write('tidepool.upnext.set', {id: PRIYA, episode_ids: ids, expected_list_version: now.list_version});
      }
      check('A refused button\'s message stays through a redraw, typing in the search box and failed checks ' + JSON.stringify(seen), seen.every(x => x.redraw && x.typed && x.failed));
      check('The button a refusal answers stays in sight when the list above it gets shorter', seen.every(x => x.sight));
      return seen.map(x => x.width + ' px: still there').join('; ');
    });
    await step(phoneQ, 'At 1360 and at 390 px, scroll down Downloads and have one Remove refused; then the separate session removes the two downloads just above it.',
      'The page redraws itself; the refusal and the button it answers stay where they are.', async () => {
      const seen = [], sel = '[data-action=remove-download]';
      const place3 = (p, id) => p.evaluate(([sel, id]) => { const x = document.querySelector('[data-download-id="' + id + '"] ' + sel); return x ? Math.round(x.getBoundingClientRect().top) : null; }, [sel, id]);
      for (const [p, width] of SIZES) {
        await route(p, '#/home'); await route(p, '#/downloads');
        const ids = await p.locator(sel).evaluateAll(xs => xs.map(x => x.closest('[data-download-id]').dataset.downloadId));
        await refuseButton(p, {button: sel, at: 9, then: [ok]}, 'top');
        const before = await place3(p, ids[9]), x = await spot(p, '#status');
        for (const id of ids.slice(7, 9)) await qv.write('tidepool.downloads.remove', {id: PRIYA, download_id: id});
        await p.waitForFunction(([sel, n]) => document.querySelectorAll(sel).length === n, [sel, ids.length - 2]); await settled(p); await p.waitForTimeout(300);
        const after = await place3(p, ids[9]), y = await spot(p, '#status');
        seen.push({width, before, after, ok: x.seen && y.seen && x.text === y.text && after !== null && Math.abs(after - before) <= 2});
      }
      check('The button a refusal answers stays in sight when rows above it go ' + JSON.stringify(seen), seen.every(x => x.ok));
      return seen.map(x => x.width + ' px: at ' + x.before + ' px, then ' + x.after).join('; ');
    });
    await step(phoneQ, 'At 1360 and at 390 px, open Create playlist, type 100 characters into the name, then a word into the description.', 'The note about the name\'s limit stays until the name is changed.', async () => {
      const seen = [];
      for (const [p, width] of SIZES) {
        await route(p, '#/home'); await route(p, '#/playlist-new'); await p.fill(PF + ' input[name=name]', 'n'.repeat(100));
        await p.locator(PF + ' textarea[name=description]').pressSequentially('Slow');
        const during = (await spot(p, PF + ' .inline-error')).text;
        await p.fill(PF + ' input[name=name]', 'Short'); seen.push({width, during, after: (await spot(p, PF + ' .inline-error')).text});
      }
      check('Typing in the description leaves the note about the name; shortening the name takes it away', seen.every(x => /at most 100 characters/.test(x.during) && x.after === ''));
      return seen.map(x => x.width + ' px: "' + x.during + '"').join('; ');
    });
    await step(phoneQ, 'At 1360 and at 390 px, open "Add to playlist" for a song. The separate session adds or removes that song on Family car songs, renames Saturday mornings and makes a new playlist; then choose Focus. Open "Add to playlist" again. (Tidepool has no tool that deletes a playlist.)',
      'The chooser closes, the refusal is on the screen and nothing is added; opened again, it shows the playlists, names and counts Tidepool has.', async () => {
      const seen = [];
      const chooser = async p => { await p.locator('[data-track-menu]').first().click(); await p.click('dialog[open] [data-action=add-to-playlist]'); await p.waitForSelector('dialog[open] [data-playlist-choice]'); };
      const lists = async () => (await qv.agent.call('tidepool.playlists.list', {id: PRIYA})).playlists;
      for (const [p, width] of SIZES) {
        await route(p, '#/home'); await route(p, '#/search/HAIM'); await chooser(p);
        const track = await p.locator('[data-track-menu]').first().getAttribute('data-track-menu'), car = await playlist(qv, 'pl-family-car'), focus = (await playlist(qv, 'pl-priya-focus')).tracks.length;
        await qv.write('tidepool.playlists.update_tracks', {id: PRIYA, playlist_id: 'pl-family-car', operations: [{op: car.tracks.some(x => x.track_id === track) ? 'remove' : 'add', track_id: track}], expected_track_version: car.track_version});
        await qv.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: 'pl-priya-saturdays', patch: {name: 'Weekend ' + width}});
        await qv.write('tidepool.playlists.create', {id: PRIYA, name: 'Made elsewhere ' + width, visibility: 'private'});
        await p.click('dialog[open] [data-playlist-choice=pl-priya-focus]'); await refused(p, 'stale_version');
        const closed = await p.locator('dialog[open]').count() === 0, said = await spot(p, '#status'), added = (await playlist(qv, 'pl-priya-focus')).tracks.length - focus;
        await chooser(p);
        const shown = await p.locator('dialog[open] [data-playlist-choice]').evaluateAll(xs => xs.map(x => [x.dataset.playlistChoice, x.querySelector('strong').textContent, parseInt(x.querySelector('small').textContent, 10)].join('|')));
        const want = (await lists()).filter(x => ['owner', 'collaborator'].includes(x.your_role)).map(x => [x.playlist_id, x.name, x.track_count].join('|'));
        await p.keyboard.press('Escape');
        seen.push({width, ok: closed && said.seen && added === 0 && same([...shown].sort(), [...want].sort()), n: shown.length});
      }
      check('"Add to playlist" closes on a refusal and shows the current playlists, names and counts when opened again', seen.every(x => x.ok));
      return seen.map(x => x.width + ' px: ' + x.n + ' playlists, as in Tidepool').join('; ');
    });
    await step(phoneQ, 'At 1360 and at 390 px, open Create playlist, choose Collaborative and tick the first person offered; the separate session removes that person from the plan. Click Refresh and scroll down; then the session changes something else, and after that the page\'s checks fail.',
      'The note that the person was left out stays on the screen.', async () => {
      const seen = [];
      for (const [p] of SIZES) { await route(p, '#/home'); await route(p, '#/playlist-new'); await p.check(PF + ' input[name=visibility][value=collaborative]'); await p.locator(PF + ' input[name=collaborators]').first().check(); }
      const gone = await pageQ.locator(PF + ' input[name=collaborators]').first().inputValue();
      await qv.write('tidepool.members.remove', {id: gone});
      for (const [p, width] of SIZES) {
        await refreshPage(p); await p.evaluate(() => { document.activeElement?.blur(); window.scrollBy(0, 300); });
        const x = await spot(p, '#status'); await changeElsewhere(); await checks(p); const y = await spot(p, '#status');
        await cutOff(p); const z = await spot(p, '#status'); await p.unroute('**/api/call');
        seen.push({width, ok: /^\w.* can no longer be chosen here and was left out\./.test(x.text) && kept(x, y) && kept(x, z), x, y, z});
      }
      check('The note naming a choice left out stays in view through a change elsewhere and failed checks ' + JSON.stringify(seen), seen.every(x => x.ok));
      return '"' + seen[0].x.text + '", still there at both widths';
    }, {after: goHome});

    const kaiMarks = await host('browser-tidepool-marks', {account: 'kai'});
    const pageM = await open(kaiMarks);
    await step(pageM, 'Signed in as Kai, whose explicit filter is on, at 390 and at 1360 px: search for "Kendrick" and open "After school"; Infra removes the albums "GNX" and "Short n’ Sweet"; open "GNX", Sabrina Carpenter\'s page, Saved tracks and "After school". Then, as Priya, open Home, Your Library\'s albums and podcasts, a show, Sabrina Carpenter\'s page, "Saturday mornings", Saved tracks, Up Next, History and Downloads.',
      'Every "Unavailable", "Removed", "Skipped for you", "Filtered for you" and "Clean version" is whole and readable, also two on one row and beside a long artist name, which gives way with "…"; each row keeps its length and its menu, and no page scrolls sideways.', async () => {
      const SIZE = [[390, 844], [1360, 900]], seen = [];
      const look = async (p, width, hash) => {
        await route(p, hash);
        await p.evaluate(() => { const d = document.querySelector('[data-removed-downloads]'); if (d) d.open = true; });
        const marks = await p.evaluate(MARKS);
        const x = await p.evaluate(() => ({wide: document.documentElement.scrollWidth > innerWidth, badges: [...document.querySelectorAll('.session > .tag')].map(t => t.getBoundingClientRect().width / t.parentElement.getBoundingClientRect().width),
          rows: [...document.querySelectorAll('table.tracks tbody tr')].every(r => [r.querySelector('.dur, .dur-inline'), r.querySelector('.menu-btn')].every(c => { const b = c?.getBoundingClientRect(); return b && b.width > 0 && b.left >= 0 && b.right <= innerWidth; }))}));
        seen.push({width, hash, marks, ...x});
      };
      const kai = async hashes => { for (const [width, height] of SIZE) { await pageM.setViewportSize({width, height}); for (const h of hashes) await look(pageM, width, h); } };
      await kai(['#/search/Kendrick', '#/playlist/pl-noor-after-school']);
      for (const [i, album] of ['alb-32cb822c', 'alb-tamsin-1'].entries()) await kaiMarks.apply({event_id: 'browser-marks-' + album, at: '2026-11-25T12:0' + (i + 5) + ':00-08:00', operation: 'catalog.update', payload: {item_type: 'album', item_id: album, availability: 'removed'}});
      await kai(['#/album/alb-32cb822c', '#/artist/art-tamsin', '#/saved', '#/playlist/pl-noor-after-school']);
      for (const [p, width] of SIZES) for (const h of ['#/home', '#/library/albums', '#/library/podcasts', '#/show/show-harborhours', '#/artist/art-tamsin', '#/playlist/pl-priya-saturdays', '#/saved', '#/upnext', '#/history', '#/downloads']) await look(p, width, h);
      const all = seen.flatMap(x => x.marks.map(m => ({...m, width: x.width, hash: x.hash}))), bad = all.filter(m => m.cut || m.contrast < 4.5);
      const texts = w => new Set(all.filter(m => m.width === w).map(m => m.text));
      check('At 390 and 1360 px both, every kind of mark was on the pages looked at', SIZE.every(([w]) => ['Unavailable', 'Removed', 'Skipped for you', 'Filtered for you', 'Clean version'].every(t => texts(w).has(t))));
      // "dodger blue" is by Kendrick Lamar feat. Wallie the Sensei, Siete7x, Roddy Ricch, and is explicit.
      check('A song with a long artist name carries both of its marks at each width', SIZE.every(([w]) => same(all.filter(m => m.width === w && m.hash === '#/album/alb-32cb822c' && m.track === 'tr-32cb822c-08').map(m => m.text), ['Filtered for you', 'Unavailable'])));
      check('Each of the ' + all.length + ' marks is whole, not cut or replaced by "…", with a contrast of 4.5:1 or more as drawn ' + JSON.stringify(bad.slice(0, 5)), bad.length === 0);
      check('Every song row keeps its length and its menu on the screen, and no page scrolls sideways', seen.every(x => x.rows && !x.wide));
      const badges = seen.filter(x => x.hash === '#/history').map(x => x.badges);
      check('The Episode and Song badges on History are as wide as their word at both widths, not as the card', badges.length === 2 && badges.every(b => b.length > 0 && b.every(w => w < 0.4)));
      await pageM.setViewportSize(PHONE); await route(pageM, '#/album/alb-32cb822c');
      await pageM.locator('table.tracks').evaluate(x => x.scrollIntoView());
      return all.length + ' marks on ' + seen.length + ' pages, none cut; lowest contrast ' + Math.min(...all.map(m => m.contrast));
    }, {after: goHome});

    // ================= Run L: answers that never arrive; places, drafts, messages, focus and second presses =================
    sequence('lost-answers', 'Lost answers settled with the same request; Back to the same place; typed text kept; messages in view; the focus after a redraw; a second press', null);
    const lv = await host('browser-tidepool-answers');
    const pageL = await open(lv), phoneL = await open(lv, PHONE);
    const BOTH = [[pageL, 1360], [phoneL, 390]];
    for (const [p] of BOTH) p.expected.push(/ERR_CONNECTION_RESET|Failed to load resource/);
    const homeL = async () => { for (const [p] of BOTH) await route(p, '#/home'); };
    // Loses the answers of a tool's calls numbered in lost (from 0); applied: Tidepool gets the request first. Lists every write sent.
    const lose = async (p, tool, lost, applied = true) => {
      const sent = []; let n = 0;
      await p.route('**/api/call', async r => {
        const d = r.request().postDataJSON();
        if (d.name !== tool) return r.fallback();
        const x = {id: d.arguments.request_id, version: d.arguments.expected_version.revision}; sent.push(x);
        if (lost.includes(n++)) { if (applied) await reaches(r); return r.abort('connectionreset'); }
        const a = await r.fetch(), body = await a.json(); Object.assign(x, {status: body.status, duplicate: !!body.duplicate}); return r.fulfill({response: a});
      });
      return sent;
    };
    const again = p => p.unroute('**/api/call');
    const FOCUS = 'pl-priya-focus', EDIT = 'tidepool.playlists.update_tracks', CREATE = 'tidepool.playlists.create';
    const order = async () => (await playlist(lv, FOCUS)).tracks.map(t => t.track_id), swapped = b => [b[1], b[0], ...b.slice(2)];
    const moveDown = async (p, id) => { await p.click('[data-track-menu="' + id + '"]'); await p.waitForSelector('dialog[open] [data-action=move-down]'); await p.click('dialog[open] [data-action=move-down]'); };
    const oneRequest = xs => new Set(xs.map(x => x.id)).size === 1 && new Set(xs.map(x => x.version)).size === 1;
    const named = async () => (await lv.agent.call('tidepool.playlists.list', {id: PRIYA})).playlists.map(x => x.name);
    await step(pageL, 'On "Focus" choose Move down for the first song; Tidepool moves it and the answer is lost. Wait past the page\'s next check.', 'The page sends the same request once more and says the song was moved, once; it moved one place, not two.', async () => {
      await route(pageL, '#/playlist/' + FOCUS);
      const b = await order(), sent = await lose(pageL, EDIT, [0]);
      await moveDown(pageL, b[0]); await statusIs(pageL, 'saved, once'); await pageL.waitForTimeout(3500);
      const said = await text(pageL, '#status'); await again(pageL);
      check('A move whose answer was lost is applied once, asked about with the same request, and said to be saved', same(await order(), swapped(b)) && sent.length === 2 && oneRequest(sent) && sent[1].duplicate && /^Moved/.test(said) && !/Try again/.test(said));
      return 'Status "' + said + '"';
    });
    await step(pageL, 'Move the first song down again; this time the request never reaches Tidepool. Wait past the next check, then choose Move down again.', 'The page says that nothing has been changed so far; the second try sends the same request, and the song moves once.', async () => {
      const b = await order(), sent = await lose(pageL, EDIT, [0], false);
      await moveDown(pageL, b[0]); await refused(pageL, 'connection_lost');
      const said = await text(pageL, '#status'), kept = same(await order(), b);
      await pageL.waitForTimeout(3500); await moveDown(pageL, b[0]); await statusIs(pageL, 'Moved'); await again(pageL);
      check('A move that never arrived is said to have changed nothing, and trying again sends the same request', kept && /Nothing has been changed so far/.test(said) && sent.length === 2 && oneRequest(sent) && same(await order(), swapped(b)));
      return 'First "' + said + '", then "' + await text(pageL, '#status') + '"';
    });
    await step(pageL, 'Move the first song down; the request never arrives, and then the assistant marks an episode as played.', 'The page asks with the same request, finds that the move was not made, says so and shows the current state.', async () => {
      const b = await order(), sent = await lose(pageL, EDIT, [0], false);
      await moveDown(pageL, b[0]); await refused(pageL, 'connection_lost');
      await lv.write('tidepool.progress.set', {id: PRIYA, episode_id: 'ep-kettletheory-053', state: 'played'});
      await refused(pageL, 'stale_version'); await again(pageL);
      const said = await text(pageL, '#status');
      check('A move that was not made before something else changed is said not to be saved', same(await order(), b) && sent.length === 2 && oneRequest(sent) && sent[1].status === 'stale_version' && /your change was not saved/.test(said));
      return 'Status "' + said + '"';
    });
    await step(pageL, 'Move the first song down; both the answer and the answer to the question about it are lost. Do nothing, then the same with Refresh.', 'The page says it is not known yet, never "Up to date."; its next check, or Refresh, settles it with the same request.', async () => {
      const seen = [];
      for (const refresh of [false, true]) {
        const b = await order(), sent = await lose(pageL, EDIT, [0, 1]);
        await moveDown(pageL, b[0]); await refused(pageL, 'not_known');
        const said = await text(pageL, '#status'), log = await watchStatus(pageL);
        // The request is kept in the tab's storage, so nothing would be lost by a reload and the browser asks nothing.
        const asks = await pageL.evaluate(() => !window.dispatchEvent(new Event('beforeunload', {cancelable: true})));
        if (refresh) await pageL.click('[data-action=refresh]');
        await statusIs(pageL, 'saved, once'); await again(pageL);
        const lines = (await log()).map(x => x.status);
        seen.push(/not known yet/.test(said) && !asks && lines.length > 1 && !lines.some(x => /Up to date/.test(x)) && sent.length === 3 && oneRequest(sent) && same(await order(), swapped(b)));
      }
      check('A result that is not known yet is said so, never under "Up to date.", and settled with the same request, by the 3 s check and by Refresh; a reload meanwhile asks nothing, as the request is kept', same(seen, [true, true]));
      return 'Status "' + await text(pageL, '#status') + '"';
    });
    await step(pageL, 'Create the playlist "Lost one"; both answers are lost. Change the name to "Lost two" and click Create at once; then click Create again.', 'The first is said to be made and the second not sent, with its name still in the form; the next click makes it, with its own request.', async () => {
      await route(pageL, '#/playlist-new');
      const sent = await lose(pageL, CREATE, [0, 1]), name = 'form[data-form=playlist-settings] input[name=name]';
      await pageL.fill(name, 'Lost one'); await pageL.click('[data-action=create-playlist-submit]'); await refused(pageL, 'not_known');
      await pageL.fill(name, 'Lost two'); await pageL.click('[data-action=create-playlist-submit]'); await statusIs(pageL, 'was not sent');
      const said = await text(pageL, '#status'), first = await named(), typed = await pageL.inputValue(name);
      await pageL.click('[data-action=create-playlist-submit]'); await statusIs(pageL, 'Created “Lost two”'); await again(pageL);
      const last = await named();
      check('A changed value is sent only after the first result is known and said, and each playlist is made once', /^Created “Lost one”/.test(said) && first.includes('Lost one') && !first.includes('Lost two') && typed === 'Lost two'
        && last.filter(x => x === 'Lost one').length === 1 && last.filter(x => x === 'Lost two').length === 1 && sent.at(-1).id !== sent[0].id);
      return 'Status "' + said + '"';
    });
    await step(pageL, 'On Downloads, remove the played episodes; the answer to the second removal is lost, and so is the question about it.', 'The page says how many were done and that the next is not known yet; then that two were removed and the others were not sent.', async () => {
      await route(pageL, '#/downloads');
      const n = (await downloads(lv)).filter(d => d.status !== 'removed').length, sent = await lose(pageL, 'tidepool.downloads.remove', [1, 2]);
      await pageL.click('[data-action=clean-up]'); await confirmOk(pageL); await refused(pageL, 'not_known');
      const first = await text(pageL, '#status');
      await statusIs(pageL, 'not sent'); await again(pageL);
      const said = await text(pageL, '#status'), left = (await downloads(lv)).filter(d => d.status !== 'removed').length;
      check('Several removals: the lost one is settled by its own request, and the page says what was removed and what was not sent', /^1 of \d+ done\. .*not known yet/.test(first) && /^Removed 2 played episodes/.test(said) && /The other \d+ were not sent/.test(said) && left === n - 2 && sent.length === 4 && oneRequest(sent.slice(1)));
      return '"' + first + '", then "' + said + '"';
    });
    await step(phoneL, 'At 1360 and at 390 px, on History, Notifications, Downloads (its removed ones open), Saved tracks and a show: scroll down, open a link there, and go Back; then Forward and Back.', 'Each page is at the same place with the same parts open; a page opened by a link starts at its top.', async () => {
      const seen = [];
      for (const [p, width] of BOTH) for (const hash of ['#/history', '#/notifications', '#/downloads', '#/saved', '#/show/show-kettletheory']) {
        await route(p, hash);
        await p.evaluate(() => { for (const d of document.querySelectorAll('#page details')) d.open = true; scrollTo(0, document.body.scrollHeight * 0.6); });
        const place = () => p.evaluate(() => ({y: Math.round(scrollY), open: document.querySelectorAll('#page details[open]').length})), was = await place();
        await act(p, () => p.locator('#page a[href^="#/"]').last().evaluate(x => x.click())); const top = (await place()).y;
        await act(p, () => p.goBack()); const back = await place();
        await act(p, () => p.goForward()); await act(p, () => p.goBack()); const twice = await place();
        seen.push({width, hash, was, top, back, twice});
      }
      check('Back and Forward keep the place and the open parts on every list, at both widths ' + JSON.stringify(seen.filter(x => !same(x.was, x.back))), seen.every(x => x.was.y > 0 && x.top === 0 && same(x.was, x.back) && same(x.was, x.twice)));
      return seen.map(x => x.width + ' ' + x.hash + ': ' + x.was.y + ' px').join('; ');
    }, {after: homeL});
    await step(phoneL, 'At 1360 and at 390 px, open Create playlist and leave it untouched; open it again, type a name and a description, choose Collaborative, click Cancel and go Back; then choose Start over. Type a time in "Resume from", leave and come back.', 'Nothing is said about the untouched form. What was typed is there again with a note, and the page left for says it is kept; Start over empties the form.', async () => {
      const seen = [];
      for (const [p, width] of BOTH) {
        const f = 'form[data-form=playlist-settings] ', cancel = () => act(p, () => p.click(f + 'a.pill'));
        await route(p, '#/playlist-new'); await cancel(); const quiet = await text(p, '#status');
        await act(p, () => p.goBack()); const noNote = await p.locator('[data-draft]').count() === 0;
        await p.fill(f + '[name=name]', 'Road'); await p.fill(f + '[name=description]', 'For the car'); await p.check(f + '[value=collaborative]');
        await cancel(); const said = await text(p, '#status');
        await act(p, () => p.goBack());
        const values = () => p.evaluate(() => { const f = document.querySelector('form[data-form=playlist-settings]'); return [f.elements.name.value, f.elements.description.value, f.elements.visibility.value]; });
        const back = await values(), note = await p.locator('[data-draft]').count();
        if (width === 390) await p.locator('[data-draft]').scrollIntoViewIfNeeded();
        await click(p, '[data-action=start-over]'); const empty = await values();
        await route(p, '#/episode/ep-kettletheory-053'); await p.fill('[data-form=resume] [name=position]', '5:55'); await route(p, '#/home'); await act(p, () => p.goBack());
        const time = await p.inputValue('[data-form=resume] [name=position]'); await click(p, '[data-action=start-over]');
        seen.push({width, ok: quiet === 'Up to date.' && noNote && /kept there; it is not saved/.test(said) && same(back, ['Road', 'For the car', 'collaborative']) && note === 1 && same(empty, ['', '', 'private']) && time === '5:55'});
      }
      check('Typed text is kept when its page is left, said to be kept, and offered to start over; an untouched form says nothing', seen.every(x => x.ok));
      return 'kept at both widths';
    }, {after: homeL});
    await step(phoneL, 'At 1360 and at 390 px, with the keyboard only: remove a download, a song from "Focus" and an episode from Up Next; add a song found below "Focus"; unfollow and follow a show; create a playlist.', 'Each time the words are in view and the focus is in view beside them: on the same control of the next row, on the control that took its place, or on the heading of the page that opened.', async () => {
      const seen = [];
      const keys = async (p, sel, ...then) => { const x = p.locator(sel).first(); await x.evaluate(e => e.scrollIntoView({block: 'center'})); await x.focus(); await p.keyboard.press('Enter'); for (const t of then) { await p.waitForSelector('dialog[open] ' + t); await p.focus('dialog[open] ' + t); await p.keyboard.press('Enter'); } };
      for (const [p, width] of BOTH) {
        const OK = '[data-action=dialog-ok]';
        const look = async (what, words, want) => {
          await statusIs(p, words);
          const x = await p.evaluate(want => { const a = document.activeElement, r = a.getBoundingClientRect(), s = document.querySelector('#status').getBoundingClientRect(); return {on: a.matches(want), focus: a.outerHTML.slice(0, 90), said: s.top >= 0 && s.bottom <= innerHeight && s.height > 0, clear: a.tagName === 'H2' || r.top >= s.bottom - 1 && r.bottom <= innerHeight + 1}; }, want);
          seen.push({width, what, ...x});
        };
        await route(p, '#/downloads'); await keys(p, '[data-download-id] [data-action=remove-download]', OK); await look('download', 'Removed', '[data-action=remove-download]');
        await route(p, '#/playlist/' + FOCUS); await keys(p, '[data-track-menu]', '[data-action=remove-track]', OK); await look('song', 'Removed', '[data-track-menu]');
        await p.fill('[name=add-query]', 'love'); await act(p, () => p.press('[name=add-query]', 'Enter')); await keys(p, '[data-add]'); await look('song added', 'Added', '[data-add]');
        await route(p, '#/upnext'); await keys(p, '[data-row-menu]', '[data-action=unqueue]'); await look('Up Next', 'Removed', '[data-row-menu]');
        await route(p, '#/show/show-kettletheory'); await keys(p, '[data-action=unfollow]', OK); await look('unfollow', 'Unfollowed', '[data-action=follow]');
        await keys(p, '[data-action=follow]'); await look('follow', 'Following', '[data-action=unfollow]');
        await route(p, '#/playlist-new'); await p.fill('form[data-form=playlist-settings] [name=name]', 'Keys ' + width); await keys(p, '[data-action=create-playlist-submit]'); await look('playlist', 'Created', 'h2');
      }
      const bad = seen.filter(x => !(x.on && x.said && x.clear));
      check('After each write from the keyboard the words are in view and the focus is on the control used or its successor ' + JSON.stringify(bad), seen.length === 14 && bad.length === 0);
      return seen.map(x => x.width + ' ' + x.what).join('; ');
    }, {after: homeL});
    await step(phoneL, 'At 1360 and at 390 px, press twice on one spot, 60, 300 and 900 ms apart: Remove on Family plan, Remove played episodes, an episode\'s ⋯, a song\'s ⋯, Add to playlist and Download on an album. Then open a song\'s ⋯ menu and press twice on "Remove from this playlist".', 'The second press does nothing: the dialog stands and nothing is written. A press on Cancel after it works at once.', async () => {
      const bad = []; let n = 0;
      const press2 = async (p, x, y, gap) => { await p.mouse.move(x, y); for (const wait of [gap, 500]) { await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(wait); } };
      const state = p => p.evaluate(() => ({open: document.querySelector('dialog').open, ok: !!document.querySelector('dialog[open] [data-action=dialog-ok]')}));
      for (const [p, width] of BOTH) {
        for (const [hash, sel] of [['#/family', '[data-action=remove-member]'], ['#/downloads', '[data-action=clean-up]'], ['#/show/show-loudlibrary', '[data-episode-menu]'], ['#/album/alb-saltline-1', '[data-track-menu]'], ['#/track/tr-saltline-02', '[data-action=add-to-playlist]'], ['#/album/alb-saltline-1', '.action-row [data-action*=download]']]) {
          await route(p, hash);
          for (const gap of [60, 300, 900]) {
            const x = p.locator(sel).first(); await x.evaluate(e => e.scrollIntoView({block: 'center'}));
            const r = await x.boundingBox(), v = await lv.version();
            await press2(p, r.x + r.width / 2, r.y + r.height / 2, gap); n++;
            // Held back by the guard, the press is answered in the dialog; clear of every control, it met none.
            const met = await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('dialog button, dialog a, dialog label'), [r.x + r.width / 2, r.y + r.height / 2]), signed = await p.locator('dialog[open] [data-press-again]').count() === 1;
            if (!(await state(p)).open || !same(await lv.version(), v) || (met && !signed)) bad.push({width, hash, sel, gap, met, signed});
            await p.keyboard.press('Escape'); await settled(p);
          }
        }
        await route(p, '#/playlist/' + FOCUS); await p.click('[data-track-menu]');
        const r = await p.locator('dialog[open] [data-action=remove-track]').boundingBox(), v = await lv.version();
        await press2(p, r.x + 60, r.y + r.height - 6, 300); n++;
        if (!(await state(p)).ok || !same(await lv.version(), v)) bad.push({width, chained: true});
        await p.click('dialog[open] [data-action=dialog-cancel]'); if ((await state(p)).open) bad.push({width, cancel: true});
      }
      check('A second press on the same spot confirms, chooses, adds and removes nothing (' + n + ' tried) ' + JSON.stringify(bad), n === 38 && bad.length === 0);
      return n + ' second presses, none taken';
    }, {after: homeL});
    await step(phoneL, 'At 1360 and at 390 px, on "Family car mix", scroll until the song search is at the foot of the window, type "love" and press Enter.', 'The count and the first songs found are in view, with the search field above them.', async () => {
      const seen = [];
      for (const [p, width] of BOTH) {
        await route(p, '#/playlist/pl-family-car');
        await p.evaluate(() => scrollBy(0, document.querySelector('[name=add-query]').getBoundingClientRect().bottom - innerHeight + 4));
        await p.fill('[name=add-query]', 'love'); await act(p, () => p.press('[name=add-query]', 'Enter'));
        await p.waitForFunction(() => document.querySelector('[data-result]').getBoundingClientRect().bottom <= innerHeight, null, {timeout: 3000}).catch(() => {});
        seen.push({width, ...await p.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(); return {field: b('[name=add-query]').top, count: b('[data-found]').bottom, song: b('[data-result]').bottom, foot: innerHeight}; })});
      }
      check('The songs found come into view under their search field ' + JSON.stringify(seen), seen.every(x => x.field >= 0 && x.count <= x.foot && x.song <= x.foot));
      return seen.map(x => x.width + ' px: first song ends at ' + Math.round(x.song) + ' of ' + x.foot).join('; ');
    }, {after: homeL});

    // ================= Run M: every kind of write, its answer lost or slow, and a reload =================
    sequence('reload', 'Every kind of write settled across a reload; the next record never reached; later typing kept; a reset; second presses by finger and after a slow read', null);
    const rv = await host('browser-tidepool-reload');
    const pageZ = await open(rv); pageZ.expected.push(/ERR_CONNECTION_RESET|ERR_ABORTED|Failed to load resource/);
    const OKAY = '[data-action=dialog-ok]', KT = 'show-kettletheory', inDialog = async (p, sel) => { await p.waitForSelector('dialog[open] ' + sel); await p.click('dialog[open] ' + sel); };
    const moved = async () => (await rv.version()).revision;
    // The first call of a tool is held without an answer (sent: Tidepool gets it), the later ones answered; slow delays the second.
    const holdFirst = async (p, tool, sent, slow = 0) => {
      const calls = []; let got, first; const reached = new Promise(done => { got = done; });
      const handler = async r => {
        const d = r.request().postDataJSON();
        if (d.name !== tool) return r.fallback();
        calls.push({id: d.arguments.request_id, version: d.arguments.expected_version.revision});
        if (calls.length === 1) { first = r; if (sent) await reaches(r); got(); return; }
        if (calls.length === 2 && slow) await new Promise(z => setTimeout(z, slow));
        return r.fallback();
      };
      await p.route('**/api/call', handler);
      return {calls, reached, drop: () => first.abort('connectionreset'), end: async () => { await p.unroute('**/api/call', handler); await first?.abort().catch(() => {}); }};
    };
    const reloaded = async p => { await p.reload(); await after(p, 0); };
    const KINDS = [
      ['tidepool.follows.add', 'Follow', () => '#/show/show-loudlibrary', p => p.click('[data-action=follow]'), () => rv.write('tidepool.follows.remove', {id: PRIYA, show_id: 'show-loudlibrary'})],
      ['tidepool.follows.update_settings', 'a show\'s Save settings', () => '#/show/' + KT, async (p, i) => { await p.selectOption('[data-follow-settings] select[name=auto_download_count]', String(6 + i)); await p.click('[data-action=save-follow-settings]'); }],
      ['tidepool.follows.remove', 'Unfollow', () => '#/show/' + KT, async p => { await p.click('[data-action=unfollow]'); await inDialog(p, OKAY); }, () => rv.write('tidepool.follows.add', {id: PRIYA, show_id: KT})],
      ['tidepool.progress.set', 'Mark as Played or Unplayed', () => '#/episode/ep-kettletheory-053', p => p.click('.action-row [data-action^=mark-]')],
      ['tidepool.upnext.set', 'Move down in Up Next', () => '#/upnext', async p => { await p.click('[data-queue] [data-row-menu]'); await inDialog(p, '[data-action=down]'); }],
      ['tidepool.downloads.add', 'Download', i => '#/track/tr-saltline-0' + (2 + i), async p => { await p.click('.action-row [data-action*=download]'); await inDialog(p, '[data-device="' + PHONE_ID + '"]'); }],
      ['tidepool.downloads.remove', 'Remove on Downloads', () => '#/downloads', async p => { await p.click('[data-action=remove-download]'); await inDialog(p, OKAY); }],
      ['tidepool.library.save', 'Save an album', () => '#/album/alb-saltline-2', p => p.click('[data-action=save-album]'), () => rv.write('tidepool.library.unsave', {id: PRIYA, item_type: 'album', item_id: 'alb-saltline-2'})],
      ['tidepool.library.unsave', 'Remove an album from Your Library', () => '#/album/alb-saltline-2', async p => { await p.click('[data-action=unsave-album]'); await inDialog(p, OKAY); }, () => rv.write('tidepool.library.save', {id: PRIYA, item_type: 'album', item_id: 'alb-saltline-2'})],
      ['tidepool.playlists.create', 'Create playlist', () => '#/playlist-new', async (p, i) => { await p.fill('[data-form=playlist-settings] [name=name]', 'Reloaded ' + i); await p.click('[data-action=create-playlist-submit]'); }],
      ['tidepool.playlists.update_tracks', 'Move down in a playlist', () => '#/playlist/pl-priya-focus', async p => { await p.click('[data-track-menu]'); await inDialog(p, '[data-action=move-down]'); }],
      ['tidepool.playlists.update_settings', 'Edit details', () => '#/playlist/pl-priya-focus/settings', async (p, i) => { await p.fill('[data-form=playlist-settings] [name=description]', 'Reloaded ' + i); await p.click('[data-action=save-playlist]'); }],
      ['tidepool.filters.update', 'the explicit-content switch', () => '#/family', p => p.click('[data-action=filter][data-member="mem-noor"]')],
      ['tidepool.members.remove', 'Remove on Family plan', () => '#/family', async p => { await p.click('[data-action=remove-member]'); await inDialog(p, OKAY); }],
      ['tidepool.plan.confirm_change', 'Schedule change', () => '#/plan/duo', p => p.click('[data-action=confirm-plan]'), () => rv.write('tidepool.plan.revoke_change', {id: PRIYA})],
      ['tidepool.plan.revoke_change', 'Keep the plan', () => '#/family', p => p.click('[data-action=revoke-change]'), () => rv.write('tidepool.plan.confirm_change', {id: PRIYA, plan_id: 'duo'})],
      ['tidepool.members.invite', 'Invite', () => '#/family', async (p, i) => { const v = await p.locator('[data-form=invite] select[name=person] option').evaluateAll(xs => xs.filter(x => x.value && !/open/.test(x.textContent)).map(x => x.value)); await p.selectOption('[data-form=invite] select[name=person]', v[0]); await p.click('[data-action=invite]'); }]];
    for (const [tool, name, where, press, undo] of KINDS) {
      await step(pageZ, 'Use ' + name + '; the request never arrives, and the page is loaded again; use it again. Then once more, where Tidepool makes the change but its answer is slow, and load the page again.',
        'First the page says that nothing has been changed, and the same request is sent again. The second time the page says by itself that the change was saved, once, and nothing is applied twice.', async () => {
        await route(pageZ, where(0));
        const v0 = await moved(), a = await holdFirst(pageZ, tool, false);
        await press(pageZ, 0); await a.reached; await reloaded(pageZ); await refused(pageZ, 'connection_lost');
        const said = await text(pageZ, '#status'), still = await moved();
        await press(pageZ, 0); await pageZ.waitForFunction(() => !document.querySelector('#status').dataset.error && !/^(Saving|Loading)/.test(document.querySelector('#status').textContent)); await settled(pageZ);
        const v1 = await moved(), done = await text(pageZ, '#status'); await a.end();
        if (undo) await undo();
        await route(pageZ, where(1));
        const v2 = await moved(), b = await holdFirst(pageZ, tool, true);
        await press(pageZ, 1); await b.reached; await reloaded(pageZ); await statusIs(pageZ, 'saved, once');
        const last = await text(pageZ, '#status'), v3 = await moved(); await b.end();
        const kept = await pageZ.evaluate(() => sessionStorage.getItem('tidepool.write'));
        check(name + ' across a reload: one request, applied once, and said ' + JSON.stringify([v0, still, v1, v2, v3, a.calls.length, b.calls.length]), /Nothing has been changed so far/.test(said) && still === v0 && v1 === v0 + 1 && a.calls.length === 2 && oneRequest(a.calls)
          && v3 === v2 + 1 && b.calls.length === 2 && oneRequest(b.calls) && kept === null);
        return '"' + done + '"; then "' + last + '"';
      });
    }
    await step(pageZ, 'Remove the first song from "Saturday mornings", the first download and the first episode in Up Next; the answer is slow. Load the page again and at once use the same button of the row that took its place.', 'Only the first record is removed; the page says so, and that the second request was not sent.', async () => {
      const seen = [];
      for (const [tool, hash, go] of [
        ['tidepool.playlists.update_tracks', '#/playlist/pl-priya-saturdays', async p => { await p.click('[data-track-menu]'); await inDialog(p, '[data-action=remove-track]'); await inDialog(p, OKAY); }],
        ['tidepool.downloads.remove', '#/downloads', async p => { await p.click('[data-action=remove-download]'); await inDialog(p, OKAY); }],
        ['tidepool.upnext.set', '#/upnext', async p => { await p.click('[data-queue] [data-row-menu]'); await inDialog(p, '[data-action=unqueue]'); }]]) {
        await route(pageZ, hash);
        const v = await moved(), h = await holdFirst(pageZ, tool, true, 2500);
        await go(pageZ); await h.reached; await reloaded(pageZ); await go(pageZ); await statusIs(pageZ, 'was not sent');
        seen.push({tool, moved: await moved() - v, calls: h.calls.length, one: oneRequest(h.calls), said: await text(pageZ, '#status')}); await h.end();
      }
      check('Remove after a lost answer never reaches the next record ' + JSON.stringify(seen), seen.length === 3 && seen.every(x => x.moved === 1 && x.calls === 2 && x.one && /saved, once/.test(x.said)));
      return seen.map(x => '"' + x.said + '"').join('; ');
    });
    await step(pageZ, 'Save a new name for "Focus"; two answers are lost. Type another name, then the old one again, each time while the page settles the first; save.', 'What was typed stays, the page says what was saved, no one else is blamed, and the name typed last is saved.', async () => {
      const N = '[data-form=playlist-settings] [name=name]', seen = [];
      for (const next of ['Focus three', 'Focus']) {
        await route(pageZ, '#/home'); await route(pageZ, '#/playlist/pl-priya-focus/settings'); const old = await pageZ.inputValue(N);
        const sent = await lose(pageZ, 'tidepool.playlists.update_settings', [0, 1]);
        await pageZ.fill(N, 'Focus two'); await pageZ.click('[data-action=save-playlist]'); await refused(pageZ, 'not_known');
        const last = next === 'Focus' ? old : next; await pageZ.fill(N, last);
        await statusIs(pageZ, 'when you finish here'); const said = await text(pageZ, '#status'), typed = await pageZ.inputValue(N);
        await pageZ.click('[data-action=save-playlist]'); await statusIs(pageZ, 'Saved “' + last + '”'); await again(pageZ);
        seen.push({typed: typed === last, said: /^Saved “Focus two”/.test(said) && !/elsewhere|assistant|family member/.test(said), name: (await playlist(rv, 'pl-priya-focus')).name === last, ids: new Set(sent.map(x => x.id)).size});
      }
      check('A value typed after a lost save stays and is saved after it, also the old value again ' + JSON.stringify(seen), seen.every(x => x.typed && x.said && x.name && x.ids === 2));
      return JSON.stringify(seen);
    });
    await step(pageZ, 'Type a playlist name and leave the page; save a song\'s move whose answer is lost twice; Infra resets the run. Then load the page again.', 'The page says that Tidepool was started over; the typed name and the open request are gone, and nothing is sent again.', async () => {
      await route(pageZ, '#/playlist-new'); await pageZ.fill('[data-form=playlist-settings] [name=name]', 'Before the reset');
      await route(pageZ, '#/playlist/pl-priya-focus');
      const h = await holdFirst(pageZ, 'tidepool.playlists.update_tracks', false);
      await pageZ.click('[data-track-menu]'); await inDialog(pageZ, '[data-action=move-down]'); await h.reached;
      await rv.infra.call('env.reset', {expected_version: await rv.version()});
      await reloaded(pageZ); await refused(pageZ, 'reset');
      const said = await text(pageZ, '#status'), n = h.calls.length; await h.end();
      await route(pageZ, '#/playlist-new');
      check('After a reset no open request is sent again and no typed text comes back', n === 1 && /started over/.test(said) && (await pageZ.inputValue('[data-form=playlist-settings] [name=name]')) === '' && (await pageZ.locator('[data-draft]').count()) === 0);
      return 'Status "' + said + '"';
    });
    const touchZ = await open(rv, PHONE, {hasTouch: true});
    await step(touchZ, 'At 390 px with a finger that trembles as it taps, tap twice on one spot, 60, 300 and 900 ms apart: a download\'s Remove, Remove played episodes, a family member\'s Remove and an episode\'s ⋯. Then confirm a Remove and tap the same spot again, also while the read after the write is slow.', 'The second tap confirms, chooses and removes nothing, and no other row is reached; one tap elsewhere works.', async () => {
      const cdp = await touchZ.context().newCDPSession(touchZ), bad = [], v = moved;
      const tap = async (x, y) => { const at = (dx, dy) => [{x: x + dx, y: y + dy}]; await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: at(0, 0)}); await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: at(3, 2)}); await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); };
      const middle = async sel => { const x = touchZ.locator(sel).first(); await x.evaluate(e => e.scrollIntoView({block: 'center'})); const b = await x.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
      let n = 0;
      for (const [hash, sel] of [['#/downloads', '[data-action=remove-download]'], ['#/downloads', '[data-action=clean-up]'], ['#/family', '[data-action=remove-member]'], ['#/show/show-loudlibrary', '[data-episode-menu]']]) {
        await route(touchZ, hash);
        for (const gap of [60, 300, 900]) {
          const [x, y] = await middle(sel), before = await v();
          await tap(x, y); await touchZ.waitForTimeout(gap); await tap(x, y); await touchZ.waitForTimeout(500); n++;
          if (await v() !== before || !(await touchZ.evaluate(() => document.querySelector('dialog').open))) bad.push({sel, gap});
          await touchZ.keyboard.press('Escape'); await settled(touchZ);
        }
      }
      for (const slow of [0, 2000]) for (const gap of [60, 300, 900]) {
        await route(touchZ, '#/home'); await route(touchZ, '#/downloads');
        // The row's own Remove is brought under the place where the confirmation's button will be.
        await touchZ.locator('[data-action=remove-download]').first().evaluate(e => e.click()); await touchZ.waitForSelector('dialog[open] ' + OKAY);
        const b = await touchZ.locator('dialog[open] ' + OKAY).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2, before = await v();
        await touchZ.evaluate(y => { const r = [...document.querySelectorAll('[data-action=remove-download]')][1].getBoundingClientRect(); scrollBy(0, r.top + r.height / 2 - y); }, y);
        let after = false;
        const late = async r => { const name = r.request().postDataJSON().name; if (name === 'tidepool.downloads.remove') after = true; else if (after && slow) await new Promise(z => setTimeout(z, slow)); return r.fallback(); };
        await touchZ.route('**/api/call', late);
        await tap(x, y); await touchZ.waitForTimeout(gap); await tap(x, y); await settled(touchZ); await touchZ.waitForTimeout(150); await tap(x, y); await touchZ.waitForTimeout(400); await settled(touchZ); await touchZ.unroute('**/api/call', late); n++;
        if (await v() !== before + 1) bad.push({confirm: true, slow, gap, moved: await v() - before});
        await touchZ.keyboard.press('Escape');
      }
      await route(touchZ, '#/downloads'); const before = await v(), [x, y] = await middle('[data-action=remove-download]');
      await tap(x, y); await touchZ.waitForSelector('dialog[open] ' + OKAY); const b = await touchZ.locator('dialog[open] ' + OKAY).boundingBox();
      await tap(b.x + b.width / 2, b.y + b.height / 2); await statusIs(touchZ, 'Removed');
      check('A second tap by finger is never taken for a choice (' + n + ' tried), also after a slow read, and an aimed tap works at once ' + JSON.stringify(bad), n === 18 && bad.length === 0 && await v() === before + 1);
      return n + ' second taps, none taken';
    });

    await step(touchZ, 'On Family plan at 390 px, confirm Remove for the last member while an explicit-content switch lies under the confirmation. Tap the same spot again with a trembling finger; once at once, and once after a slow read that keeps the page busy for 2 seconds.', 'Only the member is removed; the switch under the finger is not changed. A tap on it later works.', async () => {
      const cdp = await touchZ.context().newCDPSession(touchZ), seen = [];
      const tap = async (x, y) => {
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]});
        // The browser holds back very small movements of a planted touch, so the page is told of one directly.
        await touchZ.evaluate(([x, y]) => { const t = document.elementFromPoint(x, y); t.dispatchEvent(new TouchEvent('touchmove', {bubbles: true, touches: [new Touch({identifier: 1, target: t, clientX: x + 3, clientY: y + 2})]})); }, [x, y]);
        await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
      };
      const switchAt = (x, y) => touchZ.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-action=filter]')?.dataset.member || null, [x, y]);
      for (const slow of [0, 2000]) {
        await route(touchZ, '#/home'); await route(touchZ, '#/family');
        await touchZ.locator('[data-action=remove-member]').last().evaluate(e => e.click()); await touchZ.waitForSelector('dialog[open] ' + OKAY);
        const b = await touchZ.locator('dialog[open] ' + OKAY).boundingBox(), v0 = await moved();
        const at = await touchZ.evaluate(b => {
          const mid = b.y + b.height / 2, all = [...document.querySelectorAll('[data-action=filter]')], n = all[all.length - 2];
          scrollBy(0, n.getBoundingClientRect().top + n.offsetHeight / 2 - mid); const r = n.getBoundingClientRect();
          return {x: Math.min(Math.max(r.left + r.width / 2, b.x + 6), b.x + b.width - 6), y: r.top + r.height / 2};
        }, b);
        let written = false;
        const late = async r => { if (r.request().postDataJSON().name === 'tidepool.members.remove') written = true; else if (written && slow) await new Promise(z => setTimeout(z, slow)); return r.fallback(); };
        await touchZ.route('**/api/call', late);
        await tap(at.x, at.y); await touchZ.waitForFunction(() => /^Saving/.test(document.querySelector('#status').textContent) || !document.querySelector('dialog').open);
        if (slow) { await touchZ.waitForTimeout(400); await tap(at.x, at.y); }
        await settled(touchZ); await touchZ.waitForTimeout(150);
        const under = await switchAt(at.x, at.y); await tap(at.x, at.y); await touchZ.waitForTimeout(500); await settled(touchZ); await touchZ.unroute('**/api/call', late);
        const v1 = await moved(); await touchZ.waitForTimeout(1600); await tap(at.x, at.y); await touchZ.waitForTimeout(500); await settled(touchZ);
        seen.push({slow, under, second: v1 - v0, later: await moved() - v1});
      }
      check('A second tap on a switch that writes at once is held back, counted from when the page can be used again, and a later one works ' + JSON.stringify(seen), seen.every(x => x.under && x.second === 1 && x.later === 1));
      return JSON.stringify(seen);
    });

    await step(pageZ, 'On Up Next choose Download all for Priya\'s phone; the answer to the second download is slow. Load the page again, then choose Download all once more.', 'The page says how many of the downloads were made before; the second time only the rest are sent, and each episode is downloaded once.', async () => {
      await rv.infra.call('env.reset', {expected_version: await rv.version()}); await route(pageZ, '#/home'); await route(pageZ, '#/upnext');
      const sent = []; let hang = true, got; const reached = new Promise(z => { got = z; });
      const second = async r => {
        const d = r.request().postDataJSON(); if (d.name !== 'tidepool.downloads.add') return r.fallback();
        sent.push({id: d.arguments.request_id, item: d.arguments.item_id});
        if (hang && sent.length === 2) { hang = false; await reaches(r); got(); return; }
        return r.fallback();
      };
      await pageZ.route('**/api/call', second);
      const v0 = await moved(), all = async () => { await pageZ.click('[data-action=download-all]'); await inDialog(pageZ, '[data-device="' + PHONE_ID + '"]'); };
      await all(); await reached; await reloaded(pageZ); await statusIs(pageZ, 'each change was saved once'); const said = await text(pageZ, '#status'), v1 = await moved();
      await all(); await statusIs(pageZ, 'Downloading'); const v2 = await moved(); await pageZ.unroute('**/api/call', second);
      const items = new Set(sent.map(x => x.item)), ids = new Set(sent.map(x => x.id));
      check('A write of several parts across a reload: the parts made are counted, and no part is applied twice ' + JSON.stringify([v0, v1, v2, items.size, ids.size, sent.length]), v1 === v0 + 2 && items.size > 2 && ids.size === items.size && v2 === v0 + items.size && sent.length === items.size + 1 && new RegExp('2 of ' + items.size + '\\..* The other ' + (items.size - 2) + ' were not sent').test(said));
      return '"' + said + '"; then "' + await text(pageZ, '#status') + '"';
    });
    await step(pageZ, 'On Family plan, rest the mouse on Noor\'s explicit-content switch. She is removed elsewhere, and the page draws itself anew with the next member\'s switch under the mouse; press at once, again half a second later, and again two seconds after that.', 'The first two presses, on a switch that was not there before, do nothing; the later one works.', async () => {
      await route(pageZ, '#/home'); await route(pageZ, '#/family');
      const sw = pageZ.locator('[data-action=filter]'), n = await sw.count(), who = await sw.nth(n - 2).getAttribute('data-member');
      await sw.nth(n - 2).scrollIntoViewIfNeeded(); const b = await sw.nth(n - 2).boundingBox(), at = [b.x + b.width / 2, b.y + b.height / 2]; await pageZ.mouse.move(...at);
      assert.equal((await rv.write('tidepool.members.remove', {id: who})).status, 'committed'); const v = await moved();
      await pageZ.waitForFunction(n => document.querySelectorAll('[data-action=filter]').length < n, n);
      const under = await pageZ.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-action=filter]')?.dataset.member || null, at);
      await pageZ.mouse.down(); await pageZ.mouse.up(); await pageZ.waitForTimeout(500); await settled(pageZ); await pageZ.mouse.down(); await pageZ.mouse.up(); await pageZ.waitForTimeout(500); await settled(pageZ); const first = await moved() - v;
      await pageZ.waitForTimeout(1500); await pageZ.mouse.down(); await pageZ.mouse.up(); await pageZ.waitForTimeout(500); await settled(pageZ); const later = await moved() - v - first;
      check('A press just after a redraw does not reach a control the redraw brought under the mouse ' + JSON.stringify({who, under, first, later}), !!under && under !== who && first === 0 && later === 1);
      return JSON.stringify({first, later});
    });
    const pageB2 = await open(rv); pageB2.expected.push(/ERR_CONNECTION_RESET|Failed to load resource/);
    await step(pageB2, 'With the browser\'s storage for this page blocked, move the first song of "Focus" down; two answers are lost.', 'The page works; it says that the result is not known yet, then that the change was saved, once.', async () => {
      await pageB2.addInitScript(() => Object.defineProperty(window, 'sessionStorage', {get() { throw new DOMException('denied', 'SecurityError'); }}));
      await reloaded(pageB2); await route(pageB2, '#/playlist/pl-priya-focus');
      const v = await moved(), sent = await lose(pageB2, 'tidepool.playlists.update_tracks', [0, 1]);
      await pageB2.click('[data-track-menu]'); await inDialog(pageB2, '[data-action=move-down]'); await refused(pageB2, 'not_known'); const said = await text(pageB2, '#status'), asks = await pageB2.evaluate(() => !window.dispatchEvent(new Event('beforeunload', {cancelable: true})));
      await statusIs(pageB2, 'saved, once'); await again(pageB2);
      check('Without storage the open page still settles a lost answer, and the browser asks before a reload meanwhile', asks && /not known yet/.test(said) && await moved() === v + 1 && oneRequest(sent));
      return '"' + said + '"; then "' + await text(pageB2, '#status') + '"';
    });

    const typedOn = await open(rv), typedSmall = await open(rv, PHONE);
    for (const p of [typedOn, typedSmall]) p.expected.push(/ERR_CONNECTION_RESET|Failed to load resource/);
    await step(typedOn, 'At both widths, on Edit details, Create playlist, "Resume from", a show\'s settings and Invite: save, with every answer lost; type or choose something newer (for Invite, tick the box). Then load the page again; or leave and return before the result is known, or after it; or let the result come while typing, and then load again or leave. Also with a request that never arrived, and with the field changed elsewhere after the save.', 'The newer text is still in the form, with the note that it is not saved; the first save is made once, and is never called a change made elsewhere. Only the field that really was changed elsewhere shows that value, and is named.', async () => {
      const D = '[data-form=playlist-settings] [name=description]', N = '[data-form=playlist-settings] [name=name]', R = '[data-form=resume] [name=position]', A = '[data-form=follow-settings] [name=auto_download_count]', I = '[data-form=invite] [name=person]', F = '[data-form=invite] [type=checkbox]';
      const COUNTS = ['4', '6', '3', '8', '5', '7', '2', '9'], seen = []; let k = 0;
      const SHOW = 'show-kettletheory'; if (!(await rv.agent.call('tidepool.follows.list', {id: PRIYA})).follows.some(x => x.show_id === SHOW)) assert.equal((await rv.write('tidepool.follows.add', {id: PRIYA, show_id: SHOW})).status, 'committed');
      await route(typedOn, '#/family'); const people = await typedOn.locator(I + ' option').evaluateAll(xs => xs.filter(x => x.value && !/open/.test(x.textContent)).map(x => x.value)); assert.ok(people.length, 'someone can be invited');
      const FORMS = {
        details: ['#/playlist/pl-priya-focus/settings', D, 'save-playlist', i => ['First ' + i, 'Second words, longer ' + i]],
        create: ['#/playlist-new', N, 'create-playlist-submit', i => ['List ' + i, 'List two ' + i]],
        resume: ['#/episode/ep-kettletheory-053', R, 'set-position', i => ['1' + (i % 10) + ':07', '2' + (i % 10) + ':09']],
        settings: ['#/show/' + SHOW, A, 'save-follow-settings', i => [COUNTS[i % 8], '10']],
        invite: ['#/family', I, 'invite', () => [people[0], 'ticked']]};
      const HOW = ['reload', 'before', 'after', 'typing, reload', 'typing, leave'], cases = [];
      for (const name of ['details', 'create', 'resume', 'settings']) { for (const how of HOW) cases.push([name, how, 'lost']); for (const how of ['reload', 'after']) cases.push([name, how, 'never']); }
      cases.push(['invite', 'reload', 'lost'], ['details', 'elsewhere', 'lost']);
      for (const [name, how, kind] of cases) {
        const i = k++, p = i % 2 ? typedSmall : typedOn, [hash, sel, button, values] = FORMS[name], [one, two] = values(i);
        const put = async v => name === 'invite' && v === two ? p.check(F) : name === 'settings' || name === 'invite' ? p.selectOption(sel, v) : p.fill(sel, v);
        let mode = kind; const gate = async r => { if (!/request_id/.test(r.request().postData() || '') || !mode) return r.fallback(); if (mode === 'lost') await reaches(r).catch(() => {}); return r.abort('connectionreset').catch(() => {}); };
        await route(p, '#/home'); await route(p, hash); await p.route('**/api/call', gate);
        const v = await moved(); await put(one); if (name === 'create') await p.fill(D, 'Same words'); await p.click('[data-action=' + button + ']');
        await refused(p, kind === 'lost' ? 'not_known' : 'connection_lost'); await put(two);
        if (how === 'elsewhere') { assert.equal((await rv.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: 'pl-priya-focus', patch: {description: 'Theirs'}})).status, 'committed'); mode = ''; await reloaded(p); }
        else if (how === 'reload') { mode = ''; await reloaded(p); }
        else if (how === 'before') { await route(p, '#/home'); await route(p, hash); mode = ''; }
        else if (how === 'after') { await route(p, '#/home'); mode = ''; if (kind === 'lost') await statusIs(p, 'saved, once'); else await p.waitForTimeout(3500); await route(p, hash); }
        else { mode = ''; await statusIs(p, 'saved, once'); if (how === 'typing, reload') await reloaded(p); else { await route(p, '#/home'); await route(p, hash); } }
        const words = []; for (let t = 0; t < 120 && (t < 4 || (kind === 'lost' && ['reload', 'before', 'elsewhere'].includes(how) && !/saved, once/.test(words.at(-1)))); t++) { words.push(await text(p, '#status')); await p.waitForTimeout(250); } await settled(p);
        const inField = x => p.inputValue(x, {timeout: 2000}).catch(() => 'no field'), value = name === 'invite' ? await inField(sel) === one && await p.isChecked(F) ? 'ticked' : 'not kept' : await inField(sel), note = await p.locator('[data-draft]').count(), rest = name === 'create' ? await inField(D) : 'Same words', said = [...new Set(words)].join(' | '), made = await moved() - v;
        const ok = how === 'elsewhere' ? value === 'Theirs' && /“Description” shows its new value in place of what you typed/.test(words.at(-1)) && /saved, once/.test(words.at(-1)) && made === 2
          : value === two && note === 1 && rest === 'Same words' && !/elsewhere|in place of/i.test(said) && made === (kind === 'lost' ? 1 : 0) && (kind !== 'lost' || !['reload', 'before'].includes(how) || /saved, once/.test(words.at(-1)));
        seen.push({name, how, kind, width: i % 2 ? 390 : 1360, ok, ...(ok ? {} : {value, note, rest, made, said})});
        await p.unroute('**/api/call', gate); await p.evaluate(() => sessionStorage.removeItem('tidepool.write'));
        if (await p.locator('[data-action=start-over]').count()) await click(p, '[data-action=start-over]');
        await route(p, '#/home'); await reloaded(p);
      }
      check('Text typed after a save whose answer was lost stays, unsent and noted, across a reload and across leaving the page ' + JSON.stringify(seen.filter(x => !x.ok)), seen.length === 30 && seen.every(x => x.ok));
      return seen.length + ' cases, none lost what was typed';
    });
    await step(typedOn, 'At both widths, on Up Next move the first episode down with every answer lost, then open its row menu, "Clear Up Next?" or the account menu and let the answers through; also with a request that arrives late. Close it. Then again, choosing Move down in the open menu.', 'With the dialog open the page keeps checking, says that the change was saved, once, and draws nothing under it; the words are still there after it closes. A choice made on the old order is not sent, and the page says so.', async () => {
      const seen = [], MENU = '[data-queue] [data-row-menu]', DOWN = 'dialog[open] [data-action=down]';
      const order = () => queue(rv), drawn = p => p.locator('[data-queue] [data-episode-id]').evaluateAll(xs => xs.map(x => x.dataset.episodeId));
      for (const [width, p] of [[1360, typedOn], [390, typedSmall]]) for (const [what, opener, kind] of [['row menu', MENU, 'lost'], ['confirmation', '[data-action=clear-queue]', 'lost'], ['account menu', '[data-action=account]', 'lost'], ['row menu', MENU, 'late'], ['choice', MENU, 'lost']]) {
        await route(p, '#/home'); await route(p, '#/upnext'); const before = await order(), v = await moved(), sent = []; let mode = kind, late = null;
        const gate = async r => { const q = r.request(); if (!/request_id/.test(q.postData() || '')) return r.fallback(); sent.push(q.postDataJSON().arguments.request_id); if (!mode) return r.fallback(); if (mode === 'lost') await reaches(r); else late = q.postDataJSON(); return r.abort('connectionreset'); };
        await p.route('**/api/call', gate); await p.click(MENU); await inDialog(p, '[data-action=down]'); await refused(p, kind === 'lost' ? 'not_known' : 'connection_lost'); await p.waitForTimeout(1200);
        await p.click(opener); await p.waitForSelector('dialog[open]'); const n = await renders(p); mode = '';
        if (late) assert.equal((await rv.agent.call(late.name, late.arguments)).status, 'committed');
        await p.waitForFunction(() => /saved, once/.test(document.querySelector('#status').textContent), null, {timeout: 30000}).catch(() => {});
        const open1 = await p.locator('dialog[open]').count(), said = await text(p, '#status'), under = await drawn(p), same0 = await renders(p) === n; let after = '';
        if (what === 'choice') { await p.waitForTimeout(700); await p.click(DOWN); await statusIs(p, 'was not sent'); } else { await p.keyboard.press('Escape'); await p.waitForFunction(id => document.querySelector('[data-queue] [data-episode-id]').dataset.episodeId === id, before[1], {timeout: 30000}).catch(() => {}); await p.waitForTimeout(500); }
        after = await text(p, '#status'); const now = await order();
        const ok = open1 === 1 && /saved, once/.test(said) && same0 && same(under, before) && /saved, once/.test(after) && !/elsewhere/.test(after) && now[0] === before[1] && now[1] === before[0] && same(await drawn(p), now) && await moved() === v + 1 && new Set(sent).size === 1;
        seen.push({width, what, kind, ok, ...(ok ? {} : {open1, said, same0, after, v: await moved() - v, ids: new Set(sent).size})}); await p.unroute('**/api/call', gate);
      }
      check('A lost answer is settled while a menu or dialog is open, with nothing drawn under it ' + JSON.stringify(seen.filter(x => !x.ok)), seen.length === 10 && seen.every(x => x.ok));
      return seen.length + ' cases settled under an open dialog';
    });
    const phoneB2 = await open(rv, PHONE); phoneB2.expected.push(/status of 400|Failed to load resource/);
    await step(phoneB2, 'At 1360 and 390 px type a description for "Focus", a "Resume from" time and a playlist name; Infra resets the run while each form is open. Wait; then the same again, pressing the form\'s button at once, or leaving for Home at once.', 'The typed text is gone and the page says that Tidepool was started over; nothing typed before the reset is saved.', async () => {
      const seen = [];
      for (const [width, p] of [[1360, pageZ], [390, phoneB2]]) for (const press of [false, true, 'leave']) for (const [hash, sel, text0, button] of [['#/playlist/pl-priya-focus/settings', '[data-form=playlist-settings] [name=description]', 'Before the reset', 'save-playlist'],
        ['#/episode/ep-kettletheory-053', '[data-form=resume] [name=position]', '7:07', 'set-position'], ['#/playlist-new', '[data-form=playlist-settings] [name=name]', 'Before the reset', 'create-playlist-submit']]) {
        await route(p, '#/home'); await route(p, hash); await p.fill(sel, text0);
        assert.equal((await rv.infra.call('env.reset', {expected_version: await rv.version()})).status, 'ready');
        if (press === 'leave') await route(p, '#/home'); else if (press) await p.click('[data-action=' + button + ']');
        await statusIs(p, 'started over'); const said = await text(p, '#status'); if (press === 'leave') await route(p, hash); const value = await p.inputValue(sel), notes = await p.locator('[data-draft]').count();
        await route(p, '#/home'); await route(p, hash); const later = await p.inputValue(sel);
        seen.push({width, press, hash: hash.slice(2, 12), ok: value !== text0 && later !== text0 && notes === 0 && /what you typed before that is gone/.test(said) && await moved() === 0});
      }
      check('A form open during a reset does not keep its text ' + JSON.stringify(seen.filter(x => !x.ok)), seen.length === 18 && seen.every(x => x.ok));
      return seen.length + ' forms, none kept its text';
    });

    // Every form that saves, the searches, the filter, a menu, a confirmation and an open panel, each used while the page's
    // background read is out; then coming back to a form before the next page has loaded, or after its own read failed.
    const TYPED = [
      ['Edit details', '#/playlist/pl-priya-focus/settings', '[data-form=playlist-settings] [name=description]', 'Words typed'], ['Create playlist', '#/playlist-new', '[data-form=playlist-settings] [name=name]', 'Words typed'],
      ['Resume from', '#/episode/ep-kettletheory-053', '[data-form=resume] [name=position]', '9:15'], ['a show\'s settings', '#/show/show-kettletheory', '[data-form=follow-settings] [name=auto_download_count]', '8'],
      ['Invite someone', '#/family', '[data-form=invite] [name=person]', null]];
    const enter = async (p, sel, value) => {
      if (!/person|count/.test(sel)) { await p.click(sel); await p.keyboard.press('ControlOrMeta+A'); await p.keyboard.type(value); return value; }
      const v = value ?? (await p.locator(sel + ' option').evaluateAll(xs => xs.map(x => x.value).filter(Boolean)))[0];
      await p.focus(sel); await p.selectOption(sel, v); return v;
    };
    let away = 0;
    const changeOther = async () => assert.equal((await rv.write('tidepool.playlists.create', {id: PRIYA, name: 'Elsewhere ' + (++away), description: '', visibility: 'private'})).status, 'committed');
    for (const [width, p] of [[1360, pageZ], [390, phoneB2]]) {
      await step(p, 'At ' + width + ' px open each form that saves, the header search, a playlist\'s song search, the History filter, a row menu, "Clear Up Next?" and Downloads\' list of removed downloads. Something changes elsewhere; while the page reads that in the background, type, choose or open. Let the read end; then empty the searches and the filter, or close what is open.',
        'The words, the choice, the focus and the open menu, question or list stay as they are, and nothing is sent. Once the person has finished, the page shows the change.', async () => {
        const seen = [], valueOf = sel => () => p.inputValue(sel, {timeout: 2000}).catch(() => 'gone'), isOpen = () => p.evaluate(() => String(document.querySelector('dialog').open)), put = (sel, v) => async () => { await enter(p, sel, v); };
        const FIND = '[data-form=playlist-find] input[type=search]', FILTER = '[data-form=history-filters] [name=item_type]', escape = () => p.keyboard.press('Escape');
        const USES = [...TYPED.map(([name, hash, sel, v]) => [name, hash, put(sel, v), valueOf(sel), null]),
          ['header search', '#/home', put('.tp-search input', 'moon'), valueOf('.tp-search input'), () => p.fill('.tp-search input', '')],
          ['song search', '#/playlist/pl-priya-focus', put(FIND, 'moon'), valueOf(FIND), () => p.fill(FIND, '')],
          ['History filter', '#/history', async () => { await p.focus(FILTER); await p.selectOption(FILTER, 'episode'); }, valueOf(FILTER), () => p.selectOption(FILTER, '')],
          ['row menu', '#/upnext', () => p.click('[data-queue] [data-row-menu]'), isOpen, escape], ['confirmation', '#/upnext', () => p.click('[data-action=clear-queue]'), isOpen, escape],
          ['open list', '#/downloads', () => p.click('#page details summary'), () => p.locator('#page details').first().evaluate(x => String(x.open)), () => {}]];
        for (const [name, hash, use, value, finish] of USES) {
          await route(p, '#/home'); await route(p, hash); await blur(p);
          let release, got, on = true; const gate = new Promise(z => { release = z; }), reading = new Promise(z => { got = z; }), sent = [];
          const hold = async r => { const q = r.request().postData() || ''; if (/request_id/.test(q)) sent.push(1); if (on && !/family\.get"/.test(q)) { got(); await gate; } return r.fallback().catch(() => {}); };
          await p.route('**/api/call', hold); await changeOther(); await reading;
          const drawn = await p.getAttribute('#app', 'data-syncs'); await use(); const x = await value(), f = await p.evaluate(() => document.activeElement.name || document.activeElement.tagName);
          on = false; release(); const says = name === 'open list' ? p.waitForFunction(n => document.querySelector('#app').dataset.syncs !== n, drawn) : statusIs(p, 'This page updates when you finish here');
          const told = await says.then(() => true, () => false); await p.waitForTimeout(300);
          const y = await value(), g = await p.evaluate(() => document.activeElement.name || document.activeElement.tagName), quiet = name === 'open list' || await p.getAttribute('#app', 'data-syncs') === drawn;
          let follows = true; if (finish) { await finish(); await blur(p); follows = await p.waitForFunction(n => document.querySelector('#app').dataset.syncs !== n, drawn).then(() => true, () => false); }
          await p.unroute('**/api/call', hold); const ok = x === y && f === g && y !== 'gone' && told && quiet && follows && sent.length === 0;
          seen.push({name, ok, ...(ok ? {} : {x, y, f, g, told, quiet, follows, sent: sent.length})});
          if (name === 'Invite someone' || !finish) { await route(p, '#/home'); await route(p, hash); if (await p.locator('[data-action=start-over]').count()) await click(p, '[data-action=start-over]'); }
        }
        check('At ' + width + ' px nothing typed, chosen or opened during a background read is lost, and the change is shown afterwards ' + JSON.stringify(seen.filter(x => !x.ok)), seen.length === 11 && seen.every(x => x.ok));
        return seen.length + ' cases, all kept';
      });
      await step(p, 'At ' + width + ' px type or choose in Edit details, Create playlist, "Resume from", a show\'s settings and Invite someone, follow the History link and go back before History has loaded; again with a link; again with a link after three quick page changes; then leave, come back while the connection is down, and press Try again.',
        'What was typed is there each time, with the note that it is not saved.', async () => {
        const seen = [];
        for (const [name, hash, sel, v0] of TYPED) for (const how of ['Back', 'link', 'three pages', 'Try again']) {
          await route(p, '#/home'); await route(p, hash); const v = await enter(p, sel, v0); let release; const gate = new Promise(z => { release = z; });
          let gone = true; const wait = async r => { if (gone && /history\.list|upnext\.get|downloads\.list/.test(r.request().postData() || '')) await gate; return r.fallback().catch(() => {}); }, cut = r => r.abort('connectionreset');
          if (how === 'Try again') { p.expected.push(/ERR_CONNECTION_RESET/); await route(p, '#/history'); await p.route('**/api/call', cut); await route(p, hash); await p.waitForSelector('[data-load-error]'); await p.unroute('**/api/call', cut); await click(p, '[data-action=try-again]'); }
          else {
            await p.route('**/api/call', wait); await p.evaluate(() => { location.hash = '#/history'; }); await p.waitForSelector('[data-loading]');
            if (how === 'three pages') for (const h of ['#/upnext', '#/downloads']) { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(150); }
            gone = false; await act(p, () => how === 'Back' ? p.goBack() : p.evaluate(h => { location.hash = h; }, hash)); release(); await p.unroute('**/api/call', wait);
          }
          const value = await p.inputValue(sel, {timeout: 2000}).catch(() => 'gone'), note = await p.locator('[data-draft]').count(); seen.push({name, how, value, ok: value === v && note === 1});
          if (note) await click(p, '[data-action=start-over]');
        }
        check('At ' + width + ' px typed text is there after a quick return and after a load that failed ' + JSON.stringify(seen.filter(x => !x.ok)), seen.length === 20 && seen.every(x => x.ok));
        return seen.length + ' returns, the text there each time';
      });
      await step(p, 'At ' + width + ' px save a "Resume from" time and a show\'s count with every answer lost. With the field still in use wait until the page says that the change was saved; then enter a newer value, or the value from before the save. Click elsewhere, follow a link and return, or load the page again; then save.',
        'The value entered last stays, nobody else is blamed for the page\'s own change, and one press of Save stores it.', async () => {
        const seen = [], ep = 'ep-kettletheory-053', SHOW = 'show-kettletheory'; let k = 0;
        const FIELDS = [[...TYPED[2], 'set-position', ['5:00', '7:10', '9:15'], async () => { const s = (await progressOf(rv, [ep]))[0].position_s; return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }, () => rv.write('tidepool.progress.set', {id: PRIYA, episode_id: ep, state: 'in_progress', position_s: 300 + (k++ % 2)})],
          [...TYPED[3], 'save-follow-settings', ['9', '8', '4'], async () => String((await rv.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(x => x.show_id === SHOW).auto_download_count), () => rv.write('tidepool.follows.update_settings', {id: PRIYA, show_id: SHOW, patch: {auto_download_count: 9}})]];
        for (const [name, hash, sel, , button, [, lost, newer], stored, reset] of FIELDS) for (const which of ['newer', 'from before']) for (const how of ['stay', 'link', 'reload']) {
          await reset().catch(() => {}); await route(p, '#/home'); await route(p, hash); const before = await p.inputValue(sel), last = which === 'newer' ? newer : before;
          let on = true; const gate = async r => { if (!on || !/request_id/.test(r.request().postData() || '')) return r.fallback(); await reaches(r).catch(() => {}); return r.abort('connectionreset').catch(() => {}); };
          await p.route('**/api/call', gate); await enter(p, sel, lost); await p.click('[data-action=' + button + ']'); await refused(p, 'not_known'); await p.focus(sel); on = false; await statusIs(p, 'saved, once'); await enter(p, sel, last);
          if (how === 'stay') { await blur(p); await p.waitForTimeout(3500); } else if (how === 'link') { await route(p, '#/home'); await route(p, hash); } else await reloaded(p);
          const value = await p.inputValue(sel), said = await text(p, '#status'); await p.click('[data-action=' + button + ']'); await statusIs(p, name === 'Resume from' ? ' set to ' : ' saved'); await p.unroute('**/api/call', gate);
          const now = await stored(), ok = value === last && now === last && !/elsewhere|in place of/i.test(said); seen.push({name, which, how, ok, ...(ok ? {} : {value, now, last, said})});
        }
        check('At ' + width + ' px a value entered after the page has found its lost save stays and is saved, also the value from before ' + JSON.stringify(seen.filter(x => !x.ok)), seen.length === 12 && seen.every(x => x.ok));
        return seen.length + ' values, each stored as entered last';
      });
      await step(p, 'At ' + width + ' px move the first episode in Up Next down; the request never arrives, and Infra resets the run. From the page as it still stands choose "Move down" again, remove an episode, and confirm "Clear Up Next?".', 'Nothing of it is stored, and the page says that Tidepool was started over.', async () => {
        const seen = [];
        for (const second of ['down', 'unqueue', 'clear']) {
          await route(p, '#/home'); await route(p, '#/upnext'); const never = r => /request_id/.test(r.request().postData() || '') ? r.abort('connectionreset') : r.fallback();
          await p.route('**/api/call', never); await p.click('[data-queue] [data-row-menu]'); await inDialog(p, '[data-action=down]'); await refused(p, 'connection_lost');
          if (second === 'clear') await p.click('[data-action=clear-queue]'); else await p.click('[data-queue] [data-row-menu]');
          assert.equal((await rv.infra.call('env.reset', {expected_version: await rv.version()})).status, 'ready'); const order = await queue(rv), v = await moved(); await p.unroute('**/api/call', never);
          await inDialog(p, second === 'clear' ? OKAY : '[data-action=' + second + ']'); await refused(p, 'stale_version');
          const said = await text(p, '#status'), ok = /Tidepool was started over meanwhile/.test(said) && same(await queue(rv), order) && await moved() === v; seen.push({second, ok, ...(ok ? {} : {said, moved: await moved() - v})});
        }
        check('At ' + width + ' px a press on a page from before a reset is not made, and the page says why ' + JSON.stringify(seen.filter(x => !x.ok)), seen.length === 3 && seen.every(x => x.ok));
        return seen.length + ' presses, none made';
      });
      const held = await open(rv, width === 390 ? PHONE : undefined, {hasTouch: true}), cdp = await held.context().newCDPSession(held);
      await step(held, 'At ' + width + ' px on Family plan change an explicit-content switch, by pressing it, or another member\'s by a press or from the keyboard. While the page saves, put the finger, and in a second round the mouse button, down on the switch, and lift it once the controls are back' + (width === 390 ? '. Do the same beside the switch, where the page then brings the switch under the finger; and confirm Remove for the last member with a switch under the confirmation, and do the same on that spot' : '') + '.',
        'Only the first change is made. The next press on the same switch works.', async () => {
        const seen = [];
        const down = (by, x, y) => by === 'finger' ? cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y}]}) : held.mouse.move(x, y).then(() => held.mouse.down());
        const up = by => by === 'finger' ? cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}) : held.mouse.up();
        const at = (x, y) => held.evaluate(([x, y]) => { const n = document.elementFromPoint(x, y)?.closest('[data-action=filter]'); return n && {member: n.dataset.member, off: n.disabled}; }, [x, y]);
        const rounds = ['finger', 'mouse'].flatMap(by => ['same', 'keyboard', 'other row', ...(width === 390 ? ['beside', 'confirm'] : [])].map(first => [by, first])); let slow = 0;
        for (let k = 0; k < rounds.length; k++) {
          const [by, first] = rounds[k];
          await route(held, '#/home'); await route(held, '#/family'); let x, y;
          const all = held.locator('[data-action=filter]');
          if (first === 'confirm') {
            await held.locator('[data-action=remove-member]').last().evaluate(e => e.click()); await held.waitForSelector('dialog[open] ' + OKAY);
            const b = await held.locator('dialog[open] ' + OKAY).boundingBox();
            [x, y] = await all.nth(await all.count() - 2).evaluate((n, b) => { scrollBy(0, n.getBoundingClientRect().top + n.offsetHeight / 2 - b.y - b.height / 2); const r = n.getBoundingClientRect(); return [Math.min(Math.max(r.left + r.width / 2, b.x + 6), b.x + b.width - 6), r.top + r.height / 2]; }, b);
          } else {
            await all.nth(0).evaluate(e => e.scrollIntoView({block: 'center'})); const b = await all.nth(0).boundingBox(), on = await all.nth(0).getAttribute('aria-checked') === 'true';
            // At 390 px the line above the member's own switch takes one row more or less when it changes, and the switch
            // moves by 18 of its 32 px: the press is on the part that is a switch before and after, or beside it, on a part
            // that is a switch only after.
            [x, y] = [b.x + b.width / 2, b.y + (first === 'beside' ? (on ? -6 : b.height + 6) : first === 'same' ? (on ? 6 : b.height - 6) : b.height / 2)];
          }
          const before = await moved(); let release; const gate = new Promise(z => { release = z; });
          let has; const got = new Promise(z => { has = z; });
          const late = async r => { if (!/request_id/.test(r.request().postData() || '')) return r.fallback().catch(() => {}); const answer = await reaches(r); has(); await gate; return r.fulfill({response: answer}).catch(() => {}); };
          await held.route('**/api/call', late); const pressed = Date.now();
          if (first === 'keyboard') { await all.nth(1).focus(); await held.keyboard.press('Enter'); }
          else if (first === 'other row' || first === 'beside') { const b = await all.nth(first === 'beside' ? 0 : 1).boundingBox(); await down(by, b.x + b.width / 2, b.y + b.height / 2); await up(by); }
          else { await down(by, x, y); await up(by); }
          await held.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'true'); await got;
          const under = await at(x, y); await down(by, x, y); const took = Date.now() - pressed; release(); await settled(held); const later = await at(x, y);
          await up(by); await held.waitForTimeout(500); await settled(held); const made = await moved() - before; await held.unroute('**/api/call', late);
          // An answer more than 1 s after the press is a late one, after which the switch at the finger may move (isLate()): when
          // Tidepool itself took that long, the round says nothing and is done again, at most five times in all.
          if (took > 850 && slow++ < 5) { k--; continue; }
          // The guard against a second press on one spot has ended; this press is a new one.
          await held.waitForTimeout(1600); await down(by, x, y); await up(by); await held.waitForTimeout(500); await settled(held); const next = await moved() - before - made;
          seen.push({by, first, took, under, later, made, next, ok: (first === 'beside' ? !under : !!under?.off && later?.member === under.member) && later?.off === false && made === 1 && next === 1});
        }
        check('At ' + width + ' px a press that begins while the controls are off does nothing when it ends after they are back ' + JSON.stringify(seen.filter(x => !x.ok)), seen.length === (width === 390 ? 10 : 6) && seen.every(x => x.ok));
        return seen.length + ' presses held, and the next press works each time' + (slow ? '; rounds repeated because Tidepool answered late: ' + slow : '');
      });
      await held.context().close();
    }

    // ================= Run M, continued: presses after a scroll or a redraw, refusals that stay, a reset =================
    sequence('presses', 'Presses after a script\'s scroll and after a redraw; a refusal that stays; a reset that is said; a switch pressed twice', null);
    for (const width of [1280, 390]) {
      const finger = width === 390, at = 'At ' + width + ' px, ' + (finger ? 'by finger, ' : 'with the mouse, '), size = height => ({width, height});
      await rv.infra.call('env.reset', {expected_version: await rv.version()});
      const p = await open(rv, size(420), {hasTouch: finger}), filters = p.locator('#page [data-action=filter]');
      // A press at a place, without moving the mouse there first.
      const press = async (x, y) => { if (finger) await p.touchscreen.tap(x, y); else { await p.mouse.down(); await p.mouse.up(); } };
      const go = async (x, y) => { if (finger) await p.touchscreen.tap(x, y); else await p.mouse.click(x, y); };
      const middle = x => x.evaluate(e => { e.scrollIntoView({block: 'center'}); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      const opened = () => p.evaluate(() => document.querySelector('dialog').open), shut = () => p.evaluate(() => document.querySelector('dialog').close());
      const drawnAnew = n => p.waitForFunction(n => Number(document.querySelector('#app').dataset.syncs || 0) > n, n, {polling: 'raf'}), draws = () => p.evaluate(() => Number(document.querySelector('#app').dataset.syncs || 0));
      const filterOf = async id => (await family(rv)).members.find(m => m.member_id === id).explicit_filter;
      const list = () => p.evaluate(() => { const x = document.querySelector('[data-refusals]'); return x && !x.hidden ? x.innerText.replace(/\s+/g, ' ').trim() : ''; });
      const elsewhere = () => rv.write('tidepool.progress.set', {id: PRIYA, episode_id: 'ep-kettletheory-053', state: 'in_progress', position_s: 60 + Math.floor(Math.random() * 600)});
      await step(p, at + 'in a low window, let a script bring the ⋯ of eight episodes to the middle of the window one after the other, and press each at once. Then find songs for a new playlist and click eight Add buttons, one after the other.', 'Every press opens its menu, and every song is added.', async () => {
        await route(p, '#/show/show-harborhours'); const dots = p.locator('#page [data-episode-menu]'); let menus = 0;
        for (let i = 2; i < 10; i++) { await go(...await middle(dots.nth(i))); await p.waitForTimeout(60); if (await opened()) menus++; await shut(); await p.waitForTimeout(40); }
        const made = await rv.write('tidepool.playlists.create', {id: PRIYA, name: 'Pressed ' + width, visibility: 'private'});
        await route(p, '#/playlist/' + made.playlist_id); await p.fill('[name=add-query]', 'a'); await click(p, '[data-action=find-songs]');
        const songs = (await ids(p, '#page [data-add]', 'data-add')).slice(2, 10);
        for (const id of songs) { await p.locator('[data-add="' + id + '"]').click(); await p.waitForTimeout(80); await settled(p); }
        const has = (await playlist(rv, made.playlist_id)).tracks.map(t => t.track_id), added = songs.filter(x => has.includes(x)).length;
        check('At ' + width + ' px no press is lost after a script\'s scroll, by place or by the control ' + JSON.stringify({menus, added}), menus === 8 && added === 8);
        return menus + ' menus opened, ' + added + ' songs added';
      });
      await p.setViewportSize(size(finger ? 844 : 900));
      await step(p, at + 'open a playlist by its link and press its first ⋯, and open the question "Clear Up Next?" and press Cancel: 0, 100, 300 and 600 ms after each has appeared, once by place and once by the control.', 'Every press works.', async () => {
        const lost = []; let n = 0;
        for (const wait of [0, 100, 300, 600]) for (const by of ['place', 'control']) {
          const hit = async sel => { const x = p.locator(sel).first(); await x.waitFor(); await settled(p); await p.waitForTimeout(wait); if (by === 'control') return x.click(); const b = await x.boundingBox(); await go(b.x + b.width / 2, b.y + b.height / 2); };
          await route(p, '#/library/playlists'); await p.locator('#page a[href="#/playlist/pl-priya-focus"]').first().click(); await p.waitForFunction(() => document.querySelector('#app').dataset.rendered === '#/playlist/pl-priya-focus');
          await hit('#page [data-track-menu]'); await p.waitForTimeout(80); n++; if (!await opened()) lost.push(['page', by, wait]); await p.keyboard.press('Escape');
          await route(p, '#/upnext'); await p.locator('[data-action=clear-queue]').click();
          await hit('dialog[open] [data-action=dialog-cancel]'); await p.waitForTimeout(80); n++; if (await opened()) lost.push(['question', by, wait]); await p.keyboard.press('Escape');
        }
        check('At ' + width + ' px every press just after a page or a question appears works ' + JSON.stringify(lost), n === 16 && lost.length === 0);
        return n + ' presses, none lost';
      });
      await step(p, at + 'rest on a family member\'s explicit-content switch while that member is removed elsewhere and the next member\'s switch comes to the same place; press once, or twice, up to ' + (finger ? '0.6' : '2') + ' s after the redraw. Then the same with a change that leaves the member there, with a script\'s scroll before the press, and ' + (finger ? '1' : '2') + ' s after a stopped press.', 'The other member\'s switch takes neither press, and the page says so; the member\'s own switch, one scrolled to, and a later press work.', async () => {
        const seen = [];
        for (const waits of [...(finger ? [[100], [600]] : [[0], [600], [2000]]), [400, 300], [300, 600]]) {
          await rv.infra.call('env.reset', {expected_version: await rv.version()}); await route(p, '#/home'); await route(p, '#/family');
          // Near the foot of the window: what stands above stays in place, and the next member's row comes up.
          await middle(filters.nth(1)); const [x, y] = await filters.nth(1).evaluate(e => { scrollBy(0, e.getBoundingClientRect().bottom - innerHeight + 40); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
          const who = await filters.nth(1).getAttribute('data-member'); if (!finger) await p.mouse.move(x, y); await p.waitForTimeout(100);
          const n = await draws(); await rv.write('tidepool.members.remove', {id: who}); const v = await moved(); await drawnAnew(n);
          const under = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('[data-action=filter]')?.dataset.member || null, [x, y]);
          for (const wait of waits) { await p.waitForTimeout(wait); await press(x, y); }
          await p.waitForTimeout(300); await settled(p); const wrote = await moved() - v, said = /Your press did nothing/.test(await text(p, '#status'));
          let later = 1; if (waits.length > 1) { await p.waitForTimeout(1600); await press(x, y); await p.waitForTimeout(400); await settled(p); later = await moved() - v - wrote; }
          seen.push({waits, other: !!under && under !== who, wrote, said, later});
        }
        const works = {};
        for (const what of ['same member', 'scrolled to']) {
          await rv.infra.call('env.reset', {expected_version: await rv.version()}); await route(p, '#/home'); await route(p, '#/family');
          let [x, y] = await middle(filters.nth(1)); const who = await filters.nth(1).getAttribute('data-member'); if (!finger) await p.mouse.move(x, y); await p.waitForTimeout(100);
          const n = await draws(); if (what === 'same member') await rv.write('tidepool.filters.update', {id: who, patch: {explicit_filter: !await filterOf(who)}}); else await elsewhere();
          const v = await moved(); await drawnAnew(n);
          // Another member's switch, brought to the very same place by a script.
          if (what === 'scrolled to') await filters.nth(2).evaluate((e, y) => { const r = e.getBoundingClientRect(); scrollBy(0, r.top + r.height / 2 - y); }, y);
          await press(x, y); await p.waitForTimeout(400); await settled(p); works[what] = await moved() - v;
        }
        check('At ' + width + ' px a redraw gives no press to another record\'s control, nor the second press after a stopped one ' + JSON.stringify(seen), seen.every(x => x.other && x.wrote === 0 && x.said && x.later === 1));
        check('At ' + width + ' px the same record\'s control drawn anew, and one a script scrolled to, take the press ' + JSON.stringify(works), works['same member'] === 1 && works['scrolled to'] === 1);
        return JSON.stringify(seen) + ' ' + JSON.stringify(works);
      });
      await step(p, at + 'press Sam\'s explicit-content switch just after a change made elsewhere, then Noor\'s; open Home and Downloads; load the page again; press Sam\'s switch again. Then have it refused once more and press Dismiss.', 'Sam\'s change was refused and Noor\'s saved. That Sam\'s was not saved stays on every page, by name, until it is made again or dismissed.', async () => {
        await rv.infra.call('env.reset', {expected_version: await rv.version()}); await route(p, '#/home'); await route(p, '#/family');
        const sam = filters.nth(1), noor = filters.nth(2), before = [await filterOf('mem-sam'), await filterOf('mem-noor')];
        await elsewhere(); await sam.click(); await noor.click(); await statusIs(p, 'Explicit content for Noor: '); await p.waitForTimeout(300);
        const said = await text(p, '#status'), now = [await filterOf('mem-sam'), await filterOf('mem-noor')], kept = [await list()];
        // Scrolled away from the list, the status line says so in one line; at the top of the page the list itself is there.
        const seenAt = async y => { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(150); return p.evaluate(() => { const l = document.querySelector('[data-refusals]').getBoundingClientRect(), n = document.querySelector('[data-see-list]'), r = n?.getBoundingClientRect(); return {list: l.top >= 0 && l.bottom <= innerHeight, line: r && r.height > 0 && r.height < 30 && r.top >= 0 ? n.textContent : '', fits: document.documentElement.scrollWidth <= innerWidth}; }); };
        const away = await seenAt(600), top = await seenAt(0);
        const inView = !away.list && away.line === '1 change not saved. See the top of this page.' && top.list && top.line === '' && away.fits && top.fits;
        await route(p, '#/home'); kept.push(await list()); await route(p, '#/downloads'); await p.waitForTimeout(3500); kept.push(await list()); await p.reload(); await after(p, 0); kept.push(await list());
        check('At ' + width + ' px a refusal stays, by name, through a later success, other pages and a reload ' + JSON.stringify({said, kept, away, top}), now[0] === before[0] && now[1] !== before[1] && inView && kept.every(x => x.startsWith('Explicit content for Sam: not saved.')));
        await route(p, '#/family'); await sam.click(); await statusIs(p, 'Explicit content for Sam: '); const again = [await list(), await filterOf('mem-sam')];
        await elsewhere(); await sam.click(); await refused(p, 'stale_version'); const named = await list(); await p.locator('[data-action=dismiss-refusals]').click(); await p.waitForTimeout(100); const gone = [await list(), await text(p, '#status')];
        check('At ' + width + ' px it goes when the change is made again, and when it is dismissed ' + JSON.stringify({again, named, gone}), again[0] === '' && again[1] !== before[0] && named.startsWith('Explicit content for Sam: not saved.') && gone[0] === '' && !/Something changed/.test(gone[1]));
        return '"' + kept[0] + '"';
      });
      await step(p, at + 'have a change refused, then save another one: of the same song\'s clean version, another person\'s invitation, another new playlist, the opposite move of an episode and of a song, another field of a playlist and of a show. Then have a place to resume from and an explicit-content switch refused, and save another place and the switch the other way.', 'What was refused stays named after a different change is saved, seven times. The two of the same field of the same record are settled by the later value.', async () => {
        const seen = {}, pick = action => p.locator('dialog[open] [data-action=' + action + ']').click(), submit = () => p.locator('#page form [type=submit]').last().click();
        const both = async (name, hash, one, then) => { await route(p, '#/home'); await route(p, hash); await elsewhere(); await one(); await refused(p, 'stale_version'); const named = (await list()).split(': not saved')[0], v = await moved(); await p.waitForTimeout(1600);
          await then(); await p.waitForFunction(() => !document.querySelector('#status').dataset.error); await settled(p); seen[name] = {named, saved: await moved() - v === 1, stays: (await list()).includes(named)}; if (await list()) await p.locator('[data-action=dismiss-refusals]').click(); };
        await rv.infra.call('env.reset', {expected_version: await rv.version()}); for (const id of ['mem-kai', 'mem-noor']) await rv.write('tidepool.members.remove', {id});
        const pair = await rv.write('tidepool.playlists.create', {id: PRIYA, name: 'Pair', visibility: 'private'});
        const find = async () => { await p.fill('[name=add-query]', 'Kinda Like a Big Deal'); await click(p, '[data-action=find-songs]'); };
        await route(p, '#/playlist/' + pair.playlist_id); await find();
        await elsewhere(); await p.locator('[data-add=tr-gutterglow-04]').click(); await refused(p, 'stale_version'); const song = (await list()).split(': not saved')[0]; await p.locator('[data-add=tr-gutterglow-04c]').click(); await statusIs(p, 'Added “'); seen['clean version'] = {named: song, saved: true, stays: (await list()).includes(song)}; await p.locator('[data-action=dismiss-refusals]').click({timeout: 1000}).catch(() => {});
        const invite = at => async () => { await p.locator('#page [data-form=invite] select').selectOption({index: at}); await p.locator('[data-action=invite]').click(); };
        await both('invitation', '#/family', invite(1), invite(2));
        const named = name => async () => { await p.fill('#page [name=name]', name); await submit(); };
        await both('new playlist', '#/playlist-new', named('One'), named('Two'));
        const episode = way => async () => { await p.locator('.qrow [data-row-menu]').nth(1).click(); await pick(way); }, track = way => async () => { await p.locator('#page [data-track-menu]').nth(1).click(); await pick(way); };
        await both('episode moved', '#/upnext', episode('down'), episode('up')); await both('song moved', '#/playlist/pl-priya-focus', track('move-down'), track('move-up'));
        await both('playlist', '#/playlist/pl-priya-focus/settings', named('Another name'), async () => { await p.fill('#page [name=name]', await p.evaluate(() => document.querySelector('#page [name=name]').defaultValue)); await p.fill('#page [name=description]', 'Only this'); await submit(); });
        const downloads = p.locator('#page [name=auto_download_count]'), days = p.locator('#page [name=auto_delete_days]'), save = () => p.locator('[data-action=save-follow-settings]').click(), drawn = x => x.evaluate(e => [...e.options].findIndex(o => o.defaultSelected));
        await both('show', '#/show/show-harborhours', async () => { await downloads.selectOption({index: 5}); await save(); }, async () => { await downloads.selectOption({index: await drawn(downloads)}); await days.selectOption({index: (await drawn(days) + 1) % 3}); await save(); });
        const resume = to => async () => { await p.fill('#page [name=position]', to); await p.locator('[data-action=set-position]').click(); };
        await both('resume', '#/episode/ep-kettletheory-053', resume('8:20'), resume('9:10'));
        await both('switch', '#/family', () => filters.nth(1).click(), async () => { await rv.write('tidepool.filters.update', {id: 'mem-sam', patch: {explicit_filter: !await filterOf('mem-sam')}}); const n = await draws(); await drawnAnew(n); await filters.nth(1).click(); await statusIs(p, 'Explicit content for Sam: '); }).catch(e => { seen.switch = {error: e.message.slice(0, 120)}; });
        const settledBy = ['resume', 'switch'], wrong = Object.entries(seen).filter(([k, x]) => !x.named || (k !== 'switch' && !x.saved) || x.stays === settledBy.includes(k));
        check('At ' + width + ' px a refusal is settled only by a later change of the same field of the same record ' + JSON.stringify(wrong), Object.keys(seen).length === 9 && !wrong.length);
        return JSON.stringify(seen);
      });
      await step(p, at + 'lose the answers to two, then to three explicit-content switches, one after the other, before they reach Tidepool; then change something elsewhere. Then lose two and let the third be saved. Then have a change refused and load the page again while it is being read.', 'Every change that was not saved is named, also after the reload; nothing is saved but the third.', async () => {
        const lose = async members => { await p.route('**/api/call', r => r.request().postDataJSON().arguments?.request_id ? r.abort() : r.continue()); p.expected.push(/ERR_|Failed to load resource/);
          for (const m of members) { await p.locator('#page [data-action=filter][data-member=mem-' + m + ']').click(); await statusIs(p, 'keeps checking'); await p.waitForTimeout(1600); } };
        const seen = {}, values = async () => JSON.stringify(await Promise.all(['mem-sam', 'mem-noor', 'mem-kai'].map(filterOf)));
        const fresh = async () => { await rv.infra.call('env.reset', {expected_version: await rv.version()}); await route(p, '#/home'); await route(p, '#/family'); };
        for (const n of [2, 3]) { await fresh(); const was = await values(); await lose(['sam', 'noor', 'kai'].slice(0, n)); await elsewhere(); await p.unroute('**/api/call'); await statusIs(p, 'was not saved'); await p.waitForTimeout(200); seen[n] = [(await list()).split(': not saved')[0], await values() === was]; }
        await fresh(); const was = JSON.parse(await values()); await lose(['sam', 'noor']); await p.unroute('**/api/call'); await p.locator('#page [data-action=filter][data-member=mem-kai]').click(); await statusIs(p, 'Explicit content for Kai: '); seen.saved = [(await list()).split(': not saved')[0], await values() === JSON.stringify([was[0], was[1], !was[2]])];
        await fresh(); await elsewhere(); await p.route('**/api/call', async r => { if (!r.request().postDataJSON().arguments?.request_id) await new Promise(z => setTimeout(z, 1200)); await r.continue().catch(() => {}); });
        await filters.nth(1).click(); await p.waitForFunction(() => document.querySelector('#status').textContent.includes('Reading the page again')); await p.unroute('**/api/call'); await p.reload(); await after(p, 0); await p.waitForTimeout(300); seen.reload = [(await list()).split(': not saved')[0], true];
        const all = ['Explicit content for Sam', 'Explicit content for Noor', 'Explicit content for Kai'], want = {2: all.slice(0, 2), 3: all, saved: all.slice(0, 2), reload: all.slice(0, 1)};
        const wrong = Object.keys(want).filter(k => JSON.stringify(seen[k]?.[0].split('; ').sort()) !== JSON.stringify([...want[k]].sort()) || !seen[k][1]);
        check('At ' + width + ' px every change that was lost is named ' + JSON.stringify({wrong, seen}), !wrong.length);
        return JSON.stringify(seen);
      });
      // Two places are read from one look at the page, and the second is pressed after the first has done its work.
      const place = async x => { const b = await x.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
      const space = () => p.evaluate(() => ({above: Math.round(document.querySelector('[data-room=above]')?.offsetHeight || 0), y: Math.round(scrollY)}));
      const toTop = async () => { await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(300); };
      await step(p, at + 'in a tall window with the page at its top and Priya\'s switch refused, read where Priya\'s and Sam\'s explicit-content switches are. Press Priya\'s again, or Dismiss, and press the place read for Sam\'s 0, 300 and 1500 ms later. Do it three times over without leaving the page; then scroll a little, scroll on, and open another page.', 'Sam\'s switch changes each time, and nobody else\'s. The space the list leaves stays as tall as the list was, goes as the page is scrolled with the rows moving only by the scroll, and is not on another page.', async () => {
        await p.setViewportSize(size(1800)); await rv.infra.call('env.reset', {expected_version: await rv.version()}); await route(p, '#/home'); await route(p, '#/family');
        const who = async () => Object.fromEntries((await family(rv)).members.map(m => [m.member_id, m.explicit_filter])), wrong = [], tall = []; let last = '';
        for (const round of [1, 2, 3]) for (const how of ['saved', 'Dismiss']) for (const wait of round === 1 ? [0, 300, 1500] : [0]) {
          await p.waitForTimeout(1600); await elsewhere(); await filters.nth(0).click(); await refused(p, 'stale_version'); await p.waitForTimeout(1600); await toTop();
          const first = await place(filters.nth(0)), second = await place(filters.nth(1)), list = await p.evaluate(() => document.querySelector('.not-saved').offsetHeight + document.querySelector('.tp-messages').offsetHeight);
          if (how === 'saved') { await go(...first); await statusIs(p, 'Explicit content for Priya: '); } else await p.locator('[data-action=dismiss-refusals]').click();
          const before = await who(); await p.waitForTimeout(wait); const {above} = await space(); tall.push(above); if (above > list) wrong.push([round, how, wait, 'space ' + above + ' for ' + list]);
          await go(...second); await p.waitForTimeout(400); await settled(p); const now = await who(), changed = Object.keys(now).filter(id => now[id] !== before[id]); last = changed.join();
          if (last !== 'mem-sam') wrong.push([round, how, wait, last || 'nobody']);
        }
        check('At ' + width + ' px a place read before the list went is still that of the same member ' + JSON.stringify({wrong, tall}), !wrong.length);
        await p.setViewportSize(size(1000)); await p.waitForTimeout(1600); await toTop(); await elsewhere(); await filters.nth(0).click(); await refused(p, 'stale_version'); await toTop(); await p.locator('[data-action=dismiss-refusals]').click(); await p.waitForTimeout(200);
        const top = () => p.evaluate(() => document.querySelector('#page h2').getBoundingClientRect().top), had = await space(), moves = [];
        for (const by of [30, 250]) { const was = await top(); await p.evaluate(by => scrollBy(0, by), by); await p.waitForTimeout(400); moves.push([by, Math.round(was - await top()), (await space()).above]); }
        await toTop(); await elsewhere(); await filters.nth(0).click(); await refused(p, 'stale_version'); await toTop(); await p.locator('[data-action=dismiss-refusals]').click(); await p.waitForTimeout(200); const again = await space(); await route(p, '#/downloads'); const other = await space();
        check('At ' + width + ' px that space goes with the scroll and is not on another page ' + JSON.stringify({had, moves, again, other}), had.above > 0 && moves.every(([by, moved]) => Math.abs(by - moved) <= 1) && moves[0][2] === had.above - 30 && moves[1][2] === 0 && again.above > 0 && other.above === 0);
        return JSON.stringify({pressed: tall.length, tall, moves});
      });
      await step(p, at + 'in a tall window with the page at its top, find songs for a new playlist and have the first Add refused. Read where the first three Add buttons are; press the first again, or Dismiss, and press the places read for the others 0 and 1500 ms later.', 'The songs meant are added, and no other.', async () => {
        await p.setViewportSize(size(1800)); const wrong = []; let n = 0;
        for (const how of ['saved', 'Dismiss']) for (const wait of [0, 1500]) {
          const made = await rv.write('tidepool.playlists.create', {id: PRIYA, name: 'Places ' + width + how + wait, visibility: 'private'});
          await route(p, '#/playlist/' + made.playlist_id); await p.fill('[name=add-query]', 'a'); await click(p, '[data-action=find-songs]'); await p.waitForTimeout(1600);
          const adds = p.locator('#page [data-add]'), want = (await ids(p, '#page [data-add]', 'data-add')).slice(0, 3); await elsewhere(); await adds.nth(0).click(); await refused(p, 'stale_version'); await p.waitForTimeout(1600); await toTop();
          const places = []; for (const i of [0, 1, 2]) places.push(await place(adds.nth(i)));
          if (how === 'saved') { await go(...places[0]); await statusIs(p, 'Added “'); } else { await p.locator('[data-action=dismiss-refusals]').click(); want.shift(); }
          for (const at of places.slice(1)) { await p.waitForTimeout(wait); await go(...at); n++; await p.waitForTimeout(400); await settled(p); }
          const has = (await playlist(rv, made.playlist_id)).tracks.map(t => t.track_id); if (has.join() !== want.join()) wrong.push([how, wait, {want, has}]);
        }
        check('At ' + width + ' px a place read before is still that of the same song ' + JSON.stringify(wrong), !wrong.length); await p.setViewportSize(size(finger ? 844 : 900));
        return n + ' places pressed, the song meant each time';
      });
      // The answer to the next change is lost, and the page finds out by itself whether it was saved.
      const lostPress = async (saves, pressIt) => {
        p.expected.push(/ERR_|Failed to load resource/);
        await p.route('**/api/call', async r => { if (!r.request().postDataJSON().arguments?.request_id) return r.continue().catch(() => {}); if (saves) await reaches(r).catch(() => {}); await r.abort().catch(() => {}); });
        await pressIt(); await p.waitForFunction(() => /keeps checking/.test(document.querySelector('#status').textContent)); await settled(p); await p.waitForTimeout(300);
      };
      const foundOut = async (saves, words) => { if (!saves) await elsewhere(); await p.unroute('**/api/call'); await p.waitForFunction(w => document.querySelector('#status').textContent.includes(w), saves ? words : 'was not saved', {timeout: 15000}); await settled(p); await p.waitForTimeout(300); };
      // The controls of this kind that can be pressed at their middle, each with its record and place.
      const pressable = (sel, attr) => p.evaluate(([sel, attr]) => [...document.querySelectorAll(sel)].map(e => { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, h = document.elementFromPoint(x, y); return h && e.contains(h) ? {id: e.getAttribute(attr), x, y} : null; }).filter(Boolean), [sel, attr]);
      const movedBy = (was, now) => was.flatMap(x => now.filter(y => y.id === x.id).map(y => Math.round(y.y - x.y)));
      await step(p, at + 'find songs for a new playlist, scroll to the end of the page and press an Add whose answer is lost. Scroll to the end again, read where the other Add buttons are, wait until the page finds out by itself whether the song was saved, and press the place read for another song. Once with the song saved, once not, and once in the middle of the songs.', 'The songs found stay where they are, and the song meant is added.', async () => {
        const wrong = [], seen = [];
        for (const [saves, where] of [[true, 'end'], [false, 'end'], [true, 'middle']]) {
          const made = await rv.write('tidepool.playlists.create', {id: PRIYA, name: 'Found out ' + width + where + saves, visibility: 'private'}), ADD = '#page [data-add]';
          const to = async () => { await p.evaluate(w => scrollTo(0, w === 'end' ? 1e6 : document.documentElement.scrollHeight / 2), where); await p.waitForTimeout(350); };
          await route(p, '#/playlist/' + made.playlist_id); await p.fill('[name=add-query]', 'a'); await click(p, '[data-action=find-songs]'); await p.waitForTimeout(1600); await to();
          const first = (await pressable(ADD, 'data-add')).at(-3);
          await lostPress(saves, () => go(first.x, first.y)); await to();
          const was = (await pressable(ADD, 'data-add')).filter(x => x.id !== first.id), aim = was[was.length >> 1];
          // At 390 px the row of the song added gets 12 px lower, as "Add" becomes "In playlist".
          await foundOut(saves, 'Added “'); const moved = movedBy(was, await pressable(ADD, 'data-add'));
          await go(aim.x, aim.y); await p.waitForTimeout(400); await settled(p);
          const has = (await playlist(rv, made.playlist_id)).tracks.map(t => t.track_id), want = saves ? [first.id, aim.id] : [aim.id];
          seen.push(moved.length); if (has.join() !== want.join() || moved.some(by => Math.abs(by) > 16)) wrong.push([where, saves, {want, has, moved}]);
        }
        check('At ' + width + ' px the songs found stay in place when the page finds out about a lost Add by itself ' + JSON.stringify(wrong), !wrong.length);
        return seen.join(', ') + ' other songs in sight, the song meant each time';
      });
      await step(p, at + 'on Family plan, press the last member\'s explicit-content switch and lose the answer. Scroll until that switch ends 70 px below the foot of the window, read where the others are, wait until the page finds out by itself whether it was saved, and press the place read for another member. Once saved, once not.', 'The page does not scroll, and the switch meant changes, nobody else\'s.', async () => {
        const wrong = [], FILTER = '#page [data-action=filter]', who = async () => Object.fromEntries((await family(rv)).members.map(m => [m.member_id, m.explicit_filter]));
        for (const saves of [false, true]) {
          await route(p, '#/home'); await route(p, '#/family'); await p.waitForTimeout(1600); const last = filters.last(), used = await last.getAttribute('data-member');
          await lostPress(saves, async () => go(...await middle(last)));
          await last.evaluate(e => scrollBy(0, e.getBoundingClientRect().bottom - innerHeight - 70)); await p.waitForTimeout(300);
          const was = (await pressable(FILTER, 'data-member')).filter(x => x.id !== used), aim = was.at(-1); await foundOut(saves, 'Explicit content for ');
          const moved = movedBy(was, await pressable(FILTER, 'data-member')), before = await who(); await go(aim.x, aim.y); await p.waitForTimeout(400); await settled(p);
          const now = await who(), changed = Object.keys(now).filter(id => now[id] !== before[id]).join(); if (changed !== aim.id || moved.some(Boolean)) wrong.push([saves, {aim: aim.id, changed, moved}]);
        }
        check('At ' + width + ' px the page does not scroll to the switch used when it finds out by itself ' + JSON.stringify(wrong), !wrong.length);
        return 'The switch meant changed both times';
      });
      // The three forms that open the page of their result: how each is filled, sent, and what it says and goes to.
      const FORMS = {
        create: ['#/playlist-new', () => p.fill('#page [name=name]', 'Late ' + width), '[data-action=create-playlist-submit]', 'Created “', '#/library', /^#\/playlist\/pl-\d+$/],
        edit: ['#/playlist/pl-priya-focus/settings', () => p.fill('#page [name=description]', 'Late words'), '[data-action=save-playlist]', 'Saved “', '#/playlist/pl-priya-focus', /^#\/playlist\/pl-priya-focus$/],
        plan: ['#/plan/duo', async () => {}, '[data-action=confirm-plan]', 'Tidepool Duo starts', '#/plan', /^#\/family$/]};
      const openForm = async kind => {
        const [hash, fill, button] = FORMS[kind]; await rv.infra.call('env.reset', {expected_version: await rv.version()});
        if (kind === 'plan') for (const m of (await family(rv)).members) if (m.member_id !== PRIYA && m.status === 'active') await rv.write('tidepool.members.remove', {id: m.member_id});
        await route(p, '#/home'); await route(p, hash); await fill(); const cancel = p.locator('#page a.pill').filter({hasText: /^(Cancel|Close)$/}); await cancel.waitFor(); await cancel.scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
        return [p.locator(button), cancel];
      };
      const answerAfter = ms => p.route('**/api/call', async r => { if (!r.request().postDataJSON().arguments?.request_id) return r.continue().catch(() => {}); const x = await reaches(r); await new Promise(done => setTimeout(done, ms)); await r.fulfill({response: x}).catch(() => {}); });
      const address = () => p.evaluate(() => location.hash);
      await step(p, at + 'send Create playlist, Edit details and a change of plan, once with the answer 2.5 s late and once with the answer lost, so that the page finds out by itself. Read where Cancel is while the answer is open, wait for the result, press the send button\'s place and then Cancel\'s. Once more, and press Cancel itself 1.3 s after sending.', 'The form stays and says what was saved, with a link to the page that shows it. It cannot be sent again, and Close stands where Cancel was and leaves the form; Create playlist is then empty again. While the answer is open, Cancel works again after 1 s.', async () => {
        const wrong = [];
        for (const how of ['late', 'lost']) for (const [kind, [hash, , , words, back, opens]] of Object.entries(FORMS)) {
          const [send, cancel] = await openForm(kind), from = await place(send);
          if (how === 'late') { await answerAfter(2500); await go(...from); await p.waitForTimeout(600); } else { await lostPress(true, () => go(...from)); await cancel.scrollIntoViewIfNeeded(); await p.waitForTimeout(200); }
          const c = await place(cancel), s = await place(send);
          if (how === 'late') { await statusIs(p, words); await settled(p); await p.unroute('**/api/call'); await p.waitForTimeout(200); } else await foundOut(true, words);
          let sent = 0; const count = r => { if (r.postData()?.includes('"request_id"')) sent++; };
          const stays = await address(), under = await p.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('a, button')?.textContent, c), link = await p.evaluate(() => document.querySelector('#page [data-action=open-result]')?.getAttribute('href') || '');
          p.on('request', count); await go(...s); await p.waitForTimeout(3600); const still = await address(); p.off('request', count);
          await go(...c); await p.waitForTimeout(300); await settled(p); const left = await address(); let again = '';
          if (kind === 'create') { await route(p, '#/playlist-new'); again = await p.inputValue('#page [name=name]'); }
          if (stays !== hash || still !== hash || under !== 'Close' || !opens.test(link) || sent || left !== back || again) wrong.push({how, kind, stays, under, link, sent, left, again});
        }
        const [send, cancel] = await openForm('create'); await answerAfter(3000); const c = await place(cancel); await send.click(); await p.waitForTimeout(1300); await go(...c); await p.waitForTimeout(300); const cancelled = await address();
        await statusIs(p, 'Created “'); await settled(p); await p.unroute('**/api/call'); const after = await address();
        check('At ' + width + ' px no form leaves its page by itself after a late answer ' + JSON.stringify({wrong, cancelled, after}), !wrong.length && cancelled === '#/library' && after === '#/library');
        return '6 late answers: the form stayed, was not sent again, and Close left it';
      });
      await step(p, at + 'send the same three forms with the answer after 0.5 s. Press the place of Cancel 0.2 s after sending, and again 0, 0.3 and 1 s after the result\'s page has opened. Then create a playlist and click a control of its page at once.', 'Cancel is off until the answer. The result\'s page opens, and a press meant for Cancel does nothing on it; the click on the control waits and works.', async () => {
        const wrong = []; let again = 0;
        for (const [kind, [, , , words, , opens]] of Object.entries(FORMS)) for (const wait of [0, 300, 1000]) {
          const [send, cancel] = await openForm(kind), c = await place(cancel); await answerAfter(500); await send.click(); await p.waitForTimeout(200);
          const off = await cancel.getAttribute('aria-disabled'); await go(...c); const held = await address();
          await statusIs(p, words);
          // On a busy computer the answer can take more than 1 s: then the form stays, which the step before this one is about.
          if (await p.locator('#page [data-action=open-result]').count()) { await p.unroute('**/api/call'); if (++again > 6) throw Error('no answer came within 1 s'); wrong.push({kind, wait, late: true}); continue; } await settled(p); await p.unroute('**/api/call');
          const page = await address(), v = await rv.version(), focus = () => p.evaluate(() => document.activeElement?.name || ''), had = await focus(); await p.waitForTimeout(wait); await go(...c); await p.waitForTimeout(300);
          const now = {page: await address(), dialog: await opened(), focus: await focus(), version: JSON.stringify(await rv.version()) === JSON.stringify(v)};
          if (off !== 'true' || held !== FORMS[kind][0] || !opens.test(page) || now.page !== page || now.dialog || now.focus !== had || !now.version) wrong.push({kind, wait, off, held, page, now});
        }
        const [send] = await openForm('create'); await send.click(); await p.waitForFunction(() => /^#\/playlist\/pl-\d+$/.test(location.hash)); await p.locator('#page [data-action=edit-playlist]').click(); await p.waitForTimeout(300); await settled(p); const clicked = await address();
        check('At ' + width + ' px a press meant for a form\'s Cancel does nothing on the page that has just opened ' + JSON.stringify({wrong, clicked}), wrong.every(x => x.late) && /\/settings$/.test(clicked));
        return (9 - again) + ' presses at the place of Cancel, none acted; a click on the new page\'s own control worked';
      });
      await step(p, at + 'leave Up Next open, with nothing typed, while Infra resets the run.', 'The page draws itself anew and says that Tidepool was started over.', async () => {
        await route(p, '#/upnext'); const n = await draws(); await rv.infra.call('env.reset', {expected_version: await rv.version()}); await drawnAnew(n); await p.waitForTimeout(3500);
        const said = await text(p, '#status'); await route(p, '#/home'); const next = await text(p, '#status');
        check('At ' + width + ' px a reset is said by the page it redraws ' + JSON.stringify({said, next}), said === 'Tidepool was started over. This page shows the current state.' && next === 'Up to date.');
        return '"' + said + '"';
      });
      await step(p, at + 'press a member\'s explicit-content switch twice, 60 to 500 ms apart; and twice, 2.5 s apart.', 'A quick double press counts once; a later press is a new one.', async () => {
        await route(p, '#/family'); const seen = [];
        for (const gap of [60, 150, 300, 500, 2500]) {
          const [x, y] = await middle(filters.nth(1)), v = await moved(); await p.waitForTimeout(100); if (!finger) await p.mouse.move(x, y);
          await press(x, y); await p.waitForTimeout(gap); await press(x, y); await p.waitForTimeout(600); await settled(p); seen.push({gap, changes: await moved() - v}); await p.waitForTimeout(1000);
        }
        check('At ' + width + ' px a switch pressed twice quickly changes once, and a later press changes it again ' + JSON.stringify(seen), seen.every(x => x.changes === (x.gap > 1000 ? 2 : 1)));
        return JSON.stringify(seen);
      });
      await p.context().close();
    }

    for (const [width, height] of [[320, 844], [390, 844], [768, 900], [1280, 900], [320, 420], [390, 420], [768, 420], [1280, 420]]) {
      const finger = width < 1000, REMOVE = '#page [data-action=remove-download]';
      await rv.infra.call('env.reset', {expected_version: await rv.version()});
      const p = await open(rv, {width, height}, {hasTouch: finger});
      const elsewhere = () => rv.write('tidepool.progress.set', {id: PRIYA, episode_id: 'ep-kettletheory-053', state: 'in_progress', position_s: 60 + Math.floor(Math.random() * 600)});
      await step(p, 'At ' + width + '×' + height + ', with one, with three and with three changes and one just refused, on Downloads: let a script scroll a Remove button into view at the top, the middle and the foot of the window and press it' + (finger ? ' by finger, with the mouse' : ' with the mouse') + ' and by the control; move through the buttons with Tab and Shift+Tab. Then put a Remove button, and on Family plan a switch, behind the words at the top of the screen and press the words. Press Dismiss.', 'Every press on a button scrolled to opens that download\'s own question; neither it nor one reached with Tab is under the words. A press on the words changes and opens nothing. The line that sends the person to the list is one line. Dismiss empties the list.', async () => {
        const lost = [], hidden = [], through = [], lines = []; let presses = 0, tabs = 0, words = 0;
        const removeRefused = async at => { await elsewhere(); await p.locator(REMOVE).nth(at).click(); await p.locator('dialog[open] [data-action=dialog-ok]').click(); await refused(p, 'stale_version'); await settled(p); };
        const frames = () => p.evaluate(() => new Promise(z => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(z)))));
        const under = x => x.evaluate(e => { const r = e.getBoundingClientRect(), m = document.querySelector('.tp-messages'), held = innerWidth > 860 ? document.querySelector('.tp-head') : m, b = held.getBoundingClientRect(); return getComputedStyle(held).position === 'sticky' && r.top < b.bottom - 0.5 && r.bottom > b.top; });
        const pressWords = async (name, x) => {
          const at = await x.evaluate(async e => { const m = document.querySelector('.tp-messages'), frames = () => new Promise(z => requestAnimationFrame(() => requestAnimationFrame(z)));
            for (let i = 0; i < 4; i++) { const b = m.getBoundingClientRect(), r = e.getBoundingClientRect(); scrollBy(0, r.top + r.height / 2 - (b.top + b.height / 2)); await frames(); }
            const b = m.getBoundingClientRect(), r = e.getBoundingClientRect(), y = r.top + r.height / 2; return {x: r.left + r.width / 2, y, behind: y > b.top && y < b.bottom}; });
          const v = await moved(), hash = await p.evaluate(() => location.hash); words++; if (finger) await p.touchscreen.tap(at.x, at.y); else await p.mouse.click(at.x, at.y); await p.waitForTimeout(400); await settled(p);
          const did = {behind: at.behind, wrote: await moved() - v, opened: await p.evaluate(() => document.querySelector('dialog').open), left: await p.evaluate(() => location.hash) !== hash}; if (!did.behind || did.wrote || did.opened || did.left) through.push([name, did]);
          if (did.opened) await p.keyboard.press('Escape');
        };
        const tryAll = async (name, n) => {
          let row = 11;
          for (const where of ['start', 'center', 'end']) for (const by of [...(finger ? ['finger'] : []), 'mouse', 'control']) {
            const x = p.locator(REMOVE).nth(++row); presses++;
            const id = await x.evaluate((e, where) => {
              window.pressed = null; if (!window.watched) { window.watched = true; document.addEventListener('click', c => { window.pressed ??= c.target.closest?.('[data-action=remove-download]')?.closest('[data-download-id]').dataset.downloadId || c.target.tagName; }, true); }
              e.scrollIntoView({block: where}); return e.closest('[data-download-id]').dataset.downloadId;
            }, where);
            if (row % 2) await frames(); const at = await x.boundingBox(), px = at.x + at.width / 2, py = at.y + at.height / 2;
            if (by === 'finger') await p.touchscreen.tap(px, py); else if (by === 'mouse') await p.mouse.click(px, py); else await x.click();
            await p.waitForTimeout(100); const covered = await under(x), got = await p.evaluate(() => ({id: window.pressed, open: document.querySelector('dialog').open}));
            if (got.id !== id || !got.open || covered) lost.push([name, where, by, got, covered]);
            if (got.open) { await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('dialog').open); await p.waitForTimeout(100); }
          }
          await p.locator(REMOVE).nth(16).focus();
          for (const [key, times] of [['Shift+Tab', 14], ['Tab', 8]]) for (let i = 0; i < times; i++) {
            await p.keyboard.press(key); await frames(); tabs++;
            const ok = await p.evaluate(() => { const e = document.activeElement, r = e.getBoundingClientRect(); return e !== document.body && r.top >= 0 && r.bottom <= innerHeight + 1 && [r.top + 2, r.bottom - 2].every(y => { const n = document.elementFromPoint(r.x + r.width / 2, y); return e.contains(n) || n?.contains(e); }); });
            if (!ok) hidden.push([name, key, i, await p.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return [document.activeElement.outerHTML.slice(0, 90), Math.round(r.top), Math.round(r.bottom), Math.round(document.querySelector('.tp-messages').getBoundingClientRect().bottom)]; })]);
          }
          await pressWords(name, p.locator(REMOVE).nth(14));
          const line = await p.evaluate(() => { const n = document.querySelector('[data-see-list]'); return n ? [n.textContent, n.getClientRects().length && n.offsetHeight < 30] : null; });
          if (line?.[0] !== (n === 1 ? '1 change' : n + ' changes') + ' not saved. See the top of this page.' || !line[1]) lines.push([name, line]);
        };
        // In a low window, so that the page is long enough to bring the switch up to the words.
        const switchBehind = async name => { await p.setViewportSize({width, height: 420}); await pressWords(name, p.locator('#page [data-action=filter]').nth(3)); await p.setViewportSize({width, height}); };
        await route(p, '#/downloads'); await removeRefused(5); await tryAll('one', 1);
        await route(p, '#/family'); for (const n of [1, 2]) { await elsewhere(); await p.locator('#page [data-action=filter]').nth(n).click(); await refused(p, 'stale_version'); await settled(p); } await p.waitForTimeout(1600); await switchBehind('switch, just refused');
        await route(p, '#/downloads'); await tryAll('three', 3); await removeRefused(6); await tryAll('three and one more, just refused', 4);
        await route(p, '#/family'); await switchBehind('switch');
        const inside = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
        await p.locator('[data-action=dismiss-refusals]').click(); await p.waitForTimeout(100); const gone = await p.evaluate(() => document.querySelector('[data-refusals]').hidden && !document.querySelector('[data-see-list]')?.getClientRects().length);
        check('At ' + width + '×' + height + ' nothing a script or Tab brings into view is under the words, and a press on the words does nothing ' + JSON.stringify({lost, hidden, through, lines, inside, gone}), !lost.length && !hidden.length && !through.length && !lines.length && inside && gone);
        return presses + ' presses, none lost; ' + tabs + ' buttons reached with Tab, none hidden; ' + words + ' presses on the words, nothing done';
      });
      await p.context().close();
    }

    // ================= Run M, widths: song tables beside the sidebar in a narrower window =================
    sequence('song-tables', 'Song tables beside the sidebar at 900 and 1024 px: the title keeps its place, the other columns give way', null);
    {
      await rv.infra.call('env.reset', {expected_version: await rv.version()});
      const p = await open(rv, {width: 900, height: 900}), TITLE = '#page .tracks .t-title strong';
      for (const width of [900, 1024]) await step(p, 'At ' + width + ' px open "Family car songs", Saved tracks, an album and the songs found for a playlist, and read the titles. Then open the menu of the first song of "Family car songs" and of Saved tracks.', 'Every title is shown whole or at least 150 px of it, no button of a row is cut off, and the menu names the album, who added the song and when.', async () => {
        await p.setViewportSize({width, height: 900}); const wrong = [], least = [];
        for (const [name, hash] of [['Family car songs', '#/playlist/pl-family-car'], ['Saved tracks', '#/saved'], ['an album', '#/album/alb-saltline-1'], ['songs found by a search', '#/search/a']]) {
          await route(p, hash);
          const rows = await p.evaluate(sel => [...document.querySelectorAll(sel)].map(e => {
            const all = document.createRange(); all.selectNodeContents(e); const cell = e.closest('td').getBoundingClientRect(), menu = e.closest('tr').querySelector('[data-track-menu]').getBoundingClientRect();
            const at = e.getBoundingClientRect(), shown = Math.min(at.right, cell.right) - at.left, x = document.elementFromPoint(menu.x + menu.width / 2, menu.y + menu.height / 2);
            return {title: e.textContent, shown: Math.round(shown), whole: all.getBoundingClientRect().width <= shown + 1, menu: menu.right <= innerWidth && (menu.y > innerHeight - 20 || !!x?.closest('[data-track-menu]'))};
          }), TITLE);
          least.push(name + ' ' + Math.min(...rows.map(x => x.shown)) + ' px'); if (!rows.length) wrong.push(name + ': no songs');
          wrong.push(...rows.filter(x => !x.menu || !x.whole && x.shown < 150).map(x => ({name, ...x})));
        }
        check('At ' + width + ' px the titles of the song tables can be read ' + JSON.stringify(wrong.slice(0, 4)), !wrong.length);
        const said = [];
        for (const hash of ['#/playlist/pl-family-car', '#/saved']) { await route(p, hash); await p.locator('#page [data-track-menu]').first().click(); said.push(await p.locator('dialog [data-track-facts]').innerText()); await p.keyboard.press('Escape'); }
        check('At ' + width + ' px a song\'s menu names what its row has no column for ' + JSON.stringify(said), / · Added by .+ on [A-Z][a-z]{2} \d+, \d{4}$/.test(said[0]) && / · Added on [A-Z][a-z]{2} \d+, \d{4}$/.test(said[1]));
        return least.join(', ') + '; ' + said.join('; ');
      });
      await step(p, 'Search for "the" at 861, 900 and 1024 px and for "Clipse" at 1100 and 1180 px, and open Songs.', 'Every clean song shows its whole "Clean version" mark, every explicit one its E, and every title can be read; the heading says that the rows are songs.', async () => {
        const wrong = [], seen = [];
        for (const [width, words] of [[861, 'the'], [900, 'the'], [1024, 'the'], [1100, 'Clipse'], [1180, 'Clipse']]) {
          await p.setViewportSize({width, height: 900}); await route(p, '#/search/' + words + '/songs');
          const got = await p.evaluate(() => {
            // How much of an element can be seen: its own width less what the boxes around it cut off.
            const share = e => { const all = document.createRange(); all.selectNodeContents(e); const at = all.getBoundingClientRect(); let left = at.left, right = at.right;
              for (let q = e; q.tagName !== 'TABLE'; q = q.parentElement) { const s = getComputedStyle(q); if (s.overflowX !== 'visible' && s.display !== 'contents') { const b = q.getBoundingClientRect(); left = Math.max(left, b.left); right = Math.min(right, b.right); } }
              return Math.round(Math.max(0, right - left) / at.width * 100); };
            const of = sel => [...document.querySelectorAll('#page .tracks.results ' + sel)].map(share);
            return {heading: document.querySelector('#page [data-section=songs] h3')?.textContent, songs: of('.t-title strong'), clean: of('.tag.clean'), explicit: of('.e')};
          });
          for (const [what, list] of [['title', got.songs], ['"Clean version"', got.clean], ['E', got.explicit]]) { const cut = list.filter(x => x < 99).length; if (!list.length || cut) wrong.push(width + ' px: ' + what + ' cut in ' + cut + ' of ' + list.length); }
          if (!/Songs/.test(got.heading || '')) wrong.push(width + ' px: no heading');
          seen.push(width + ' px: ' + got.songs.length + ' songs, ' + got.clean.length + ' clean versions, ' + got.explicit.length + ' explicit');
        }
        check('A clean song found by a search can be told from its explicit twin from 861 to 1180 px ' + JSON.stringify(wrong), !wrong.length);
        return seen.join('; ');
      });
      await p.context().close();
    }
    // ================= Run M, unclear answers: an error of the Host says nothing about a write =================
    sequence('unclear-answers', 'A change whose answer was lost and whose repeat the Host refuses; an error as the first answer; an error that lasts, and the way out', null);
    const uv = await host('browser-tidepool-unclear');
    const HOST400 = [400, '{"code":-32603,"message":"Internal local environment error"}'], HOST403 = [403, 'Business operation not permitted'], DROP = 'the connection drops';
    // Tidepool gets the first request of a page (arrives) and its answer is dropped, left open (hold) or replaced by an error (first);
    // so are those of its repeats up to `lost`. While `refusing`, every later repeat gets `error` and never reaches Tidepool. What has
    // another request ID passes.
    const unclear = async (p, {lost = 1, first = null, arrives = true, hold = false, error = HOST400, refusing = true} = {}) => {
      const x = {calls: [], refused: 0, refusing, error, others: () => x.calls.filter(c => c.id !== x.calls[0].id).length};
      const say = (r, answer) => answer === DROP ? r.abort('connectionreset').catch(() => {}) : tell(r, answer), tell = (r, [status, text]) => r.fulfill({status, contentType: 'application/json', body: JSON.stringify({error: text})}).catch(() => {});
      x.handler = async r => {
        const d = r.request().postDataJSON(); if (!d.arguments?.request_id) return r.fallback();
        const n = x.calls.push({id: d.arguments.request_id, tool: d.name}), own = d.arguments.request_id === x.calls[0].id;
        if (own && n <= lost) { if (arrives) await reaches(r); x.reached = true; return first ? say(r, first) : hold ? null : r.abort('connectionreset').catch(() => {}); }
        if (own && x.refusing) { x.refused++; return say(r, x.error); }
        return r.fallback();
      };
      await p.route('**/api/call', x.handler); x.end = () => p.unroute('**/api/call', x.handler);
      return x;
    };
    const until = async (fn, ms = 15000) => { for (const t = Date.now(); Date.now() - t < ms; await new Promise(z => setTimeout(z, 50))) if (await fn()) return true; return false; };
    const says = (p, re, ms) => until(async () => re.test(await text(p, '#status')), ms);
    const notSavedList = p => p.evaluate(() => { const x = document.querySelector('[data-refusals]'); return x.hidden ? '' : x.innerText.replace(/\s+/g, ' ').trim(); });
    const noFilter = async id => (await uv.agent.call('tidepool.family.get')).members.find(m => m.member_id === id).explicit_filter;
    const revision = async () => (await uv.version()).revision, writeKept = p => p.evaluate(() => sessionStorage.getItem('tidepool.write'));
    const twicePort = PORT_BASE + hosts.length, twiceAt = hosts.length;
    for (const width of [1360, 390]) {
      const p = await open(uv, width === 390 ? PHONE : DESKTOP, width === 390 ? {hasTouch: true, isMobile: true} : {}), at = 'At ' + width + ' px ';
      p.expected.push(/ERR_CONNECTION_RESET|ERR_ABORTED|status of 40[03]|Failed to load resource/);
      const push = sel => { const l = p.locator(sel).first(); return width === 390 ? l.tap() : l.click(); };
      const choose = async sel => { await p.waitForSelector('dialog[open] ' + sel); await push('dialog[open] ' + sel); };
      const songs = async () => (await playlist(uv, 'pl-priya-focus')).tracks.map(t => t.track_id);
      // [name, page, press, what Tidepool holds, what it holds once the change was made once]
      let song;
      const UNCLEAR = [
        ['Create playlist', '#/playlist-new', async name => { await p.fill('[data-form=playlist-settings] [name=name]', name); await push('[data-action=create-playlist-submit]'); },
          async name => (await uv.agent.call('tidepool.playlists.list', {id: PRIYA})).playlists.filter(x => x.name === name).length, () => 1],
        ['Move down in a playlist', '#/playlist/pl-priya-focus', async () => { await push('[data-track-menu="' + song + '"]'); await choose('[data-action=move-down]'); }, songs, b => [b[1], b[0], ...b.slice(2)]],
        ['the explicit-content switch', '#/family', () => push('[data-action=filter][data-member="mem-noor"]'), () => noFilter('mem-noor'), b => !b]];
      const begin = async (hash, read, name) => { await route(p, '#/home'); await route(p, hash); song = (await songs())[0]; return {was: await read(name), rev: await revision()}; };
      for (const [what, hash, press, read, once] of UNCLEAR) {
        await step(p, at + 'use ' + what + '; Tidepool makes the change, the answer is lost, and the Host refuses the page\'s repeat with an error: straight after the press, at the 3 s check, and after the page is loaded again. Use it again while the Host refuses; then let the repeat through.',
          'The page says that it is not known yet, never that the change was not saved. The second use is not sent as a new change. Then the page says that the change was saved, once.', async () => {
          const seen = [];
          for (const how of ['straight', 'check', 'reload']) {
            const name = 'Unclear ' + width + ' ' + how, {was, rev} = await begin(hash, read, name);
            const x = await unclear(p, {lost: how === 'check' ? 2 : 1, hold: how === 'reload'});
            await press(name);
            if (how === 'reload') { await until(() => x.reached); await reloaded(p); }
            const asked = await until(() => x.refused > 0), told = await says(p, /not known yet/, 6000); await settled(p);
            const said = await text(p, '#status'), list = await notSavedList(p);
            await press(name); await p.waitForTimeout(600); await settled(p);
            const between = await revision() - rev, others = x.others();
            x.refusing = false; const settledOnce = await says(p, /saved, once/); await settled(p); await x.end();
            const now = await read(name), ok = asked && told && !/not saved|nothing was changed/i.test(said + list) && between === 1 && others === 0 && settledOnce
              && x.others() === 0 && await revision() === rev + 1 && same(now, once(was)) && await writeKept(p) === null;
            seen.push({how, ok, ...(ok ? {} : {asked, said, list, between, others, settledOnce, made: await revision() - rev, last: await text(p, '#status')})});
            await p.evaluate(() => sessionStorage.removeItem('tidepool.write'));
          }
          check(at + what + ': a refused repeat never makes a saved change "not saved", nor the next press a second one ' + JSON.stringify(seen.filter(x => !x.ok)), seen.length === 3 && seen.every(x => x.ok));
          return '"' + await text(p, '#status') + '"';
        });
      }
      await step(p, at + 'use Create playlist, Move down and the explicit-content switch, each twice: the Host answers the first request with an error, once after Tidepool made the change and once before it got it. In the second case use it again.',
        'The first time the page finds out by itself that the change was saved, once. The second time it says that nothing has been changed so far, and the next use sends the same request: the change is made once.', async () => {
        const seen = [];
        for (const [what, hash, press, read, once] of UNCLEAR) for (const arrives of [true, false]) {
          const name = 'First error ' + width + ' ' + arrives, {was, rev} = await begin(hash, read, name), x = await unclear(p, {first: HOST400, arrives, refusing: false});
          await press(name);
          const told = await says(p, arrives ? /saved, once/ : /Nothing has been changed so far/, 8000); await settled(p);
          const said = await text(p, '#status'), list = await notSavedList(p), made = await revision() - rev;
          if (!arrives) { await press(name); await until(async () => await revision() > rev, 5000); await settled(p); }
          const now = await read(name), ok = told && !list && made === (arrives ? 1 : 0) && x.calls.length === 2 && x.others() === 0 && await revision() === rev + 1 && same(now, once(was)) && await writeKept(p) === null;
          seen.push({what, arrives, ok, ...(ok ? {} : {said, list, made, calls: x.calls.length, others: x.others()})}); await x.end();
        }
        check(at + 'an error as the first answer proves nothing ' + JSON.stringify(seen.filter(x => !x.ok)), seen.length === 6 && seen.every(x => x.ok));
        return seen.length + ' changes, each made once';
      });
      for (const [error, words, byKey] of [[HOST400, '400 "Internal local environment error"', false], [HOST403, '403 "Business operation not permitted"', true]]) {
        await step(p, at + 'switch Noor\'s explicit content: Tidepool makes the change, the answer is lost, and the Host answers every repeat with ' + words + '. Switch Kai\'s. Choose "Stop checking" in the list at the top' + (byKey ? ' with Enter' : '') + ', and cancel; choose it again and confirm. Switch Kai\'s again; then load the page again.',
          'Kai\'s first switch is not sent, and no switch in sight moves. The question says that the change may have been saved; cancelled, nothing changes. Once confirmed, the next press on Kai\'s switch is saved. Noor\'s was changed once, and the page says no more about it.', async () => {
          await begin('#/family', async () => null); const noor = await noFilter('mem-noor'), kai = await noFilter('mem-kai'), rev = await revision();
          const sw = m => '[data-action=filter][data-member="mem-' + m + '"]', places = () => p.evaluate(() => [...document.querySelectorAll('#page [data-action=filter]')].map(x => Math.round(x.getBoundingClientRect().top)));
          const use = async sel => { if (!byKey) return push(sel); await p.locator(sel).focus(); await p.keyboard.press('Enter'); };
          const x = await unclear(p, {error}), got = {};
          await push(sw('noor')); await says(p, /not known yet/); await settled(p);
          await p.locator(sw('kai')).scrollIntoViewIfNeeded(); await p.waitForTimeout(700); const before = await places();
          await push(sw('kai')); got.blocked = await says(p, /so this one was not sent/, 25000); await settled(p);
          got.still = same(before, await places()); got.untouched = await noFilter('mem-kai') === kai && x.others() === 0; got.list = await notSavedList(p);
          const STOP = '[data-action=stop-checking]'; got.offered = await p.locator(STOP).isVisible(); assert.ok(got.offered, 'the page offers a way out ' + JSON.stringify({...got, status: await text(p, '#status')}));
          await use(STOP); await p.waitForSelector('dialog[open]'); got.asks = /may have been/.test(await text(p, 'dialog[open]'));
          if (byKey) await p.keyboard.press('Escape'); else await push('dialog[open] [data-action=dialog-cancel]');
          await p.waitForFunction(() => !document.querySelector('dialog[open]')); got.kept = await p.locator(STOP).isVisible() && await writeKept(p) !== null && x.others() === 0;
          await use(STOP); await p.waitForSelector('dialog[open]'); await use('dialog[open] [data-action=dialog-ok]');
          got.told = await says(p, /no longer checks your last change\. It may have been saved/, 8000); await settled(p); got.gone = await writeKept(p) === null && !await p.locator(STOP).isVisible();
          const repeats = x.calls.length;
          await push(sw('kai')); got.saved = await says(p, /^Explicit content for Kai/, 8000); await settled(p); got.one = x.calls.length === repeats + 1 && x.others() === 1;
          got.held = await revision() === rev + 2 && await noFilter('mem-noor') === !noor && await noFilter('mem-kai') === !kai;
          await reloaded(p); await p.waitForTimeout(3500); got.quiet = await text(p, '#status') === 'Up to date.' && await notSavedList(p) === '' && x.calls.length === repeats + 1; await x.end();
          const {list, ...rest} = got;
          check(at + 'a change that stays unknown can be given up, and the next one is saved (' + words.slice(0, 3) + ') ' + JSON.stringify(got), Object.values(rest).every(v => v === true) && /Noor: not known yet\. It may have been saved\./.test(list) && /Kai: not saved\./.test(list));
          return 'List "' + list + '"';
        });
      }
      const CREATE_NAME = '[data-form=playlist-settings] [name=name]', create = async name => { await p.fill(CREATE_NAME, name); await push('[data-action=create-playlist-submit]'); };
      const lists = async name => (await uv.agent.call('tidepool.playlists.list', {id: PRIYA})).playlists.filter(x => x.name === name).length;
      await step(p, at + 'create a playlist; Tidepool makes it, the answer is lost, and the Host refuses every repeat. Press Create again, choose "Stop checking" and confirm. Press Create again with the same name, also after the page is loaded again; switch Kai\'s explicit content; then let the Host answer and create the same playlist once more.',
        'While the Host refuses, the same playlist is sent only as the same request, and never called not saved; Kai\'s switch is saved. When the Host answers, the page says that the playlist had been created already and that no second one was made, and Tidepool has one. Only then does the same name make a second one.', async () => {
        const name = 'Given up ' + width, got = {}; await begin('#/playlist-new', async () => null); const kai = await noFilter('mem-kai'), x = await unclear(p);
        await create(name); await says(p, /not known yet/); await settled(p); await create(name); await p.waitForSelector('[data-action=stop-checking]:visible'); await settled(p);
        await push('[data-action=stop-checking]'); await choose('[data-action=dialog-ok]'); got.told = await says(p, /no longer checks your last change/, 8000); await settled(p);
        const same1 = async () => { const n = x.calls.length; await create(name); const said = await says(p, /same change was saved before, so nothing new was sent/, 15000); await settled(p); return said && x.calls.length > n && x.others() === 0 && !/not saved/i.test(await text(p, '#status') + await notSavedList(p)) && await lists(name) === 1; };
        got.again = await same1(); await reloaded(p); await route(p, '#/playlist-new'); got.reloaded = await same1();
        await route(p, '#/family'); await push('[data-action=filter][data-member="mem-kai"]'); got.other = await says(p, /^Explicit content for Kai/, 8000) && await noFilter('mem-kai') === !kai && x.others() === 1; await settled(p);
        x.refusing = false; await route(p, '#/playlist-new'); await create(name); got.once = await says(p, /had been created already, and no second one was made\. Create it again to have two\./, 8000) && x.others() === 1 && await lists(name) === 1; await settled(p);
        await route(p, '#/home'); await route(p, '#/playlist-new'); await create(name); got.second = await says(p, /^Created /, 8000) && x.others() === 2; await settled(p); got.two = await lists(name) === 2; await x.end();
        check(at + 'a change that was given up and made again is not made twice ' + JSON.stringify(got), Object.values(got).every(v => v === true));
        return 'Status "' + await text(p, '#status') + '"';
      });
      await step(p, at + 'create a playlist, twice: Tidepool makes it, the answer is lost, and the session ends on the page\'s repeat, once with 403 "Invalid request token" (then press Reload) and once with 401 "Access link required" (then open the link again). Press Create again with the same name while the Host refuses the repeat; then let it answer.',
        'With the end of the session the page says that it is not known yet whether the last change was saved. Afterwards the same press sends nothing new, and Tidepool has one playlist.', async () => {
        const seen = [];
        for (const [error, view] of [[[403, 'Invalid request token'], '[data-session-expired]'], [[401, 'Access link required'], '[data-access-link]']]) {
          const name = 'Session ' + error[0] + ' ' + width, got = {}; p.expected.push(/status of 401/); await begin('#/playlist-new', async () => null); const x = await unclear(p, {error});
          await create(name); await p.waitForSelector(view); got.words = /not known yet whether your last change was saved/.test(await text(p, '#status')); x.error = HOST400;
          if (error[0] === 403) { await Promise.all([p.waitForEvent('load'), push('[data-action=reload]')]); await after(p, 0); } else { await p.goto(uv.accessUrl); await p.waitForSelector('#app[aria-busy=false]'); await route(p, '#/playlist-new'); }
          got.open = await says(p, /not known yet/); await settled(p); await create(name); await p.waitForTimeout(600); await settled(p); got.same = x.others() === 0 && await lists(name) === 1;
          x.refusing = false; got.once = await says(p, /saved, once/) && await lists(name) === 1 && x.others() === 0; await settled(p); await x.end();
          seen.push({status: error[0], ...got});
        }
        check(at + 'a session that ends on the repeat leaves the change open, and it is made once ' + JSON.stringify(seen), seen.length === 2 && seen.every(x => x.words && x.open && x.same && x.once));
        return JSON.stringify(seen);
      });
      await step(p, at + 'create a playlist; Tidepool makes it, the answer is lost, and the Host refuses every repeat. Press Create again, choose "Stop checking" and confirm. Let the Host answer, create another playlist of the same name with a description, wait 0.3, 1.6, 3.5 or 6 seconds, and create the first one once more.',
        'The second playlist is made. For the first the page says that it had been created already and that no second one was made; Tidepool has one of each.', async () => {
        const seen = [], fill = async (name, description) => { await route(p, '#/home'); await route(p, '#/playlist-new'); await p.fill('[data-form=playlist-settings] [name=description]', description); await create(name); };
        for (const wait of [300, 1600, 3500, 6000]) {
          const name = 'Same name ' + width + ' ' + wait, got = {wait}, x = await unclear(p);
          await fill(name, ''); await says(p, /not known yet/); await settled(p); await create(name); await p.waitForSelector('[data-action=stop-checking]:visible'); await settled(p);
          await push('[data-action=stop-checking]'); await choose('[data-action=dialog-ok]'); await says(p, /no longer checks your last change/, 8000); await settled(p);
          x.refusing = false; await fill(name, 'The other one'); got.other = await says(p, /^Created /, 8000) && x.others() === 1; await settled(p); await p.waitForTimeout(wait);
          await fill(name, ''); got.said = await says(p, /had been created already, and no second one was made/, 8000); await settled(p);
          const all = (await uv.agent.call('tidepool.playlists.list', {id: PRIYA})).playlists.filter(y => y.name === name), notes = [];
          for (const y of all) notes.push((await uv.agent.call('tidepool.playlists.get', {id: PRIYA, playlist_id: y.playlist_id})).playlist.description || '');
          got.stored = same(notes.sort(), ['', 'The other one']); got.sent = x.others() === 1; await x.end(); seen.push(got);
        }
        check(at + 'a playlist that was given up is not made twice when another one of its name came between ' + JSON.stringify(seen), seen.length === 4 && seen.every(x => x.other && x.said && x.stored && x.sent));
        return JSON.stringify(seen);
      });
      for (const [error, words] of [[HOST400, 'the Host refuses the repeats with 400'], [DROP, 'the connection drops on every repeat']]) await step(p, at + 'on Kettle Theory choose 6 episodes to download and save. Tidepool saves it, the answer is lost, and ' + words + '. The assistant sets 3. Let the answers through and save 6 again; do the same after loading the page again; and wait without pressing. Then the same wait with a playlist\'s description.',
        'The page never says that 6 holds while 3 is stored. Where it had not shown the 3 yet, it says that something has changed since and that the press was not sent, and the next one saves 6. Where it showed the 3, the press saves 6 at once.', async () => {
        const KT = 'show-kettletheory', COUNT = '[data-follow-settings] select[name=auto_download_count]', seen = [], SINCE = /^Your earlier change was saved, once \(.*\), but something has changed in Tidepool since then\./;
        const count = async () => (await uv.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === KT).auto_download_count, set = n => uv.write('tidepool.follows.update_settings', {id: PRIYA, show_id: KT, patch: {auto_download_count: n}});
        const six = async () => { await p.selectOption(COUNT, '6'); await push('[data-action=save-follow-settings]'); };
        for (const how of ['not shown', 'shown', 'no press', 'nothing elsewhere']) {
          const got = {how}; if (await count() !== 1) await set(1); await route(p, '#/home'); await route(p, '#/show/' + KT); const x = await unclear(p, {error, lost: 1}), rev = await revision();
          await six(); await says(p, /not known yet/); await settled(p); got.first = await count() === 6 && await revision() === rev + 1;
          if (how !== 'nothing elsewhere') { await set(3); await p.waitForTimeout(3500); }
          if (how === 'shown') { await reloaded(p); await says(p, /not known yet/); await settled(p); got.shows = await p.inputValue(COUNT) === '3'; }
          const from = x.calls.length; x.refusing = false;
          if (how !== 'no press') await six();
          if (how === 'shown') { got.said = await says(p, /^Settings for Kettle Theory saved\.$/, 8000); got.stored = await count() === 6; got.sent = x.others() === 1; }
          else if (how === 'nothing elsewhere') { got.said = await says(p, /^Settings for Kettle Theory saved\. .*saved, once\./, 8000); got.stored = await count() === 6 && await revision() === rev + 1; got.sent = x.others() === 0; }
          else {
            got.said = await says(p, SINCE, 8000); await settled(p); const said = await text(p, '#status');
            got.plain = !/Settings for Kettle Theory saved/.test(said) && (how === 'no press' ? /make the change again/ : /was not sent/).test(said); got.stored = await count() === 3 && x.others() === 0 && x.calls.length > from; got.shows = await p.inputValue(COUNT) === '3';
            await p.waitForTimeout(1200); await six(); got.next = await says(p, /^Settings for Kettle Theory saved\.$/, 8000) && await count() === 6 && x.others() === 1;
          }
          await settled(p); await x.end(); seen.push(got);
        }
        const note = async () => (await uv.agent.call('tidepool.playlists.get', {id: PRIYA, playlist_id: 'pl-priya-focus'})).playlist.description, got = {how: 'a form that stays'}, mine = 'Mine ' + width, x = await unclear(p, {error});
        await route(p, '#/playlist/pl-priya-focus/settings'); await p.fill('[data-form=playlist-settings] [name=description]', mine); await push('[data-action=save-playlist]'); await says(p, /not known yet/); await settled(p); got.first = await note() === mine;
        await uv.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: 'pl-priya-focus', patch: {description: 'Theirs ' + width}}); await p.waitForTimeout(1500); x.refusing = false;
        got.said = await says(p, SINCE, 9000); await settled(p); got.form = /This form shows what you sent, not what is saved now; “Open the playlist” shows that\./.test(await text(p, '#status')) && await p.locator('[data-action=open-result]').isVisible();
        got.stored = await note() === 'Theirs ' + width && x.others() === 0; await push('[data-action=open-result]'); got.shows = await until(async () => (await text(p, '#page')).includes('Theirs ' + width), 5000); await x.end(); seen.push(got);
        check(at + 'an old answer never stands for what is saved now: ' + words + ' ' + JSON.stringify(seen), seen.length === 5 && seen.every(y => Object.values(y).every(Boolean)));
        return JSON.stringify(seen);
      });
      for (const [error, words] of [[HOST400, 'the Host refuses the repeats with 400'], [DROP, 'the connection drops on every repeat']]) await step(p, at + 'on Kettle Theory choose 6 episodes to download and save. Tidepool saves it, the answer is lost, and ' + words + '. Choose 3 and save; choose "Stop checking" and confirm, and save the 3. Wait 0, 0.3, 1.6, 3.5 or 6 seconds, choose 6 and save. Once more, with the answers let through before the 3 is saved.',
        'Each of the two later changes is a new one and is stored. The page never says that one of them is saved while the other value is stored.', async () => {
        const KT = 'show-kettletheory', COUNT = '[data-follow-settings] select[name=auto_download_count]', SAVED = /^Settings for Kettle Theory saved\.$/, seen = [];
        const count = async () => (await uv.agent.call('tidepool.follows.list', {id: PRIYA})).follows.find(f => f.show_id === KT).auto_download_count;
        const choose1 = async n => { await p.selectOption(COUNT, String(n)); await push('[data-action=save-follow-settings]'); };
        for (const wait of [0, 300, 1600, 3500, 6000, 'let through']) {
          const got = {wait}; if (await count() !== 1) await uv.write('tidepool.follows.update_settings', {id: PRIYA, show_id: KT, patch: {auto_download_count: 1}});
          await route(p, '#/home'); await route(p, '#/show/' + KT); const x = await unclear(p, {error}), rev = await revision();
          await choose1(6); await says(p, /not known yet/); await settled(p); got.first = await count() === 6;
          if (wait === 'let through') {
            x.refusing = false; await choose1(3); got.told = await says(p, /saved, once.*was not sent/, 8000) && await count() === 6 && x.others() === 0; await settled(p); await p.waitForTimeout(1200);
          } else {
            await choose1(3); got.told = await says(p, /so this one was not sent/, 8000); await p.waitForSelector('[data-action=stop-checking]:visible'); await settled(p);
            await push('[data-action=stop-checking]'); await choose('[data-action=dialog-ok]'); await says(p, /no longer checks your last change/, 8000); await settled(p); await p.waitForTimeout(1200);
          }
          await choose1(3); got.second = await says(p, SAVED, 8000) && await count() === 3; await settled(p); if (wait > 0) await p.waitForTimeout(wait);
          await choose1(6); await settled(p); got.third = await until(async () => await count() === 6, 5000) && await says(p, SAVED, 5000); got.made = await revision() === rev + 3 && x.others() === 2;
          if (!got.third) got.said = await text(p, '#status'); await settled(p); await x.end(); seen.push(got);
        }
        check(at + 'a value, another one, and the first again: each is stored (' + words + ') ' + JSON.stringify(seen), seen.length === 6 && seen.every(y => y.first && y.told && y.second && y.third && y.made));
        return JSON.stringify(seen);
      });
      // Two runs with the same name and account, one after the other on one port; each starts at the same revision.
      for (const way of ['open', 'given up']) await step(p, at + 'switch Noor\'s explicit content in one run; Tidepool makes the change, the answer is lost and the repeats are refused' + (way === 'open' ? '' : '. Switch Kai\'s, then choose "Stop checking" and confirm') + '. Start a new run of the same name and account on the same address, and open it in the same tab: with its link, by loading the tab again once the link was opened in another, and with its link while the first read fails once, then loading the tab again. Use Noor\'s switch again.',
        'The page says once that it is not known whether that change was saved, and to check before making it again. Nothing of the first run reaches the new one; the same press there is a new change, made once.', async () => {
        const seen = [], run = 'browser-tidepool-twice', SW = '[data-action=filter][data-member="mem-noor"]', ANEW = /^Tidepool was opened anew before it answered your last change \(an explicit-content setting\), so it is not known whether that was saved\. Check here before you make it again\./;
        const twice = async nth => {
          await hosts[twiceAt]?.close().catch(() => {});
          const h = await startTidepool({run, port: twicePort}); hosts[twiceAt] = h;
          const agent = new Client('tidepool', 'agent', run, h.stateDir, 'tidepool-browser-independent-agent', {registry: h.registry}); await agent.initialize(); clients.push(agent);
          report.runs[run + ' (' + nth + ')'] = {account: 'priya', profile: 'sandbox', clock: report.dataset_clock, state_dir: path.basename(h.stateDir)};
          const family = () => agent.call('tidepool.family.get');
          return {...h, agent, rev: async () => (await family()).version.revision, noor: async () => (await family()).members.find(m => m.member_id === 'mem-noor').explicit_filter};
        };
        for (const how of ['link', 'loaded again', 'first read fails']) {
          const one = await twice('first'), t = await open(one, width === 390 ? PHONE : DESKTOP, width === 390 ? {hasTouch: true, isMobile: true} : {}), got = {how};
          t.expected.push(/ERR_|Failed to load resource|status of 40[013]/);
          const use = async sel => { const l = t.locator(sel).first(); await (width === 390 ? l.tap() : l.click()); };
          await route(t, '#/family'); const from = await one.rev(), x = await unclear(t);
          await use(SW); await says(t, /not known yet/); await settled(t);
          if (way === 'given up') {
            await use('[data-action=filter][data-member="mem-kai"]'); await t.waitForSelector('[data-action=stop-checking]:visible', {timeout: 25000}); await settled(t);
            await use('[data-action=stop-checking]'); await t.waitForSelector('dialog[open]'); await use('dialog[open] [data-action=dialog-ok]'); await says(t, /no longer checks your last change/); await settled(t);
          }
          got.first = await one.rev() === from + 1 && x.others() === 0;
          const two = await twice('second'), was = await two.noor(), sent = x.calls.length; x.refusing = false; got.equal = await two.rev() === from;
          let failed = 0; const fail = r => r.request().postDataJSON().arguments?.request_id || failed++ ? r.fallback() : r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: HOST400[1]})});
          if (how === 'loaded again') { const other = await t.context().newPage(); await opened(other, two.accessUrl); await other.close(); await t.reload(); }
          else {
            if (how === 'first read fails') await t.route('**/api/call', fail);
            await t.goto(two.accessUrl);
            if (how === 'first read fails') { await t.waitForSelector('[data-load-error]'); await t.unroute('**/api/call', fail); await t.reload(); }
          }
          got.told = await says(t, ANEW); await settled(t); await t.waitForTimeout(3500);
          got.stays = ANEW.test(await text(t, '#status')); got.none = await two.rev() === from && await two.noor() === was && x.calls.length === sent;
          await reloaded(t); await route(t, '#/family'); got.onceOnly = !/opened anew/.test(await text(t, '#status'));
          await use(SW); got.saved = await says(t, /^Explicit content for Noor/); await settled(t); const said = await text(t, '#status');
          const made = x.calls.slice(sent); got.fresh = made.length === 1 && made[0].id !== x.calls[0].id && !/first answer/.test(said);
          got.made = await two.rev() === from + 1 && await two.noor() === !was; await x.end(); await t.context().close(); seen.push(got);
        }
        check(at + 'a change left ' + way + ' in one run never reaches the next ' + JSON.stringify(seen), seen.length === 3 && seen.every(x => Object.values(x).every(Boolean)));
        return JSON.stringify(seen);
      });
      await p.context().close();
    }
    // ================= Run N: typed text replaced elsewhere, a late request, and other accounts in the same tab =================
    sequence('accounts', 'What was replaced is named; Start over empties one form; a request that arrives late; another account\'s link opened in the same tab', null);
    const nPort = PORT_BASE + hosts.length, nAt = hosts.length;
    let now = await host('browser-tidepool-first'), member = PRIYA;
    const tabN = await open(now), smallN = await open(now, PHONE);
    for (const p of [tabN, smallN]) p.expected.push(/ERR_|Failed to load resource|status of 40[13]/);
    await step(smallN, 'At 390 and 1360 px type a description for "Family car songs", an automatic-download count for Kettle Theory and a "Resume from" time, leaving each page unsaved; each is changed elsewhere. Go back to each.', 'Each field shows its new value, and the page names it and says that the value stands in place of what was typed.', async () => {
      const seen = [], ep = 'ep-kettletheory-053';
      for (const [i, p] of [smallN, tabN].entries()) for (const [hash, sel, typed, name, other] of [
        ['#/playlist/pl-family-car/settings', '[name=description]', 'My own words', 'Description', () => now.write('tidepool.playlists.update_settings', {id: PRIYA, playlist_id: 'pl-family-car', patch: {description: 'Theirs ' + i}})],
        ['#/show/show-kettletheory', '[name=auto_download_count]', '7', 'Automatic downloads', () => now.write('tidepool.follows.update_settings', {id: PRIYA, show_id: 'show-kettletheory', patch: {auto_download_count: 2 + i}})],
        ['#/episode/' + ep, '[data-form=resume] [name=position]', '7:07', 'Resume from', () => now.write('tidepool.progress.set', {id: PRIYA, episode_id: ep, state: 'in_progress', position_s: 900 + i * 60})]]) {
        await route(p, hash); if (sel.includes('count')) await p.selectOption(sel, typed); else await p.fill(sel, typed);
        await route(p, '#/upnext'); assert.equal((await other()).status, 'committed'); await route(p, hash);
        const said = await text(p, '#status'), value = await p.inputValue(sel);
        seen.push({ok: value !== typed && said.includes('shows its new value in place of what you typed') && /“[^”]+” shows/.test(said) && (await p.evaluate(() => { const r = document.querySelector('#status').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })), said: said.match(/“[^”]+”/)?.[0], value});
      }
      check('A kept field changed elsewhere meanwhile is named, with its new value in place of what was typed ' + JSON.stringify(seen), seen.length === 6 && seen.every(x => x.ok));
      return JSON.stringify(seen);
    });
    await step(tabN, 'Type a playlist name on Create playlist and a description on Edit details, leave both; on Create playlist type in the header search and choose "Start over".', 'Only the Create playlist form is emptied; the header search and the text on Edit details stay.', async () => {
      const N = '[data-form=playlist-settings] [name=name]', DE = '[data-form=playlist-settings] [name=description]', H = '.tp-search input';
      await route(tabN, '#/playlist/pl-priya-focus/settings'); await tabN.fill(DE, 'Kept words'); await route(tabN, '#/playlist-new'); await tabN.fill(N, 'Winter'); await route(tabN, '#/home'); await route(tabN, '#/playlist-new');
      const back = await tabN.inputValue(N); await tabN.fill(H, 'moon'); await click(tabN, '[data-action=start-over]');
      const got = [back, await tabN.inputValue(N), await tabN.inputValue(H)]; await route(tabN, '#/playlist/pl-priya-focus/settings'); got.push(await tabN.inputValue(DE)); await click(tabN, '[data-action=start-over]');
      check('"Start over" empties only its own form ' + JSON.stringify(got), same(got, ['Winter', '', 'moon', 'Kept words']));
      return JSON.stringify(got);
    });
    await step(tabN, 'Move the first song of "Focus" down; the connection drops, and the request reaches Tidepool only 4 seconds later. Then again, choosing Move down once more before the first request arrives.', 'The page says that nothing has been changed so far and that the request may still arrive; when it does, the page says that the change was saved, once. Nothing is applied twice.', async () => {
      const seen = [], ends = [], TOOL = 'tidepool.playlists.update_tracks';
      for (const press of [false, true]) {
        await route(tabN, '#/home'); await route(tabN, '#/playlist/pl-priya-focus');
        const v = (await now.version()).revision; let late = null, n = 0;
        const drop = async r => { const q = r.request(); if (q.postDataJSON().name !== TOOL || n++) return r.fallback(); late = {data: q.postData(), headers: await q.allHeaders()}; return r.abort('connectionreset'); };
        await tabN.route('**/api/call', drop);
        const down = async () => { await tabN.click('[data-track-menu]'); await tabN.waitForSelector('dialog[open] [data-action=move-down]'); await tabN.click('dialog[open] [data-action=move-down]'); };
        await down(); await refused(tabN, 'connection_lost'); const said = await text(tabN, '#status'); await tabN.waitForTimeout(4000);
        if (press) { await down(); await statusIs(tabN, 'Moved'); }
        const {'content-type': type, 'x-pale-csrf': token, origin} = late.headers;
        const answer = await (await tabN.context().request.post(new URL('/api/call', tabN.url()).href, {data: late.data, headers: {'content-type': type, 'x-pale-csrf': token, origin}})).json();
        if (!press) await statusIs(tabN, 'saved, once');
        await tabN.waitForTimeout(3500); await tabN.unroute('**/api/call', drop);
        seen.push(/so far, but your request may still arrive/.test(said) && answer.status === 'committed' && !!answer.duplicate === press && (await now.version()).revision === v + 1); ends.push(await text(tabN, '#status'));
      }
      check('A request that arrives late is not ruled out beforehand, is said when it is applied, and is applied once ' + JSON.stringify(seen), same(seen, [true, true]));
      return ends.map(x => '"' + x + '"').join('; ');
    });
    // The Host of this port is stopped and one for another account is started; its link is opened in the same tab.
    let nRun = 0;
    const nextAccount = async account => {
      const run = 'browser-tidepool-next-' + (++nRun); await now.close();
      const h = await startTidepool({run, port: nPort, account}); hosts[nAt] = h;
      const agent = new Client('tidepool', 'agent', run, h.stateDir, 'tidepool-browser-independent-agent', {registry: h.registry}); await agent.initialize(); clients.push(agent);
      report.runs[run] = {account, profile: 'sandbox', clock: report.dataset_clock, state_dir: path.basename(h.stateDir)};
      now = {...h, agent, version: async () => (await agent.call('tidepool.family.get')).version}; member = 'mem-' + account;
    };
    // An earlier account's run, whose Host is stopped, read over a new MCP connection.
    const revisionOf = async old => { const c = new Client('tidepool', 'agent', old.run, old.stateDir, 'tidepool-browser-independent-agent', {registry: now.registry}); await c.initialize(); try { return (await c.call('tidepool.family.get')).version.revision; } finally { await c.close(); } };
    await smallN.context().close();
    await step(tabN, 'As Priya, type a playlist name, a header search and a History filter, scroll down History, and take an episode out of Up Next with both answers lost. Then Sam\'s Host takes over the port, and his link is opened in the same tab. Open the same pages and follow a show.', 'Sam sees none of it: empty form, no note, no search, no filter, no message about her change; his first write is made.', async () => {
      await route(tabN, '#/playlist-new'); await tabN.fill('[data-form=playlist-settings] [name=name]', 'Private words of Priya');
      await route(tabN, '#/history'); await tabN.selectOption('[aria-label="History filters"] select[name=item_type]', 'episode'); await click(tabN, '[data-action=filter-history]'); await tabN.evaluate(() => scrollTo(0, 600));
      await route(tabN, '#/upnext'); await tabN.fill('.tp-search input', 'secret search');
      const lost = async r => /upnext\.set/.test(r.request().postData()) ? r.abort('connectionreset') : r.fallback();
      await tabN.route('**/api/call', lost); await tabN.click('[data-queue] [data-row-menu]'); await inDialog(tabN, '[data-action=unqueue]'); await refused(tabN, 'connection_lost'); await tabN.unroute('**/api/call', lost);
      await nextAccount('sam'); await tabN.waitForTimeout(3500);
      const writes = []; const see = r => { if (/api\/call/.test(r.url()) && /request_id/.test(r.postData() || '')) writes.push(r.postDataJSON().name); }; tabN.on('request', see);
      const v0 = (await now.version()).revision; await opened(tabN, now.accessUrl);
      const first = await text(tabN, '#status'); await tabN.waitForTimeout(3500); const then = await text(tabN, '#status'), search = await tabN.inputValue('.tp-search input');
      await route(tabN, '#/playlist-new'); const name = await tabN.inputValue('[data-form=playlist-settings] [name=name]'), notes = await tabN.locator('[data-draft]').count();
      await route(tabN, '#/history'); const filter = await tabN.inputValue('[aria-label="History filters"] select[name=item_type]'), y = await tabN.evaluate(() => scrollY);
      const kept = await tabN.evaluate(() => JSON.stringify(Object.entries(sessionStorage))); const quiet = writes.length, v1 = (await now.version()).revision;
      const followed = (await now.agent.call('tidepool.follows.list', {id: member})).follows.map(f => f.show_id), show = ['show-loudlibrary', 'show-harborhours', 'show-lanternledger'].find(x => !followed.includes(x));
      await route(tabN, '#/show/' + show); await tabN.click('[data-action=follow]'); await statusIs(tabN, 'Following'); const v2 = (await now.version()).revision; tabN.off('request', see);
      const got = {first, then, search, name, notes, filter, y, quiet, v: [v0, v1, v2]};
      check('Nothing of one account passes to the next one opened in the same tab ' + JSON.stringify(got), first === 'Up to date.' && then === 'Up to date.' && search === '' && name === '' && notes === 0 && filter === '' && y === 0 && quiet === 0 && !/Priya|secret|upnext/.test(kept) && v1 === v0 && v2 === v0 + 1);
      return JSON.stringify(got);
    });
    await step(tabN, 'Five times, a write is still on its way when the next account\'s Host takes over the port and its link is opened in the same tab: Create playlist, Follow, Remove, Create playlist again and Download all. The new page takes 4 seconds to load, and the write is let go in that time: answered, sent on, or dropped.', 'The tab shows only that Tidepool is opening until the new page is there. The write is never made in the next account\'s session, and only a request that had reached Tidepool is made in the first one\'s.', async () => {
      const seen = [], create = async p => { await route(p, '#/playlist-new'); await p.fill('[data-form=playlist-settings] [name=name]', 'Crossing'); await p.click('[data-action=create-playlist-submit]'); };
      const follow = async p => { const has = (await now.agent.call('tidepool.follows.list', {id: member})).follows.map(f => f.show_id); await route(p, '#/show/' + ['show-loudlibrary', 'show-harborhours', 'show-lanternledger', 'show-kettletheory', 'show-fieldnotes'].find(x => !has.includes(x))); await p.click('[data-action=follow]'); };
      const remove = async p => { await route(p, '#/downloads'); await p.click('[data-action=remove-download]'); await inDialog(p, OKAY); };
      const all = async p => { await route(p, '#/upnext'); await p.click('[data-action=download-all]'); await inDialog(p, '[data-device="' + PHONE_ID + '"]'); };
      const shown = []; await tabN.exposeFunction('tidepoolShown', x => { shown.push(x); });
      await nextAccount('priya'); await opened(tabN, now.accessUrl);
      for (const [name, go, arrives, next, how] of [['create', create, true, 'sam', 'answer'], ['follow', follow, false, 'priya', 'through'], ['remove', remove, true, 'kai', 'drop'], ['create', create, false, 'priya', 'drop'], ['download all', all, true, 'sam', 'answer']]) {
        let release, got; const gate = new Promise(z => { release = z; }), reached = new Promise(z => { got = z; }); let held = false;
        const hold = async r => { if (held || !/request_id/.test(r.request().postData() || '')) return r.fallback(); held = true; const answer = arrives ? await reaches(r) : null; got(); await gate; await (how === 'answer' ? r.fulfill({response: answer}) : how === 'drop' ? r.abort('connectionreset') : r.fallback()).catch(() => {}); };
        const old = now, was = member, a0 = (await old.version()).revision; await tabN.route('**/api/call', hold); await go(tabN); await reached; shown.length = 0;
        // The old page itself reports what it shows: a read from outside waits for the new one.
        await tabN.evaluate(() => { window.tidepoolSameTab = 1; setInterval(() => window.tidepoolShown({at: Date.now(), text: (document.querySelector('#status')?.textContent || '') + ' / ' + document.body.innerText.replace(/\s+/g, ' ').trim()}), 50); });
        await nextAccount(next); const b0 = (await now.version()).revision, writes = []; const see = r => { if (/api\/call/.test(r.url()) && /request_id/.test(r.postData() || '')) writes.push(1); };
        // The new page takes 4 s to load; the old one is still there meanwhile, and the write is let go in that time.
        let asked; const loading = new Promise(z => { asked = z; }), slow = async r => { if (r.request().resourceType() !== 'document') return r.fallback(); asked(); await new Promise(z => setTimeout(z, 4000)); await r.fallback(); };
        await tabN.route('**/*', slow); tabN.on('request', see); await tabN.evaluate(u => { location.href = u; }, now.accessUrl); await loading;
        const from = Date.now(); release(); await tabN.waitForTimeout(3400);
        await tabN.waitForFunction(() => window.tidepoolSameTab === undefined && document.querySelector('#status')); await tabN.unroute('**/*', slow); await opened(tabN); await tabN.waitForTimeout(3600); tabN.off('request', see);
const old1 = [...new Set(shown.filter(x => x.at > from + 100).map(x => x.text))].filter(x => x !== ' / Opening Tidepool…');
        const said = await text(tabN, '#status');
        const made = await revisionOf(old) - a0;
        seen.push({name, from: was, to: member, first: made, next: (await now.version()).revision - b0, sent: writes.length, reports: shown.length, meanwhile: old1.map(x => x.slice(0, 160)), ok: shown.some(x => x.at > from + 100) && old1.length === 0 && made === (arrives ? 1 : 0) && (await now.version()).revision === b0 && writes.length === 0 && said === 'Up to date.'});
      }
      check('A write still on its way never reaches the next account ' + JSON.stringify(seen), seen.length === 5 && seen.every(x => x.ok));
      return JSON.stringify(seen);
    });
    await step(tabN, 'Create a playlist; while the answer is on its way, open the same access link again in the tab. Let the answer go.', 'The same session goes on: the playlist is made once and the page says so.', async () => {
      await route(tabN, '#/playlist-new'); const v = (await now.version()).revision, h = await holdFirst(tabN, 'tidepool.playlists.create', true);
      await tabN.fill('[data-form=playlist-settings] [name=name]', 'Same link'); await tabN.click('[data-action=create-playlist-submit]'); await h.reached;
      await tabN.goto(now.accessUrl); await tabN.waitForTimeout(500); await h.drop(); await statusIs(tabN, 'saved, once'); await h.end();
      const n = (await now.agent.call('tidepool.playlists.list', {id: member})).playlists.filter(x => x.name === 'Same link').length;
      check('The same link opened again settles the open write, once', n === 1 && (await now.version()).revision === v + 1 && h.calls.length === 2 && oneRequest(h.calls));
      return 'Status "' + await text(tabN, '#status') + '"';
    });

    await step(tabN, 'Type "12:" in "Resume from" on an episode; leave and come back, press Refresh, and load the page again. Then type a playlist name, leave, come back and create the playlist; open Create playlist again, also after loading the page again.', 'The half-typed time stays as typed, never empty. After the playlist is made, the form is empty and has no note.', async () => {
      const I = '[data-form=resume] [name=position]', N = '[data-form=playlist-settings] [name=name]', half = [], after = [];
      await route(tabN, '#/episode/ep-kettletheory-053'); await tabN.fill(I, '12:');
      await route(tabN, '#/home'); await route(tabN, '#/episode/ep-kettletheory-053'); half.push(await tabN.inputValue(I));
      await refreshPage(tabN); half.push(await tabN.inputValue(I)); await reloaded(tabN); half.push(await tabN.inputValue(I));
      await click(tabN, '[data-action=start-over]');
      await route(tabN, '#/playlist-new'); await tabN.fill(N, 'Saved draft'); await route(tabN, '#/home'); await route(tabN, '#/playlist-new'); const back = await tabN.inputValue(N);
      await tabN.click('[data-action=create-playlist-submit]'); await statusIs(tabN, 'Created “Saved draft”');
      for (const again of [false, true]) { if (again) await reloaded(tabN); await route(tabN, '#/home'); await route(tabN, '#/playlist-new'); after.push([await tabN.inputValue(N), await tabN.locator('[data-draft]').count()]); }
      check('A half-filled field stays as typed, and a draft goes once it is saved ' + JSON.stringify({half, back, after}), same(half, ['12:', '12:', '12:']) && back === 'Saved draft' && same(after, [['', 0], ['', 0]]));
      return JSON.stringify({half, after});
    });

    sequence('small-screen', 'Small-screen pass', null);
    // The pages that earlier parts left open on this run are closed: each reads again after every change, one call at a time
    // for the whole run, and the page looked at here would wait behind all of them.
    for (const p of pages) if (!p.isClosed() && p.url().startsWith(new URL(a.accessUrl).origin + '/')) await p.context().close();
    const phone = await open(a, PHONE);
    for (const [hash, what] of [['#/playlist/pl-family-car', 'playlist table'], ['#/search/HAIM', 'search results'], ['#/show/show-harborhours', 'show page'],
      ['#/episode/ep-fieldnotes-112', 'episode page'], ['#/upnext', 'Up Next'], ['#/downloads', 'downloads'], ['#/history', 'history'], ['#/family', 'family plan'], ['#/plan/duo', 'plan preview'], ['#/library', 'Your Library'], ['#/artist/%E0%A4%A', 'Not found page']]) {
      await step(phone, 'At 390×844, open the ' + what + '.', 'Readable without horizontal scrolling.', async () => {
        await route(phone, hash);
        const width = await phone.evaluate(() => document.documentElement.scrollWidth);
        check('M the ' + what + ' fits a 390 px screen', width <= PHONE.width);
        return 'Document width ' + width + ' px';
      });
    }

    await step(phone, 'At 390×844, open the account menu and press Escape; open it again and click outside it; on "Family car songs" open a song\'s ⋯ menu and click outside it; on a followed show click "✓ Following" and click outside the confirmation.',
      'At phone width every menu and confirmation (the page\'s only panels; it has no phone-only drawer) closes on Escape and on a click outside, with no action taken; its button is marked closed and has the focus again.', async () => {
      const outside = async () => { const r = await phone.evaluate(() => { const b = document.querySelector('dialog[open]').getBoundingClientRect(); return {x: b.left > 6 ? b.left / 2 : (b.right + innerWidth) / 2, y: b.top + b.height / 2}; }); await phone.mouse.click(r.x, r.y); };
      const closedOn = async (sel, how) => {
        await phone.click(sel); await phone.waitForSelector('dialog[open]');
        const open = await phone.getAttribute(sel, 'aria-expanded');
        if (how === 'Escape') await phone.keyboard.press('Escape'); else await outside();
        await phone.waitForFunction(s => !document.querySelector('dialog[open]') && document.querySelector(s)?.getAttribute('aria-expanded') === 'false', sel, {timeout: 3000});
        return {sel, how, open, focused: await phone.evaluate(s => document.activeElement === document.querySelector(s), sel)};
      };
      const seen = [];
      await route(phone, '#/home');
      seen.push(await closedOn('[data-action=account]', 'Escape'), await closedOn('[data-action=account]', 'outside'));
      await route(phone, '#/playlist/pl-family-car');
      seen.push(await closedOn('table.tracks tbody tr:first-child [data-track-menu]', 'outside'));
      await route(phone, '#/show/show-kettletheory');
      seen.push(await closedOn('[data-action=unfollow]', 'outside'));
      const still = (await a.agent.call('tidepool.follows.list', {id: PRIYA})).follows.some(f => f.show_id === 'show-kettletheory');
      check('At 390 px, menus and confirmations close on Escape and on a click outside, without their action, with aria-expanded false and the focus back on their button',
        seen.every(x => x.open === 'true' && x.focused) && still && /still follow/.test(await text(phone, '#status')));
      return seen.map(x => x.sel.replace(/table\.tracks tbody tr:first-child /, '') + ' by ' + x.how).join('; ');
    });
    await step(phone, 'At 390×844, the two gone cases again: Noor\'s "After school" open while a separate Agent MCP session removes Noor (idle, Refresh, and a save from a song\'s menu refused as stale); then a playlist made in the run open while Infra resets the run (idle, Refresh, and an add refused as stale).',
      'As at 1360 px: Not found within one re-read and on Refresh, with no "Up to date.", and after the reset the page says that Tidepool was started over; after each refused write the page reads again, shows Not found, and the status line says the item is no longer in Tidepool and nothing was changed; the page fits the screen.', async () => {
      const o1 = await noorGone(phone), w1 = await phone.evaluate(() => document.documentElement.scrollWidth);
      const o2 = await resetGone(phone, 'Before the reset, phone'), w2 = await phone.evaluate(() => document.documentElement.scrollWidth);
      check('At 390 px: a playlist gone elsewhere and a playlist gone with env.reset are Not found within one re-read, on Refresh and after a write refused as stale, with a true status line each time',
        noorOk(o1) && resetOk(o2, 'Before the reset, phone') && w1 <= PHONE.width && w2 <= PHONE.width);
      return 'removed elsewhere: ' + goneSaid(o1) + '; env.reset: ' + goneSaid(o2);
    });

    check('No step shows "null", "undefined", "NaN" or an empty ", ."', report.stray_text.length === 0);
    check('No page shows a record ID in its text, labels, placeholders, inputs, lists or tooltips (' + report.id_text.length + ' found)', report.id_text.length === 0);
    check('No page shows UTC, GMT, a raw ISO time or a Z-suffixed time (' + report.time_text.length + ' found)', report.time_text.length === 0);
    check('Every time of day on every page carries the family\'s zone, PST or PDT (' + report.unzoned_times.length + ' without)', report.unzoned_times.length === 0);
    check('No page writes a count of one with a plural noun ("1 places") (' + report.plural_text.length + ' found)', report.plural_text.length === 0);
    check('No page cuts a mark such as Unavailable, Removed or Filtered for you (' + report.marks_scanned + ' scanned, ' + report.cut_marks.length + ' cut)', report.marks_scanned > 0 && report.cut_marks.length === 0);
    check('No badge, button or pill breaks inside a word (' + report.broken_words.length + ' found)', report.broken_words.length === 0);
    check('The scans covered the Notifications and History pages', report.scanned.notifications > 0 && report.scanned.history > 0);
    check('Every real show\'s description and episode notes on the pages are plain text: no markup, Markdown mark, entity, link, e-mail address or phone number (' + (report.feed_text_scanned || 0) + ' scanned, ' + report.feed_text.length + ' found)',
      report.feed_text_scanned > 0 && report.feed_text.length === 0);
    const unexpected = report.console.filter(x => !x.expected);
    check('No unexpected console errors, CSP warnings or page errors', unexpected.length === 0);
    // No resource failed to load on any route except where a step planted it: the browser's own icon request included.
    check('The page links its own icon (/favicon.svg, an SVG served by the Host) and it loads; no /favicon.ico request failed on any route',
      report.icon?.href === '/favicon.svg' && report.icon.status === 200 && /image\/svg\+xml/.test(report.icon.type || '') && !report.console.some(x => /favicon/.test(x.path || '') || /favicon/.test(x.text)));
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
