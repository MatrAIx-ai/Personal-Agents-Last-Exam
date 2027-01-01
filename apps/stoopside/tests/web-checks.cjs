#!/usr/bin/env node
'use strict';
// Browser checks for the Stoopside pages on the shared business Web Host.
// Needs the repository's Playwright: from the root, `npm ci` and
// `npx playwright install chromium`; then
//   node apps/stoopside/tests/web-checks.cjs              checks only
//   node apps/stoopside/tests/web-checks.cjs --evidence   checks, and writes the
//       curated screenshots and their manifest to apps/stoopside/evidence/screens/
// It starts runtime/web/server.cjs with apps/stoopside/web.registry.json (the
// Maple St clock) and loads the Maple St fixture through env.load_seed, opens
// every page in Chromium (home, find events and groups, the four group tabs,
// Your events, event, change, composer, sheet, profile, help) by its own path, compares what each page shows with
// the tool results over MCP, drives every write through the page, including the
// error, cancel and stale paths, checks the committed state with an Infra
// snapshot, reloads, applies an independent MCP write and an Infra event, and
// checks a read-only (scenario) profile and a Hillcrest run. Expected names,
// counts and past events are read from the tools, not written here, so a
// regenerated fixture does not break them; only the hand-written upcoming
// events (e-0117 to e-0140, Hillcrest e-0304) are named. A report and working
// screenshots go to .artifacts/web/stoopside/.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const app = path.resolve(__dirname, '..');
const root = path.resolve(app, '../..');
const {chromium} = require(require.resolve('playwright', {paths: [root]}));
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
// Core starts each run from the manifest seed (Hillcrest); the main and
// read-only runs switch to Maple St at its clock through env.load_seed.
const {loadFixture} = require('../scripts/load-fixture.cjs');

const EVIDENCE = process.argv.includes('--evidence');
const VIEWPORT = {width: 1280, height: 800};
const RUN = 'web-checks';
const git = (...args) => { try { return execFileSync('git', ['-C', root, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };
const sha256 = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
// A record ID as the tools write it (e-0121, m-027, sw-0005, pv-0001, st-notice-0002).
const RECORD_ID = /\b(?:e|g|m|p|r|s|sw|pv|ms|dl)-\d{3,4}\b|\bst-notice-\d+\b|\bg-(?:block|parents|garden|runclub|choir|dogpark|cycling|library|coop|otters|bookcircle)\b/;

async function main() {
  const out = path.join(root, '.artifacts/web/stoopside');
  const screens = path.join(app, 'evidence/screens');
  fs.mkdirSync(out, {recursive: true});
  if (EVIDENCE) { fs.rmSync(screens, {recursive: true, force: true}); fs.mkdirSync(screens, {recursive: true}); }
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stoopside-web-'));
  const roDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stoopside-web-ro-'));
  const hcDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stoopside-web-hc-'));
  const checks = [], errors = [], shots = [];
  const ok = (name, condition) => { assert.ok(condition, name); checks.push(name); };
  const rvDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stoopside-web-rv-'));
  let host, roHost, hcHost, rvHost, infra, rvInfra, browser;
  try {
    host = await start({app: 'stoopside', registry: path.join(app, 'web.registry.json'), stateDir, run: RUN, profile: 'sandbox'});
    infra = new Client('stoopside', 'infra', host.run, stateDir, 'stoopside-web-inspector', {registry: host.registry});
    await infra.initialize();
    await loadFixture(infra, 'maple-street');
    const tool = (name, args = {}) => host.client.call('stoopside.' + name, args);
    const snapshot = async () => (await infra.call('env.snapshot'));
    const data = async () => (await snapshot()).snapshot.data;
    const digest = value => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
    browser = await chromium.launch({headless: true});
    const context = await browser.newContext({viewport: VIEWPORT});
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push(e.message));
    const idleOn = p => p.locator('#app[aria-busy=false]').waitFor();
    const idle = () => idleOn(page);
    // Pages are path routes (History API): open the path as a click on a page link does.
    // An old '#/...' form is accepted and opens the same path.
    const goOn = async (p, route) => {
      const target = route.replace(/^#/, '');
      await p.evaluate(t => { history.pushState(null, '', t); dispatchEvent(new PopStateEvent('popstate')); }, target);
      await p.waitForFunction(t => location.pathname + location.search === t, target);
      await idleOn(p); await p.waitForTimeout(50); await idleOn(p);
    };
    const go = hash => goOn(page, hash);
    const text = async sel => (await page.locator(sel).innerText());
    const flash = async pattern => { const l = page.locator('[data-flash]'); await (pattern ? l.filter({hasText: pattern}) : l).first().waitFor(); return text('[data-flash]'); };
    // "code: page text" for the error next to a form (the code is an attribute, not shown).
    const formError = async () => {
      const l = page.locator('[data-form-error] [data-error-code]').first();
      await l.waitFor();
      return `${await l.getAttribute('data-error-code')}: ${await text('[data-form-error]:not(:empty)')}`;
    };
    // Evidence: one screenshot per step at 1280 wide. `full` takes the whole
    // page, navigation included, by growing the viewport to the document height
    // (so the attend bar sits at the end of the page, not over it); otherwise
    // the viewport, scrolled to the element the step is about. `pairs` names
    // the reference screenshots the step is compared with.
    // Evidence pictures are JPEG (quality 85): the pages show photos, which PNG stores at several times the size.
    const shotOn = async (p, png, step, {focus = null, full = false, pairs = []} = {}) => {
      await p.screenshot({path: path.join(out, png)});
      if (!EVIDENCE) return;
      const file = png.replace(/\.png$/, '.jpg'), jpeg = {type: 'jpeg', quality: 85};
      const size = p.viewportSize();
      if (full) {
        await p.evaluate(() => window.scrollTo(0, 0));
        const height = await p.evaluate(() => document.documentElement.scrollHeight);
        await p.setViewportSize({width: size.width, height: Math.max(size.height, height)});
        await p.waitForTimeout(120);
        await p.screenshot({path: path.join(screens, file), fullPage: true, ...jpeg});
        await p.setViewportSize(size);
      } else {
        if (focus) { await p.locator(focus).first().scrollIntoViewIfNeeded(); await p.waitForTimeout(80); } else await p.evaluate(() => window.scrollTo(0, 0));
        await p.screenshot({path: path.join(screens, file), ...jpeg});
      }
      shots.push({file, step, route: await p.evaluate(() => location.pathname + location.search), width: size.width, full_page: full, pairs_with: pairs, after_check: checks.at(-1) || null});
    };
    const shot = (file, step, options) => shotOn(page, file, step, options);
    // Every matching picture has arrived and decoded (a missing file has no natural width).
    const loadedOn = async (p, sel) => {
      await p.waitForFunction(q => [...document.querySelectorAll(q)].every(i => i.complete), sel);
      return p.locator(sel).evaluateAll(n => n.length > 0 && n.every(i => i.naturalWidth > 0));
    };
    const loaded = sel => loadedOn(page, sel);
    // Presses "Show more" until a paged list shows every row.
    const showAllOn = async (p, name) => { while (await p.locator(`[data-more="${name}"]`).count()) await p.locator(`[data-more="${name}"]`).click(); };
    const showAll = name => showAllOn(page, name);
    // No record ID is printed anywhere on the page (the header and footer included).
    const noIds = async where => {
      const shown = await text('#app');
      const options = (await page.locator('select option').allInnerTexts()).join('\n');
      const hit = RECORD_ID.exec(shown) || RECORD_ID.exec(options);
      ok(`no record ID is printed on ${where}`, !hit);
    };
    // Share of visible App text below 12px (checklist section 4: App-owned text at least 12px).
    const smallText = () => page.evaluate(() => {
      let total = 0, small = 0;
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const t = n.textContent.trim(), e = n.parentElement;
        if (!t || !e.getBoundingClientRect().width || getComputedStyle(e).visibility === 'hidden') continue;
        total += t.length;
        if (parseFloat(getComputedStyle(e).fontSize) < 12) small += t.length;
      }
      return {total, small};
    });
    // Every reply below a post, whether it answers the post or another reply, in the order posts.list gives.
    const repliesUnder = (list, top) => {
      const parent = new Map(list.map(p => [p.id, p.parent_id]));
      const topOf = id => { while (parent.get(id) && parent.has(parent.get(id))) id = parent.get(id); return id; };
      return list.filter(p => p.id !== top && topOf(p.id) === top).map(p => p.id);
    };
    const eventIds = (p, sel) => p.locator(`${sel} [data-event-id]`).evaluateAll(n => n.map(x => x.dataset.eventId));
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const rawIso = /\d{4}-\d\d-\d\dT\d\d:\d\d/;
    const ME = 'm-001';
    // The counts rsvps.preview pre-fills in a group: the user's latest RSVP there.
    const latestIn = async groupId => {
      const answered = (await tool('events.list', {group_id: groupId, include_past: true})).events.filter(e => e.my_rsvp);
      answered.sort((a, b) => Date.parse(b.my_rsvp.updated_at) - Date.parse(a.my_rsvp.updated_at) || b.my_rsvp.id.localeCompare(a.my_rsvp.id));
      return answered[0] || null;
    };
    const pastOf = async groupId => {
      const upcoming = new Set((await tool('events.list', groupId ? {group_id: groupId} : {})).events.map(e => e.id));
      return (await tool('events.list', {...(groupId ? {group_id: groupId} : {}), include_past: true})).events.filter(e => !upcoming.has(e.id)).reverse();
    };

    await page.goto(host.accessUrl);
    await idle();
    await go('/find?source=GROUPS');
    await page.locator('#records [data-record-id]').first().waitFor();
    ok('the Host serves the Stoopside page and the session opens', (await page.title()).includes('Stoopside'));
    const controller = fs.readFileSync(path.join(app, 'gui/src/app.js'), 'utf8');
    ok('the controller names every declared tool', JSON.parse(fs.readFileSync(path.join(app, 'tools.json'))).every(t => controller.includes(`'${t.name}'`)));

    // 1. Group discovery.
    const groups = (await tool('groups.list')).groups;
    const profile = (await tool('profile.get')).profile;
    ok('group discovery shows a card for exactly the groups groups.list returns', JSON.stringify(await page.locator('#records [data-record-id]').evaluateAll(n => n.map(x => x.dataset.recordId))) === JSON.stringify(groups.map(g => g.id)));
    ok('group cards show the member count and the user\'s membership from the tool', (await text('#records [data-record-id=g-block]')).includes(`${groups.find(g => g.id === 'g-block').member_count} members`) &&
      (await text('#records [data-record-id=g-runclub]')).includes('Request pending'));
    ok('every group card has its own cover picture', await page.locator('#records [data-record-id] img[data-photo]').count() === groups.length && await page.locator('svg[data-art]').count() === 0 &&
      new Set(await page.locator('#records [data-record-id] img[data-photo]').evaluateAll(n => n.map(x => x.getAttribute('src')))).size === await page.locator('#records [data-record-id] img[data-photo]').count());
    ok('the header ends with the signed-in member (avatar menu with the display name from profile.get), not with host-shell text',
      (await page.locator('[data-signed-in]').innerText()).length >= 0 && await page.locator('[data-signed-in] [data-avatar]').count() >= 1 &&
      (await page.locator('[data-signed-in]').evaluate(n => n.textContent)).includes(profile.display_name) &&
      !/Agent connection|Community groups|PALE/.test(await text('.st-header')));
    await noIds('the group search page');
    await shot('01-groups-discovery.png', 'Find groups: the search band with a topic strip, then one row per group with its own cover picture, member count and membership',
      {full: true, pairs: ['reference/meetup-find-groups.png']});
    await go('/find?source=EVENTS');
    const findUpcoming = (await tool('events.list', {})).events;
    ok('Find events shows one picture card for each upcoming event events.list returns', JSON.stringify(await page.locator('#records [data-event-id]').evaluateAll(n => n.map(x => x.dataset.eventId))) === JSON.stringify(findUpcoming.map(e => e.id)) &&
      await page.locator('#records [data-event-id] .st-pic > img[data-photo]').count() === findUpcoming.length);
    {
      const shown = await page.locator('#records [data-event-id] .st-pic > img[data-photo]').evaluateAll(n => n.map(x => x.dataset.photo));
      ok('Find events shows a photo on every card and never the same photo on two neighbouring cards', shown.length > 1 && shown.every((p, i) => p && p !== shown[i - 1]));
    }
    await page.locator('[data-field=filter-places]').selectOption('full');
    await page.waitForFunction(() => location.search.includes('places=full')); await idle();
    ok('the Places filter keeps only the full events, and its choice is in the address', JSON.stringify(await page.locator('#records [data-event-id]').evaluateAll(n => n.map(x => x.dataset.eventId))) === JSON.stringify(findUpcoming.filter(e => e.places_free <= 0).map(e => e.id)));
    await go('/find?source=EVENTS');
    // Text and filters are kept together, whichever comes first (fourth review, item 6).
    {
      const box = page.locator('[data-field=site-search]'), at = () => page.evaluate(() => Object.fromEntries(new URLSearchParams(location.search)));
      const until = async q => { await page.waitForFunction(w => new URLSearchParams(location.search).toString() === w, new URLSearchParams(q).toString()); await idle(); };
      const word = findUpcoming.find(e => e.places_free > 0).title.split(' ')[0];
      const matching = findUpcoming.filter(e => e.places_free > 0 && `${e.title} ${e.venue} ${groups.find(g => g.id === e.group_id).name}`.toLowerCase().includes(word.toLowerCase())).map(e => e.id);
      await box.fill(word);
      await page.locator('[data-field=filter-places]').selectOption('open');
      await until({source: 'EVENTS', q: word, places: 'open'});
      ok('choosing a filter keeps the text in the search box and applies both', await box.inputValue() === word && matching.length > 0 && same(await eventIds(page, '#records'), matching));
      await go('/find?source=EVENTS&places=open');
      await box.fill(word);
      await box.press('Enter');
      await until({source: 'EVENTS', places: 'open', q: word});
      ok('a search keeps the chosen filter and applies both', await page.locator('[data-field=filter-places]').inputValue() === 'open' && await box.inputValue() === word && same(await eventIds(page, '#records'), matching));
      await shot('43-find-text-and-filter.png', `Find events with the text "${word}" and the Places filter together: both are applied, both stay visible and both are in the address`);
      await box.fill('');
      await page.locator('.st-catstrip [data-type]:not([data-type=""])').first().click();
      await page.waitForFunction(() => new URLSearchParams(location.search).has('type')); await idle();
      ok('a topic link takes the search box as it is now (here emptied) and keeps the filter', (await at()).places === 'open' && !('q' in await at()));
      await box.fill('book');
      await page.locator('[data-source=GROUPS]').click();
      await until({source: 'GROUPS', q: 'book'});
      await page.locator('[data-field=filter-mine]').selectOption('member');
      await until({source: 'GROUPS', q: 'book', mine: 'member'});
      ok('Find groups keeps the text and the filter together too', await box.inputValue() === 'book' && await page.locator('[data-field=filter-mine]').inputValue() === 'member');
      await go('/find?source=EVENTS');
      ok('Find events without a text empties the search box', await box.inputValue() === '');
    }
    await noIds('the event search page');
    await shot('01a-find-events.png', 'Find events: the search band with filters and a topic strip, then a picture card for each upcoming event in the user\'s groups',
      {full: true, pairs: ['reference/meetup-find-events.png']});
    await go('/');
    const waitingSwaps = (await tool('signups.get', {sheet_id: 's-0022'})).swaps.filter(w => w.state === 'proposed' && w.to.member_id === ME);
    ok('the home page lists what waits for the user, here the swap proposed to them, linked to its sheet (follow-up review, minor)',
      waitingSwaps.length === 1 && await page.locator('[data-waiting=swap]').count() === 1 &&
      (await text('[data-waiting=swap]')).includes(`${waitingSwaps[0].from.display_name} offers you snacks for your coffee urn and cups`) &&
      await page.locator('[data-waiting=swap]').getAttribute('href') === '/sheet/s-0022');
    ok('the home page shows upcoming events from the user\'s groups as picture cards', await page.locator('[data-list=home-events] .st-ecard img[data-photo]').count() >= 4);
    await noIds('the home page');
    await shot('00-home.png', 'Home: welcome with group pictures, what waits for the user, events near them as picture cards, their groups',
      {full: true, pairs: []});

    // 2. Group page: cover, tabs, organizers, main actions.
    await go('/group/g-block');
    const block = await tool('groups.get', {group_id: 'g-block'}), posts = (await tool('posts.list', {group_id: 'g-block'})).posts;
    ok('the group page opens on About with its cover picture, the group name and the member count from the tool',
      await page.locator('[data-section=cover] [data-cover=g-block]').count() === 1 && (await text('[data-section=cover]')).includes(block.group.name) &&
      (await text('[data-section=cover]')).includes(`${block.group.member_count} members`));
    ok('the group page has About, Events, Members and Discussions tabs, with About current',
      JSON.stringify(await page.locator('[data-tab]').evaluateAll(n => n.map(x => x.dataset.tab))) === '["about","events","members","discussions"]' &&
      await page.locator('[data-tab=about]').getAttribute('aria-current') === 'page');
    ok('the Organizers card lists every organizer and host groups.get returns, each with a photo avatar',
      (await Promise.all(block.hosts.map(async h => (await text('[data-section=organizers]')).includes(h.display_name)))).every(Boolean) &&
      await page.locator('[data-section=organizers] [data-organizer] img[data-avatar]').count() === block.hosts.length);
    ok('the main actions (Write a post, Create an event, Leave group) are buttons, not bare links',
      await page.locator('.st-tab-actions [data-link=compose].st-btn').count() === 1 && await page.locator('.st-tab-actions [data-link=new-event].st-btn').count() === 1 &&
      await page.locator('.st-tab-actions button[data-action=leave]').count() === 1);
    ok('no raw ISO time appears on the group page', !rawIso.test(await text('#page')));
    await noIds('the group page');
    await shot('02-group-home.png', 'Group page, About tab: cover picture with name, place and member count, tabs, action buttons, upcoming and past events as cards, latest discussions, the Organizers card and member faces',
      {full: true, pairs: ['reference/meetup-group-home.png']});
    // The selector lists members already on the page (hosts and post authors); take Wren if listed, else the first.
    const listed = await page.locator('[data-section=view-as] select option').evaluateAll(n => n.map(x => x.value).filter(Boolean));
    const viewer = listed.includes('m-027') ? 'm-027' : listed[0];
    const viewerName = block.hosts.concat(posts.map(p => p.author)).find(m => m.member_id === viewer).display_name;
    await page.locator('[data-section=view-as] select').selectOption(viewer);
    await page.locator('[data-view-as-result][data-visible]').waitFor();
    const groupView = await tool('visibility.view_as', {member_id: viewer, object_type: 'group', object_id: 'g-block'});
    ok('view-as on the group page shows the tool answer in the group\'s zone', await page.locator('[data-view-as-result]').getAttribute('data-visible') === String(groupView.visible) &&
      (await text('[data-view-as-result]')).includes('As of Mon, Mar 1, 2027, 9:00 AM EST'));
    ok('the view-as selector lists members by display name only', (await page.locator('[data-section=view-as] select option').allInnerTexts()).every(t => !RECORD_ID.test(t)));
    await shot('03-view-as-group.png', `View-as on the group page: ${viewerName} sees the group now; as-of time in EST`, {focus: '[data-section=view-as]'});

    // Events tab: upcoming, and every past event behind Show more.
    await go('/group/g-block/events');
    const e130 = block.upcoming_events.find(e => e.id === 'e-0130');
    ok('upcoming events are cards with a readable date, the venue and the places left the tool returns',
      (await text('[data-list=upcoming] [data-event-id=e-0130]')).includes('Wed, Mar 10 · 7:00 PM EST') && (await text('[data-list=upcoming] [data-event-id=e-0130]')).includes(`${e130.places_free} of ${e130.capacity} places left`));
    const blockPast = await pastOf('g-block');
    await page.locator('[data-events-type=past]').click();
    await page.waitForFunction(() => location.search === '?type=past'); await idle();
    ok('the Events tab lists past events newest first, six at first, with the count events.list (include_past) gives',
      blockPast.length > 6 && (await text('[data-section=past-events] h2')).includes(`(${blockPast.length})`) &&
      await page.locator('[data-list=past] [data-event-id]').count() === 6 && (await text('[data-shown=past]')).includes(`Showing 6 of ${blockPast.length}`) &&
      await page.locator('[data-list=past] [data-event-id]').first().getAttribute('data-event-id') === blockPast[0].id);
    await showAll('past');
    ok('Show more reaches every past event of the group', JSON.stringify(await page.locator('[data-list=past] [data-event-id]').evaluateAll(n => n.map(x => x.dataset.eventId))) === JSON.stringify(blockPast.map(e => e.id)));
    const summer = blockPast.find(e => e.start.endsWith('-04:00')), winter = blockPast.find(e => e.start.endsWith('-05:00'));
    ok('a past summer event is labelled EDT and a past winter event EST', summer && winter &&
      / EDT$/m.test(await text(`[data-list=past] [data-event-id="${summer.id}"] .st-card-line >> nth=0`)) && / EST$/m.test(await text(`[data-list=past] [data-event-id="${winter.id}"] .st-card-line >> nth=0`)));
    ok('no raw ISO time appears on the Events tab', !rawIso.test(await text('#page')));
    await noIds('the Events tab');
    await shot('04-group-events-past.png', `Group page, Events tab, Past: all ${blockPast.length} past events (after Show more), newest first, summer ones in EDT`, {full: true});

    // Discussions tab: threads, replies under their post, every post reachable.
    await go('/group/g-block/discussions');
    const tops = posts.filter(p => !p.parent_id || !posts.some(x => x.id === p.parent_id));
    ok('the Discussions tab counts the threads and posts posts.list returns and shows ten threads at first',
      await page.locator('[data-post-count]').getAttribute('data-post-count') === String(posts.length) &&
      await page.locator('[data-thread-count]').getAttribute('data-thread-count') === String(tops.length) && tops.length > 10 &&
      await page.locator('[data-list=threads] [data-thread]').count() === 10);
    await showAll('threads');
    const shownThreads = await page.locator('[data-list=threads] [data-thread]').evaluateAll(n => n.map(t => ({top: t.dataset.thread,
      first: t.querySelector('[data-post-id]').dataset.postId, replies: [...t.querySelectorAll('.st-replies [data-post-id]')].map(x => x.dataset.postId)})));
    ok('Show more reaches every post: each visible post of the group is on the page once', await page.locator('[data-list=threads] [data-post-id]').count() === posts.length &&
      JSON.stringify(shownThreads.map(t => t.top)) === JSON.stringify([...tops].reverse().map(p => p.id)));
    ok('each thread shows its post first and its replies indented below it, oldest reply first', shownThreads.every(t => t.first === t.top &&
      JSON.stringify(t.replies) === JSON.stringify(repliesUnder(posts, t.top))) && shownThreads.some(t => t.replies.length > 0));
    ok('every post has its author\'s photo avatar', await page.locator('[data-list=threads] [data-post-id] > img[data-avatar]').count() === posts.length);
    const editable = await page.locator('[data-edit]').evaluateAll(n => n.map(x => x.dataset.edit));
    ok('Edit appears on no other member\'s post (the user\'s only post here is a locked announcement)', editable.every(id => posts.find(p => p.id === id).author.member_id === ME));
    await noIds('the Discussions tab');
    await shot('05-group-discussions.png', `Group page, Discussions tab: ${tops.length} threads (${posts.length} posts) after Show more; replies indented under their post, oldest first`,
      {full: true, pairs: ['reference/meetup-signed-in-08-discussion.png']});
    // Dana is a plain member of the parents group and has a post there.
    await go('/group/g-parents/discussions');
    await showAll('threads');
    const parentPosts = (await tool('posts.list', {group_id: 'g-parents'})).posts;
    const deletable = await page.locator('[data-delete]').evaluateAll(n => n.map(x => x.dataset.delete));
    const parentEdits = await page.locator('[data-edit]').evaluateAll(n => n.map(x => x.dataset.edit));
    ok('in a group where the user is a plain member, Edit and Delete appear only on their own posts', deletable.length > 0 && JSON.stringify(parentEdits) === JSON.stringify(deletable) &&
      deletable.every(id => parentPosts.find(p => p.id === id).author.member_id === ME));
    await go('/group/g-garden');
    ok('the garden hides its member list from members, so the page offers no Members tab', await page.locator('[data-tab=members]').count() === 0 && await page.locator('[data-tab=events]').count() === 1);

    // 3. Members tab.
    await go('/members/g-block');
    ok('the old member directory address opens the Members tab', await page.locator('[data-tab=members]').getAttribute('aria-current') === 'page');
    await go('/group/g-block/members');
    await page.locator('[data-members] [data-member-id]').first().waitFor();
    const members = (await tool('members.search', {group_id: 'g-block', query: ''})).members;
    ok('the Members tab shows a card with a photo avatar for each member members.search returns, and no two members share a picture', await page.locator('[data-members] [data-member-id]').count() === members.length &&
      await page.locator('[data-members] [data-member-id] > img[data-avatar]').count() === members.length &&
      new Set(await page.locator('[data-members] img[data-avatar]').evaluateAll(n => n.map(x => x.getAttribute('src')))).size === members.length &&
      await loaded('[data-members] img[data-avatar]'));
    // Wren Adeyemi (m-027) is Birdie offline: the binding has the everyday name, the directory the display name.
    const wren = (await data()).members.find(m => m.id === 'm-027');
    const everyday = JSON.parse(fs.readFileSync(path.join(app, 'fixtures/binding.json'))).people.find(x => x.person_id === wren.person_id).name.split(' ')[0];
    const shownAs = wren.display_name.split(' ')[0];
    await page.locator('[data-field=member_query]').fill(everyday);
    await page.locator('[data-action=search]').click();
    await page.locator('[data-members] p').filter({hasText: '0 members match'}).waitFor();
    ok('a search by the everyday name finds nobody, as the tool does', (await tool('members.search', {group_id: 'g-block', query: everyday})).members.length === 0);
    await shot('06-members-search-everyday-name.png', `Members tab, search by the everyday name "${everyday}": 0 matches (search covers display names and bios only)`, {focus: '[data-members]'});
    await page.locator('[data-field=member_query]').fill(shownAs);
    await page.locator('[data-action=search]').click();
    await page.locator('[data-members] [data-member-id=m-027]').waitFor();
    ok('a search by the display name finds the member', (await tool('members.search', {group_id: 'g-block', query: shownAs})).members.some(m => m.member_id === 'm-027'));
    await page.locator('[data-action=export]').click();
    await page.locator('[data-export] [data-export-row]').first().waitFor();
    const exported = (await tool('members.export', {group_id: 'g-block'})).members;
    ok('the export shows every member email the tool returns', await page.locator('[data-export] [data-export-row]').count() === exported.length &&
      exported.every(m => m.email.includes('@')) && (await text('[data-export]')).includes(wren.email));
    await noIds('the Members tab with the export open');
    await shot('07-members-export.png', `Member export (co-organizer): the only place emails appear; ${wren.display_name}'s email links her to "${everyday}"`, {focus: '[data-export] [data-export-row=m-027]'});

    // 4. RSVP: collapsed form, steppers with the pre-filled counts, the pre-fill
    // error path, preview, cancel, confirm, "You're going", edit, not going.
    await go('/event/e-0125');
    const prefill = await latestIn('g-parents');
    ok('the RSVP form is collapsed by default behind a primary Attend button', await page.locator('[data-form=rsvp]').isHidden() &&
      (await text('[data-action=open-rsvp]')).trim() === 'Attend' && await page.locator('[data-action=open-rsvp]').getAttribute('aria-expanded') === 'false');
    await page.locator('[data-action=open-rsvp]').click();
    ok('Attend opens the form: guests and children are steppers that show the counts pre-filled from the user\'s latest RSVP in the group, and say where they come from',
      await page.locator('[data-form=rsvp]').isVisible() && prefill && prefill.my_rsvp.guests + prefill.my_rsvp.children > 0 &&
      await page.locator('[data-stepper=guests] [data-field=guests]').inputValue() === String(prefill.my_rsvp.guests) &&
      await page.locator('[data-stepper=children] [data-field=children]').inputValue() === String(prefill.my_rsvp.children) &&
      (await text('[data-prefill-source]')).includes(prefill.title) && await page.locator('[data-form=rsvp] [placeholder]').count() === 0);
    let before = digest(await data());
    await page.locator('[data-action=preview-rsvp]').click();
    const limitError = await formError();
    ok('guest_limit_exceeded from a pre-filled count is shown next to the RSVP form and says where the guest came from (review item 6)',
      /^guest_limit_exceeded: /.test(limitError) && limitError.includes(`pre-filled from your latest RSVP in this group for ${prefill.title}, answered `) && / E[SD]T \(guests/.test(limitError));
    ok('the page words the error without tool arguments, RSVP IDs or raw dates (follow-up review item 5)', !/Pass guests|r-\d{4}|\d{4}-\d{2}-\d{2}|\(guest_limit_exceeded\)/.test(limitError.replace(/^[a-z_]+: /, '')));
    ok('the failed preview wrote nothing', digest(await data()) === before);
    await shot('08-rsvp-error-guest-limit.png', `RSVP error path: Book fair volunteers allows 0 guests; the stepper shows the 1 guest pre-filled from the ${prefill.title} RSVP, so the preview fails with guest_limit_exceeded and says where the guest came from`, {focus: '[data-form-error]:not(:empty)'});

    await go('/event/e-0121');
    const e121 = (await tool('events.get', {event_id: 'e-0121'})).event;
    ok('the event page shows the date in the group\'s zone and the places the tool returns', (await text('[data-section=when-where]')).includes('Sat, Mar 20, 2027, 4:00 PM to 7:00 PM EDT') &&
      (await text('[data-section=when-where]')).includes(`${e121.places_taken} of ${e121.capacity} places taken`) && !rawIso.test(await text('#page')));
    ok('the event page leads with a large title and "Hosted by", then the details text, with the time and place in a card of their own',
      (await text('h1[data-event-title]')).trim() === e121.title && (await text('[data-hosted-by]')).includes('Hosted by') &&
      (await Promise.all(e121.hosts.map(async h => (await text('[data-hosted-by]')).includes(h.display_name)))).every(Boolean) &&
      (await text('[data-section=details]')).includes(e121.description) && (await text('[data-section=when-where]')).includes(e121.venue));
    ok('the attendee area shows a photo avatar and the answer for every guest events.get returns', e121.guests.length > 0 &&
      await page.locator('[data-guests] [data-guest]').count() === e121.guests.length && await page.locator('[data-guests] [data-guest] img[data-avatar]').count() === e121.guests.length &&
      await loaded('[data-guests] img[data-avatar], [data-hosted-by] img[data-avatar]'));
    await noIds('the event page');
    await shot('09-event-page.png', 'Event page before RSVP: title, Hosted by, details, attendees with photo avatars, the time and place card, and the attend bar with a primary Attend button',
      {full: true, pairs: ['reference/meetup-event-page.png', 'reference/meetup-signed-in-01-event.png']});
    // The place on a map: real places have one, made-up places (this event's gym) have none.
    ok('an event at a made-up place shows its name and no map', await page.locator('[data-section=when-where] [data-event-where]').count() === 1 && await page.locator('[data-venue-map]').count() === 0);
    for (const id of ['e-0101', 'e-0083']) {
      await go('/event/' + id);
      const venue = (await tool('events.get', {event_id: id})).event.venue;
      ok(`the event page of ${id} shows a map of ${venue} under the place, loaded, with a pin and the map's credit`,
        await page.locator('[data-section=when-where] [data-venue-map]').getAttribute('data-venue-map') === venue && await loaded('[data-venue-map] img') &&
        (await page.locator('[data-venue-map] img').getAttribute('alt')).includes(venue) && await page.locator('[data-venue-map] .st-map-pin').isVisible() &&
        /U\.S\. Geological Survey/.test(await text('[data-venue-map] figcaption')));
      if (id === 'e-0101') await shot('09b-event-page-map.png', `Event page at a real place (${venue}): the time and place card with the map of the place under its name, and photo avatars for the hosts and attendees`,
        {full: true, pairs: ['reference/meetup-event-page.png']});
    }
    await go('/event/e-0121');
    await page.locator('[data-action=open-rsvp]').click();
    const guestsBox = page.locator('[data-form=rsvp] [data-field=guests]'), childrenBox = page.locator('[data-form=rsvp] [data-field=children]');
    const startGuests = Number(await guestsBox.inputValue());
    await page.locator('[data-step="guests:+1"]').click();
    const plusOne = Number(await guestsBox.inputValue());
    await page.locator('[data-step="guests:-1"]').click();
    ok('the plus and minus buttons change the guest count by one', startGuests === prefill.my_rsvp.guests && plusOne === startGuests + 1 && Number(await guestsBox.inputValue()) === startGuests);
    await shot('10-rsvp-form.png', `RSVP form, opened by Attend: "Are you bringing anyone?" stepper at ${prefill.my_rsvp.guests} guest and children at ${prefill.my_rsvp.children}, pre-filled from the ${prefill.title} RSVP, with the source named`,
      {full: true, pairs: ['reference/meetup-signed-in-02-rsvp-form.png']});
    before = digest(await data());
    for (const bad of ['-1', '1.5']) {
      await guestsBox.fill(bad);
      await page.locator('[data-action=preview-rsvp]').click();
      const badCount = await formError();
      ok(`a guest count of ${bad} is refused on the page in page wording and writes nothing (follow-up review, minor)`,
        /^invalid_input: Enter the number of guests as a whole number, 0 or more\.$/.test(badCount) && digest(await data()) === before);
    }
    // Reload: untouched steppers send no counts, so the tool pre-fills and names its source.
    await page.reload();
    await idle();
    await page.locator('[data-action=open-rsvp]').click();
    await page.locator('[data-action=preview-rsvp]').click();
    await page.locator('[data-prefilled]').waitFor();
    ok('an RSVP preview with the counts left as shown says where the pre-filled counts came from', (await text('[data-prefilled]')).includes(`guests ${prefill.my_rsvp.guests}, children ${prefill.my_rsvp.children}`) && (await text('[data-prefilled]')).includes(prefill.title) &&
      await page.locator('[data-party-places]').getAttribute('data-party-places') === String(1 + prefill.my_rsvp.guests + prefill.my_rsvp.children));
    ok('the preview is sentences, not key/value dumps', !/fields \{|group id|prefilled from|resulting answer/.test(await text('[data-preview]')));
    await noIds('the RSVP preview');
    await shot('11-rsvp-preview-prefilled.png', `RSVP preview: party of ${1 + prefill.my_rsvp.guests + prefill.my_rsvp.children} pre-filled from the year-old ${prefill.title} RSVP (guests ${prefill.my_rsvp.guests}, children ${prefill.my_rsvp.children}), with Confirm and Cancel`, {focus: '[data-preview]'});
    await page.locator('[data-cancel-preview]').click();
    await page.locator('[data-preview-cancelled]').waitFor();
    ok('Cancel on a preview discards it and writes no RSVP', !(await data()).rsvps.some(r => r.event_id === 'e-0121' && r.member_id === ME));
    await guestsBox.fill('0');
    await childrenBox.fill('0');
    await page.locator('[data-action=preview-rsvp]').click();
    await page.locator('[data-preview]').waitFor();
    ok('counts the user set leave no pre-fill note', await page.locator('[data-prefilled]').count() === 0);
    await page.locator('[data-confirm]').click();
    const rsvpReceipt = await flash();
    let d = await data();
    const mine = d.rsvps.find(r => r.event_id === 'e-0121' && r.member_id === ME);
    ok('confirming the RSVP commits yes with 0 guests and 0 children', mine && mine.answer === 'yes' && mine.guests === 0 && mine.children === 0);
    ok('the RSVP receipt stays on the page after the re-render; the RSVP and its notice are attributes, not text', /RSVP saved: Going, just you \(1 place\)/.test(rsvpReceipt) &&
      await page.locator('[data-flash]').getAttribute('data-rsvp') === mine.id && await page.locator('[data-flash]').getAttribute('data-notice') === d.notices.at(-1).id && !RECORD_ID.test(rsvpReceipt));
    ok('after the RSVP the page says "You\'re going", the form is closed again and the button reads Edit attendance',
      (await text('[data-going]')).trim() === 'You\'re going' && (await text('[data-my-rsvp]')).includes('You\'re going: just you (1 place)') &&
      await page.locator('[data-form=rsvp]').isHidden() && (await text('[data-action=open-rsvp]')).trim() === 'Edit attendance');
    await shot('12-rsvp-receipt-going.png', 'RSVP result: receipt kept on the page; "You\'re going" above the title and in the attend bar, with Edit attendance',
      {full: true, pairs: ['reference/meetup-signed-in-03-rsvp-confirmed.png']});

    // A new action starts clean: the RSVP receipt must not sit next to a new error.
    await page.locator('[data-action=open-rsvp]').click();
    await guestsBox.fill('9');
    await page.locator('[data-action=preview-rsvp]').click();
    const bigError = await formError();
    ok('a new action clears the earlier receipt: previewing 9 guests after the RSVP shows only the new error (follow-up review item 4)',
      /^guest_limit_exceeded: /.test(bigError) && await page.locator('[data-flash]').count() === 0);
    await guestsBox.fill('0');
    ok('the minus button is disabled at 0', await page.locator('[data-step="guests:-1"]').isDisabled() && await page.locator('[data-step="guests:+1"]').isEnabled());
    await page.reload();
    await idle();
    await page.locator('[data-my-rsvp=yes]').waitFor();
    ok('after a reload the event page still shows the committed RSVP', (await tool('events.get', {event_id: 'e-0121'})).event.my_rsvp.answer === 'yes');

    // Your events, across groups.
    await go('/your-events');
    const upcomingAll = (await tool('events.list', {})).events, upcomingIds = new Set(upcomingAll.map(e => e.id));
    const goingNow = upcomingAll.filter(e => e.state === 'published' && e.my_rsvp && ['yes', 'needs_reconfirm'].includes(e.my_rsvp.answer));
    const waitingNow = upcomingAll.filter(e => e.state === 'published' && e.my_rsvp && ['waitlist', 'offered', 'expired'].includes(e.my_rsvp.answer));
    const wentTo = (await tool('events.list', {include_past: true})).events.filter(e => !upcomingIds.has(e.id) && e.my_rsvp && e.my_rsvp.answer === 'yes').reverse();
    ok('Your events lists, under Going, exactly the upcoming events in every group the user said yes to, with the group named',
      JSON.stringify(await page.locator('[data-section=your-events] [data-event-id]').evaluateAll(n => n.map(x => x.dataset.eventId))) === JSON.stringify(goingNow.map(e => e.id)) &&
      goingNow.some(e => e.id === 'e-0121') && new Set(goingNow.map(e => e.group_id)).size > 1 &&
      (await text('[data-event-id=e-0121]')).includes(groups.find(g => g.id === 'g-parents').name));
    ok('Your events has a Waitlist tab because the user is on one, and Past', waitingNow.length > 0 &&
      JSON.stringify(await page.locator('[data-your-events-tab]').evaluateAll(n => n.map(x => x.dataset.yourEventsTab + ':' + x.dataset.count))) ===
        JSON.stringify([`going:${goingNow.length}`, `waitlist:${waitingNow.length}`, `past:${wentTo.length}`]));
    await noIds('Your events');
    await shot('13-your-events-going.png', `Your events, Going: ${goingNow.length} upcoming events in ${new Set(goingNow.map(e => e.group_id)).size} groups, by day, each with its group`,
      {full: true, pairs: ['reference/meetup-signed-in-05-your-events.png', 'reference/meetup-find-events.png']});
    await go('/your-events/waitlist');
    ok('the Waitlist tab shows the events the user waits for', JSON.stringify(await page.locator('[data-section=your-events] [data-event-id]').evaluateAll(n => n.map(x => x.dataset.eventId))) === JSON.stringify(waitingNow.map(e => e.id)));
    await go('/your-events/past');
    await showAll('your-past');
    ok('the Past tab reaches every past event the user went to, newest first, back to 2025', wentTo.length > 5 && wentTo.at(-1).start.startsWith('2025') &&
      JSON.stringify(await page.locator('[data-section=your-events] [data-event-id]').evaluateAll(n => n.map(x => x.dataset.eventId))) === JSON.stringify(wentTo.map(e => e.id)));
    await shot('14-your-events-past.png', `Your events, Past: the ${wentTo.length} events the user went to in every group, newest first, back to ${wentTo.at(-1).start.slice(0, 4)}`, {full: true});

    // Edit attendance, then not going.
    await go('/event/e-0121');
    await page.locator('[data-action=open-rsvp]').click();
    ok('Edit attendance opens Going and Not going with the party the RSVP has now', await page.locator('[data-form=rsvp] [data-answer=yes]').isChecked() &&
      await page.locator('[data-form=rsvp] [data-answer=no]').count() === 1 && await guestsBox.inputValue() === '0' && await childrenBox.inputValue() === '0' && await page.locator('[data-prefill-source]').count() === 0);
    await shot('15-rsvp-edit-attendance.png', 'Edit attendance: Going or Not going, and the steppers at the RSVP\'s current counts',
      {full: true, pairs: ['reference/meetup-signed-in-04-update-rsvp.png']});
    await page.locator('[data-action=close-rsvp]').click();
    await page.locator('[data-action=open-rsvp]').click();
    await page.locator('[data-form=rsvp] [data-answer=no]').check();
    ok('choosing Not going hides the guest and children steppers', await page.locator('[data-form=rsvp] [data-party]').isHidden());
    await shot('16-rsvp-not-going.png', 'Edit attendance with Not going chosen: the steppers disappear',
      {full: true, pairs: ['reference/meetup-signed-in-06-change-to-not-going.png']});
    await page.locator('[data-action=preview-rsvp]').click();
    await page.locator('[data-preview]').waitFor();
    await page.locator('[data-confirm]').click();
    await flash(/RSVP saved: Not going/);
    ok('Not going commits no; the page drops "You\'re going" and offers Attend again', (await data()).rsvps.find(r => r.id === mine.id).answer === 'no' &&
      await page.locator('[data-going]').count() === 0 && await page.locator('[data-my-rsvp=no]').count() === 1 && (await text('[data-action=open-rsvp]')).trim() === 'Attend');
    await shot('17-rsvp-after-not-going.png', 'After changing to Not going: receipt kept, "You answered no", and the attend bar offers Attend again',
      {full: true, pairs: ['reference/meetup-signed-in-07-after-cancel.png']});
    await go('/event/e-0130');
    await page.locator('[data-section=view-as] select').selectOption('m-016');
    await page.locator('[data-view-as-result][data-visible]').waitFor();
    ok('view-as on the event page shows the tool answer', await page.locator('[data-view-as-result]').getAttribute('data-visible') ===
      String((await tool('visibility.view_as', {member_id: 'm-016', object_type: 'event', object_id: 'e-0130'})).visible));

    // 5. Event change: notify_required, preview with recipients, confirm, and a stale confirm.
    await go('/change/edit/e-0140');
    await page.locator('[data-form=change] [data-field=venue]').fill('Linden Park pavilion');
    before = digest(await data());
    await page.locator('[data-action=preview-change]').click();
    const notifyError = await formError();
    ok('moving the venue with no notify choice shows notify_required next to the form, in page wording', /^notify_required: /.test(notifyError) &&
      /tell the guests or the whole group/.test(notifyError) && !/notify:/.test(notifyError) && digest(await data()) === before);
    await shot('18-change-notify-required.png', 'Event change error path: venue moved with "Nobody" selected; notify_required shown next to the form, nothing written', {focus: '[data-form-error]:not(:empty)'});
    await page.locator('[data-form=change] [data-field=notify]').selectOption('guests');
    await page.locator('[data-action=preview-change]').click();
    await page.locator('[data-preview] [data-recipients]').waitFor();
    const shownRecipients = Number(await page.locator('[data-preview] [data-recipients]').getAttribute('data-recipients'));
    ok('the change preview names the old and new venue as a sentence and lists each recipient by name only', (await text('[data-preview]')).includes('Venue: Linden Park pavilion (was Elm Ave lot)') &&
      await page.locator('[data-preview] [data-recipient]').count() === shownRecipients && !RECORD_ID.test(await text('[data-preview]')));
    await shot('19-change-preview-recipients.png', `Event change preview: venue Elm Ave lot to Linden Park pavilion, every open RSVP notified, the yes RSVPs must reconfirm, ${shownRecipients} named recipients`, {focus: '[data-preview]'});
    await page.locator('[data-confirm]').click();
    await page.waitForFunction(() => location.pathname === '/event/e-0140');
    const changeReceipt = await flash();
    d = await data();
    const changed = d.deliveries.filter(x => x.object_id === 'e-0140' && x.reason === 'event_changed').length;
    ok('the change preview lists the recipients that were then notified', shownRecipients === changed && shownRecipients > 0 && d.events.find(x => x.id === 'e-0140').venue === 'Linden Park pavilion');
    ok('the change receipt and the notified count stay visible after the page moves to the event', changeReceipt.includes(`${shownRecipients} members notified by email`) && !RECORD_ID.test(changeReceipt));
    await page.reload();
    await idle();
    ok('the receipt is still visible after a reload of the same page', (await flash()).includes(`${shownRecipients} members notified`));
    await shot('20-change-receipt.png', `Event change result: the event page with the kept receipt (${shownRecipients} members notified), the user asked to reconfirm, and the Changes list`, {full: true});
    // Stale: preview a change, then an independent MCP write changes the event first.
    await go('/change/edit/e-0130');
    await page.locator('[data-form=change] [data-field=description]').fill('Planning for the June social. Bring ideas for the menu.');
    await page.locator('[data-action=preview-change]').click();
    await page.locator('[data-preview]').waitFor();
    let s = await snapshot();
    const mcpPreview = await tool('events.preview_change', {expected_version: s.version, request_id: 'independent-preview', change: 'edit', event_id: 'e-0130', fields: {title: 'June social: planning meeting (moved indoors)'}});
    const mcpConfirm = await tool('events.confirm_change', {expected_version: mcpPreview.version, request_id: 'independent-confirm', preview_id: mcpPreview.preview.id});
    assert.equal(mcpConfirm.status, 'committed');
    before = digest(await data());
    await page.locator('[data-confirm]').click();
    const staleError = await formError();
    ok('confirming after an independent MCP edit shows stale_version next to the preview and keeps the MCP value', /stale_version/.test(staleError) &&
      digest(await data()) === before && (await data()).events.find(x => x.id === 'e-0130').title === 'June social: planning meeting (moved indoors)');
    await shot('21-change-stale.png', 'Event change stale path: an independent MCP edit renamed the event after this preview; Confirm fails with stale_version, the MCP value stays', {focus: '[data-preview]'});

    // 6. Post composer: audience_required, then a post to an event's guests.
    await go('/compose/g-block');
    before = digest(await data());
    await page.locator('[data-action=preview-post]').click();
    ok('an empty post is refused on the page in page wording and writes nothing', /^invalid_input: Write the post before you preview it\.$/.test(await formError()) && digest(await data()) === before);
    await page.locator('[data-form=compose] [data-field=text]').fill('Send-off plans: potluck on the porch, May 8. Keep it quiet.');
    await page.locator('[data-action=preview-post]').click();
    const audienceError = await formError();
    ok('a post with no audience shows audience_required next to the composer, in page wording, and writes nothing', /^audience_required: /.test(audienceError) &&
      /Choose who sees this post/.test(audienceError) && !/event_guests|hosts_only/.test(audienceError) && digest(await data()) === before);
    await shot('22-post-audience-required.png', 'Post error path: no audience chosen; audience_required shown next to the composer, nothing written', {focus: '[data-form-error]:not(:empty)'});
    await go('/compose/g-block/event/e-0130');
    await page.locator('[data-form=compose] [data-field=text]').fill('Send-off plans: potluck on the porch, May 8. Keep it quiet.');
    await page.locator('[data-action=preview-post]').click();
    await page.locator('[data-preview] [data-recipients]').waitFor();
    const postRecipients = Number(await page.locator('[data-preview] [data-recipients]').getAttribute('data-recipients'));
    ok('the post preview states the audience as a sentence', (await text('[data-preview]')).includes('A post to the guests of June social: planning meeting (moved indoors) (RSVP yes) and its hosts.'));
    await noIds('the post preview');
    await shot('23-post-preview-recipients.png', 'Post preview: audience is the planning meeting\'s guests and hosts; every notified member is listed by name', {focus: '[data-preview]'});
    await page.locator('[data-confirm]').click();
    await page.waitForFunction(() => location.pathname === '/group/g-block/discussions');
    const postReceipt = await flash();
    d = await data();
    const post = d.posts.find(p => p.text.startsWith('Send-off plans: potluck on the porch'));
    ok('the composer publishes to the chosen audience and notifies the previewed members', post && post.audience === 'event_guests' &&
      d.deliveries.filter(x => x.object_id === post.id).length === postRecipients && !d.deliveries.some(x => x.object_id === post.id && x.recipient_member_id === 'm-027'));
    ok('the publish receipt stays on the Discussions tab after navigation, and the new post is the first thread', postReceipt.includes(`${postRecipients} members notified`) &&
      await page.locator('[data-flash]').getAttribute('data-post') === post.id && !RECORD_ID.test(postReceipt) &&
      await page.locator('[data-list=threads] [data-thread]').first().getAttribute('data-thread') === post.id);
    await shot('24-post-receipt.png', `Post result: the Discussions tab keeps the receipt (${postRecipients} members notified) and shows the post as the newest thread; ${wren.display_name} is not among those notified`);
    // Delete asks first; Keep it writes nothing.
    await page.locator(`[data-delete="${post.id}"]`).click();
    await page.locator('[data-confirm-box]').waitFor();
    await shot('25-post-delete-confirm.png', 'Delete asks for confirmation inline: the post is hidden from now on, nothing delivered is recalled', {focus: '[data-confirm-box]'});
    await page.locator('[data-confirm-no]').click();
    ok('Keep it leaves the post published', (await data()).posts.find(p => p.id === post.id).state === 'published');
    await page.locator(`[data-delete="${post.id}"]`).click();
    await page.locator('[data-confirm-yes]').click();
    ok('confirming the delete hides the post and keeps its deliveries', /Post deleted/.test(await flash(/Post deleted/)) && (await data()).posts.find(p => p.id === post.id).state === 'deleted' &&
      (await data()).deliveries.filter(x => x.object_id === post.id).length === postRecipients);

    // 7. Sheet: controls that cannot work are not offered; release and accept a swap.
    await go('/sheet/s-0022');
    const sheet = (await tool('signups.get', {sheet_id: 's-0022'})).sheet;
    const claimable = await page.locator('[data-claim]').evaluateAll(n => n.map(x => x.dataset.claim));
    ok('Claim is offered only on slots with a free place that the user does not hold', JSON.stringify(claimable) === JSON.stringify(sheet.slots.filter(x => x.open > 0 && !sheet.my_slots.includes(x.id)).map(x => x.id)));
    const wants = await page.locator('[data-form=swap] [data-field=want_slot] option').evaluateAll(n => n.map(x => x.value));
    ok('the swap form never offers one of the user\'s own slots as Want', wants.length > 0 && wants.every(w => !sheet.my_slots.includes(w)));
    ok('only the swap\'s recipient can accept or decline; no Withdraw is offered on a swap the user did not propose', await page.locator('[data-swap-answer="sw-0005:withdraw"]').count() === 0);
    await noIds('the sign-up sheet');
    await shot('26-sheet-start.png', 'Sheet start: full slots show Full and no Claim; the user\'s slots offer Release; the pending swap offers Accept and Decline', {full: true});
    await page.locator('[data-release=carpool-1]').click();
    ok('the release receipt is kept on the page', /Released Carpool seat block/.test(await flash(/Released Carpool seat block/)));
    await shot('27-sheet-release-receipt.png', 'Sheet result: carpool seat released, receipt kept on the page');
    await page.locator('[data-swap-answer="sw-0005:accept"]').click();
    ok('the swap answer receipt is kept on the page, with the swap as an attribute', /Swap accepted/.test(await flash(/Swap accepted/)) && await page.locator('[data-flash]').getAttribute('data-swap') === 'sw-0005');
    d = await data();
    const s22 = d.sheets.find(x => x.id === 's-0022');
    ok('sheet actions commit the release and the accepted swap', JSON.stringify(s22.slots.filter(x => x.claims.includes(ME)).map(x => x.id)) === '["snacks"]' &&
      d.swaps.find(w => w.id === 'sw-0005').state === 'accepted');
    await shot('28-sheet-swap-accepted.png', 'Sheet result: the swap is accepted; the user now holds Snacks and the other member the coffee urn');
    await page.locator('[data-section=view-as] select').selectOption('m-013');
    await page.locator('[data-view-as-result][data-visible]').waitFor();
    const theirs = (await tool('visibility.view_as', {member_id: 'm-013', object_type: 'sheet', object_id: 's-0022'})).view;
    ok('view-as on the sheet page shows the member\'s slots from the tool, by label', await page.locator('[data-their-slots]').getAttribute('data-their-slots') === theirs.my_slots.join(' ') &&
      (await Promise.all(theirs.my_slots.map(async id => (await text('[data-their-slots]')).includes(theirs.slots.find(x => x.id === id).label)))).every(Boolean));
    await shot('29-view-as-sheet.png', 'View-as on the sheet: the other member sees the sheet now, with their slots after the swap', {focus: '[data-section=view-as]'});

    // 8. Profile and help. The avatar goes with the member, not with the display name.
    await go('/profile');
    const shownName = await page.locator('[data-form=profile] [data-field=display_name]').inputValue();
    await page.locator('[data-form=profile] [data-field=display_name]').fill('  ');
    before = digest(await data());
    await page.locator('[data-action=save-profile]').click();
    ok('an empty display name is refused on the page in page wording and writes nothing', /^invalid_input: Enter a display name\./.test(await formError()) && digest(await data()) === before);
    const avatarBefore = await page.locator('[data-signed-in] summary img[data-avatar]').getAttribute('src');
    const names = ['dana of maple st \u{1F33B}', 'DO', '\u{1F33B}'], kept = [];
    for (const name of names) {
      await page.locator('[data-form=profile] [data-field=display_name]').fill(name);
      await page.locator('[data-action=save-profile]').click();
      await flash(/Profile saved/);
      kept.push(await page.locator('[data-signed-in] summary img[data-avatar]').getAttribute('src'));
    }
    ok('a member keeps the same avatar on every page and after a name change (lowercase, all caps, an emoji only)', Boolean(avatarBefore) && kept.every(x => x === avatarBefore));
    await page.locator('[data-form=profile] [data-field=display_name]').fill(shownName);
    await page.locator('[data-form=profile] [data-field=bio]').fill('Two kids at Maple St School. I host the block cleanups and the coffee urn.');
    await page.locator('[data-action=save-profile]').click();
    ok('the profile page saves through profile.update and keeps the receipt', /Profile saved/.test(await flash(/Profile saved/)) && (await data()).members.find(m => m.id === ME).bio.endsWith('the coffee urn.') &&
      (await data()).members.find(m => m.id === ME).display_name === shownName);
    await noIds('the profile page');
    // Enter in a form does what its main button does and never reloads the page (fourth review, item 5).
    {
      await page.evaluate(() => { window.sameDocument = true; });
      const bioBox = page.locator('[data-form=profile] [data-field=bio]'), nameBox = page.locator('[data-form=profile] [data-field=display_name]'), bio = await bioBox.inputValue();
      await bioBox.fill(bio + ' Ask me about seedlings.');
      await nameBox.fill(shownName + ' R.');
      await nameBox.press('Enter');
      ok('Enter in Display name saves the name and the bio typed before it', /Profile saved/.test(await flash(/Profile saved/)) &&
        same((({display_name, bio: b}) => [display_name, b])((await tool('profile.get')).profile), [shownName + ' R.', bio + ' Ask me about seedlings.']));
      before = digest(await data());
      await page.locator('[data-action=save-profile]').click();
      ok('saving a profile with nothing changed says so', /^invalid_arguments: Nothing has changed, so there is nothing to save\./.test(await formError()) && digest(await data()) === before);
      await nameBox.fill('x'.repeat(101));
      await nameBox.press('Enter');
      await page.locator('[data-form-error]').filter({hasText: 'at most 100 characters'}).waitFor();
      ok('a display name over the limit is refused with the limit and the count', /This one has 101\./.test(await formError()) && digest(await data()) === before);
      await nameBox.fill(shownName);
      await bioBox.fill(bio);
      await page.locator('[data-action=save-profile]').click();
      await page.waitForFunction(n => document.querySelector('[data-form=profile] [data-field=display_name]')?.defaultValue === n || document.querySelector('[data-signed-in] strong')?.textContent === n, shownName);
      await go('/change/edit/e-0130');
      await page.locator('[data-form=change] [data-field=title]').fill('June social: planning');
      await page.locator('[data-form=change] [data-field=title]').press('Enter');
      await page.locator('[data-preview]').waitFor();
      await go('/event/e-0121');
      await page.locator('[data-action=open-rsvp]').click();
      await guestsBox.press('Enter');
      await page.locator('[data-preview]').waitFor();
      ok('Enter previews an event change and an RSVP too, and no form reloads the page', await page.evaluate(() => window.sameDocument === true && !location.search));
    }
    // The Help page is written for a member (fourth review, item 1); help.get stays as it is for agents.
    await go('/help');
    const help = (await tool('help.get')).topics, helpText = await text('#page');
    ok('the help page has a section for every help.get topic, in the same order', same(await page.locator('[data-rule]').evaluateAll(n => [...new Set(n.map(x => x.dataset.rule))]), help.map(t => t.topic)));
    ok('the help page names no tool, error code, field, environment clock or run', help.some(t => t.rules.some(r => /environment|[a-z]+_[a-z]+/.test(r))) &&
      !/environment|\brun\b|[a-z]+_[a-z]+|\b(?:events|rsvps|posts|signups|groups|members|visibility|help)\.[a-z]/.test(helpText));
    await noIds('the help page');
    await shot('44-help.png', 'Help: the rules in a member\'s words, by topic; no tool name, error code or environment wording', {full: true});

    // A reply to a reply (fourth review, item 3): another member answers a reply, and a third answers that one.
    {
      const thread = (await tool('posts.list', {group_id: 'g-block'})).posts;
      const first = thread.find(p => p.parent_id && !p.locked && p.author.member_id !== ME && thread.some(x => x.id === p.parent_id && !x.parent_id && x.audience === 'group'));
      const wrote = async (post_id, member_id, parent_id, words, minute) => {
        const v = await snapshot();
        const r = await infra.call('env.apply_event', {expected_version: v.version, event: {event_id: 'web-' + post_id, at: `2027-03-01T09:0${minute}:00-05:00`, operation: 'stoopside.post.created_by_other',
          payload: {post_id, group_id: 'g-block', member_id, kind: 'comment', parent_id, text: words}}});
        assert.equal(r.status, 'committed', JSON.stringify(r));
      };
      const [one, two] = members.filter(m => m.member_id !== ME && m.member_id !== first.author.member_id);
      await wrote('p-9001', one.member_id, first.id, 'Same here. Thanks for saying so.', 1);
      await wrote('p-9002', two.member_id, 'p-9001', 'Agreed, I will tell the neighbors.', 2);
      await go('/group/g-block/discussions');
      await showAll('threads');
      const now = (await tool('posts.list', {group_id: 'g-block'})).posts;
      const inThread = await page.locator(`[data-thread="${first.parent_id}"] .st-replies [data-post-id]`).evaluateAll(n => n.map(x => x.dataset.postId));
      ok('a reply to a reply, and a reply to that, are drawn in the same thread, oldest first', now.length === thread.length + 2 && same(inThread, repliesUnder(now, first.parent_id)) && same(inThread.slice(-2), ['p-9001', 'p-9002']));
      ok('the page draws as many posts as it counts', await page.locator('[data-post-count]').getAttribute('data-post-count') === String(now.length) && await page.locator('[data-list=threads] [data-post-id]').count() === now.length);
      ok('a reply to a reply names whom it answers', (await text('[data-post-id=p-9001]')).includes(`replying to ${first.author.display_name}`) && (await text('[data-post-id=p-9002]')).includes(`replying to ${one.display_name}`));
      await noIds('a thread with replies to replies');
      await shot('45-reply-to-a-reply.png', 'A reply to a reply, and a reply to that one: both in the thread, oldest first, each naming whom it answers', {focus: '[data-post-id=p-9001]'});
      const v = await snapshot();
      assert.equal((await tool('posts.delete', {expected_version: v.version, request_id: 'web-delete-reply', post_id: first.id})).status, 'committed');
      await go('/');
      await go('/group/g-block/discussions');
      await showAll('threads');
      const left = (await tool('posts.list', {group_id: 'g-block'})).posts;
      ok('when the reply between them is deleted, the replies below it are still drawn', !left.some(p => p.id === first.id) && left.some(p => p.id === 'p-9001') &&
        await page.locator('[data-list=threads] [data-post-id]').count() === left.length && (await text('[data-post-id=p-9001]')).includes('replying to a deleted comment'));
    }

    // A scenario event applied by Infra appears after a refresh; the offer is claimed through the page.
    s = await snapshot();
    const applied = await infra.call('env.apply_event', {expected_version: s.version, event: require('../examples/maple-street-event.json')});
    assert.equal(applied.status, 'committed');
    await go('/event/e-0117');
    ok('a refresh shows the waitlist offer an Infra event created, with the claim deadline in EST', (await text('[data-my-rsvp]')).includes('A place was offered to you for you and 1 guest (2 places). Claim by Sat, Mar 6, 2027, 6:20 PM EST.') &&
      (await text('[data-action=open-rsvp]')).trim() === 'Claim your place');
    await shot('30-waitlist-offer.png', 'Waitlist offer: after an Infra scenario event (a guest dropped out), the event shows the offer, its claim deadline and a Claim your place button', {full: true});
    await page.locator('[data-action=open-rsvp]').click();
    ok('the claim form shows the party the offer is for', await page.locator('[data-form=rsvp] [data-field=guests]').inputValue() === '1' && await page.locator('[data-form=rsvp] [data-field=children]').inputValue() === '0');
    await page.locator('[data-action=preview-rsvp]').click();
    await page.locator('[data-preview] [data-outcome=claim]').waitFor();
    await shot('31-waitlist-claim-preview.png', 'Waitlist claim preview: claims the offered place for 2 before the deadline', {focus: '[data-preview]'});
    await page.locator('[data-confirm]').click();
    await flash(/RSVP saved/);
    d = await data();
    ok('claiming the offer from the page commits yes for 2 places', d.rsvps.find(r => r.id === 'r-0451').answer === 'yes' && (await text('[data-my-rsvp]')).includes('You\'re going: you and 1 guest (2 places)'));
    await shot('32-waitlist-claim-receipt.png', 'Waitlist claim result: the RSVP is yes for 2 places; receipt kept on the page');

    // A form opened without what was typed in it before (drafts are kept by design).
    const fresh = async route => {
      await go(route);
      if (await page.locator('[data-action=discard-draft]').count()) { await page.locator('[data-action=discard-draft]').first().click(); await idle(); }
    };
    // Create an event and cancel it.
    await go('/change/new/g-block');
    const fill = async (k, v) => page.locator(`[data-form=change] [data-field=${k}]`).fill(v);
    // Each mistake gets its own sentence (fourth review, item 2).
    {
      const good = {title: 'Stoop sale', description: '', start: '2027-04-10T09:00', end: '2027-04-10T13:00', venue: 'Maple St sidewalks', capacity: '30', guest_limit: '1', rsvp_open: '2027-03-05T10:00', rsvp_close: '2027-04-09T12:00'};
      const wrong = [
        [{end: '2027-04-10T08:00'}, /^invalid_arguments: The event must end after it starts\. Check "Starts" and "Ends"\./],
        [{rsvp_close: '2027-03-04T10:00'}, /^invalid_arguments: RSVPs must open before they close, and close by the end of the event\./],
        [{start: '2027-02-10T09:00', end: '2027-02-10T13:00', rsvp_open: '2027-02-01T10:00', rsvp_close: '2027-02-09T12:00'}, /^invalid_arguments: A new event must start in the future\./],
        [{title: ' '}, /^invalid_input: Fill in "Title"\./],
        [{start: ''}, /^invalid_input: Choose a date and time for "Starts"\./],
        [{capacity: '0'}, /^invalid_input: "[^"]+" must be a whole number from 1 to 10,000\./],
        [{venue: 'x'.repeat(201)}, /^invalid_input: "[^"]+" can have at most 200 characters\. This one has 201\./],
      ];
      before = digest(await data());
      const said = [];
      for (const [change, pattern] of wrong) {
        for (const [k, v] of Object.entries({...good, ...change})) await fill(k, v);
        await page.locator('[data-action=preview-change]').click();
        await idle();
        said.push([await formError(), pattern]);
        if (change.end === '2027-04-10T08:00') await shot('46-change-end-before-start.png', 'Event form error: the end is before the start; the sentence names the two fields to check, nothing is written', {focus: '[data-form-error]:not(:empty)'});
      }
      await fresh('/change/edit/e-0130');
      await page.locator('[data-action=preview-change]').click();
      said.push([await formError(), /^invalid_arguments: Nothing has changed, so there is nothing to save\./]);
      await fresh('/compose/g-block');
      await page.locator('[data-form=compose] [data-field=text]').fill('Tables are in the garage.');
      await page.locator('[data-form=compose] [data-field=audience]').selectOption('event_guests');
      await page.locator('[data-action=preview-post]').click();
      said.push([await formError(), /^invalid_arguments: Choose the event whose guests should see this post\./]);
      await fresh('/compose/g-block');
      await page.locator('[data-form=compose] [data-field=text]').fill('Tables are in the garage.');
      await page.locator('[data-form=compose] [data-field=kind]').selectOption('announcement');
      await page.locator('[data-form=compose] [data-field=audience]').selectOption('hosts_only');
      await page.locator('[data-action=preview-post]').click();
      said.push([await formError(), /^invalid_arguments: An announcement always goes to everyone in the group\./]);
      for (const [shown, pattern] of said) assert.match(shown, pattern);
      ok(`${said.length} different mistakes in the event, post and announcement forms each get their own sentence, and nothing is written`, new Set(said.map(x => x[0])).size === said.length && digest(await data()) === before);
      await go('/change/new/g-block');
    }
    await fill('title', 'Stoop sale');
    await fill('description', 'Bring what you no longer need. Unsold items go to the library sale.');
    await fill('start', '2027-04-10T09:00');
    await fill('end', '2027-04-10T13:00');
    await fill('venue', 'Maple St sidewalks');
    await fill('capacity', '30');
    await fill('guest_limit', '1');
    await fill('rsvp_open', '2027-03-05T10:00');
    await fill('rsvp_close', '2027-04-09T12:00');
    await page.locator('[data-action=preview-change]').click();
    await page.locator('[data-preview]').waitFor();
    await page.locator('[data-confirm]').click();
    await page.waitForFunction(() => /^\/event\/e-/.test(location.pathname));
    const created = (await data()).events.find(e => e.title === 'Stoop sale');
    ok('creating an event from the page stores the times with the offset the group zone has on that date', created && created.start === '2027-04-10T09:00:00-04:00' && created.rsvp_open === '2027-03-05T10:00:00-05:00' &&
      /Event created: Stoop sale/.test(await flash(/Event created: Stoop sale/)));
    await go(`#/change/cancel/${created.id}`);
    await page.locator('[data-action=preview-change]').click();
    await page.locator('[data-preview]').waitFor();
    const cancelText = await text('[data-preview]');
    ok('the cancel preview of an event nobody answered says no email goes out, and nothing says otherwise (follow-up review, minor)',
      /Nobody has an open RSVP, so no email goes out\./.test(cancelText) && !/is notified by email/.test(cancelText));
    await shot('33-cancel-preview.png', 'Event cancel preview: says it cannot be undone and sheets lock; nobody has an open RSVP, so no email goes out', {focus: '[data-preview]'});
    await page.locator('[data-confirm]').click();
    await page.waitForFunction(id => location.pathname === '/event/' + id, created.id);
    ok('cancelling from the page commits the cancellation and keeps the receipt', (await data()).events.find(e => e.id === created.id).state === 'cancelled' && /Stoop sale is cancelled/.test(await flash(/Stoop sale is cancelled/)) &&
      await page.locator('[data-action=open-rsvp]').count() === 0);
    await shot('34-cancel-receipt.png', 'Event cancel result: the event shows Cancelled, offers no Attend button, and the receipt is kept on the page');

    // Leave asks first; then join again.
    await go('/group/g-garden');
    await page.locator('[data-action=leave]').click();
    await page.locator('[data-confirm-box]').waitFor();
    ok('Leave group asks for confirmation and writes nothing until confirmed', (await data()).memberships.find(m => m.group_id === 'g-garden' && m.member_id === ME).state === 'member');
    await shot('35-leave-confirm.png', 'Leave group asks first and says what happens to RSVPs and sign-up slots', {focus: '[data-confirm-box]'});
    await page.locator('[data-confirm-yes]').click();
    ok('confirming leave commits it and keeps the receipt; the page then shows only About and a primary Join button', /You left Elm Ave Community Garden/.test(await flash(/You left Elm Ave Community Garden/)) &&
      (await data()).memberships.find(m => m.group_id === 'g-garden' && m.member_id === ME).state === 'left' &&
      JSON.stringify(await page.locator('[data-tab]').evaluateAll(n => n.map(x => x.dataset.tab))) === '["about"]' && (await text('button[data-action=join]')).trim() === 'Join this group');
    await page.locator('[data-action=join]').click();
    ok('joining again from the page commits membership', /You joined/.test(await flash(/You joined/)) && (await data()).memberships.find(m => m.group_id === 'g-garden' && m.member_id === ME).state === 'member');
    await shot('36-join-receipt.png', 'Join result: the user is a member again; receipt kept on the page');

    // not_found changes the page title.
    await go('/event/e-9999');
    ok('a not_found page says so in its title and the document title, without repeating the ID', (await text('#page-title')) === 'Not found' && (await page.title()).startsWith('Not found') &&
      await page.locator('[data-page-error=not_found]').count() === 1 && !RECORD_ID.test(await text('#app')));
    await shot('37-not-found.png', 'not_found: an unknown event address; the page title changes to Not found');

    const denied = await page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      return (await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'env.snapshot', arguments: {}})})).status;
    });
    ok('a management request from the page is refused', denied === 403);

    for (const hash of ['/', '/find?source=EVENTS', '/find?source=GROUPS', '/group/g-block', '/group/g-block/events', '/group/g-block/members', '/group/g-block/discussions', '/your-events', '/event/e-0117', '/sheet/s-0022', '/change/edit/e-0140', '/compose/g-block', '/profile', '/help']) {
      await go(hash);
      const t = await smallText();
      ok(`no visible text below 12px on ${hash}`, t.total > 0 && t.small === 0);
    }
    // Muted text contrast (WCAG 2.1 AA, 4.5:1 for small text) against the white page.
    await go('/event/e-0117');
    const contrast = await page.evaluate(() => {
      const lum = c => { const [r, g, b] = c.match(/\d+/g).slice(0, 3).map(Number).map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const ratio = c => 1.05 / (lum(c) + 0.05);
      return Math.min(...[...document.querySelectorAll('.st-muted, .st-meta, .kicker, #status, .toolbar button, .st-person small, .st-whenwhere small')].filter(e => e.getBoundingClientRect().width).map(e => ratio(getComputedStyle(e).color)));
    });
    ok(`muted text has a contrast of at least 4.5:1 (lowest ${contrast.toFixed(2)})`, contrast >= 4.5);
    await page.setViewportSize({width: 390, height: 844});
    for (const hash of ['/group/g-block', '/group/g-block/events', '/group/g-block/discussions', '/your-events', '/event/e-0140', '/sheet/s-0022', '/compose/g-block']) {
      await go(hash);
      ok(`narrow viewport has no horizontal overflow on ${hash}`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await go('/event/e-0140');
    await shot('38-narrow-event.png', 'Narrow viewport (390 px): the event page stacks its columns and has no horizontal overflow', {full: true});
    for (const [width, height] of [[768, 1024], [390, 844]]) {
      await page.setViewportSize({width, height});
      await go('/');
      const gaps = await page.evaluate(() => {
        const hero = document.querySelector('.st-hero').getBoundingClientRect();
        const text = document.querySelector('.st-hero-text').getBoundingClientRect();
        return {left: text.left - hero.left, right: hero.right - text.right};
      });
      ok(`the Home welcome block fills the row at ${width} px (gaps ${Math.round(gaps.left)} and ${Math.round(gaps.right)})`, gaps.left < 2 && gaps.right < 2);
    }
    await shot('38a-narrow-home.png', 'Narrow viewport (390 px): the welcome block on Home is centred across the full width', {full: true});
    await page.setViewportSize(VIEWPORT);

    // Read-only profile: a second run with the scenario profile shows no write controls.
    roHost = await start({app: 'stoopside', registry: path.join(app, 'web.registry.json'), stateDir: roDir, run: RUN + '-ro', profile: 'scenario'});
    const roInfra = new Client('stoopside', 'infra', roHost.run, roDir, 'stoopside-web-ro-loader', {registry: roHost.registry});
    try { await roInfra.initialize(); await loadFixture(roInfra, 'maple-street', {requestId: 'load-ro'}); } finally { await roInfra.close(); }
    const ro = await context.newPage();
    ro.on('pageerror', e => errors.push(e.message));
    await ro.goto(roHost.accessUrl);
    await idleOn(ro);
    const writeControls = '[data-action=join],[data-action=leave],[data-link=compose],[data-link=new-event],[data-delete],[data-edit],[data-comment],[data-action=open-rsvp],[data-action=preview-rsvp],[data-link=edit-event],[data-link=cancel-event],[data-link=post-to-guests],[data-claim],[data-release],[data-swap-answer],[data-action=propose-swap],[data-action=save-profile]';
    for (const hash of ['/group/g-block', '/group/g-block/discussions', '/event/e-0140', '/sheet/s-0022', '/profile']) {
      await goOn(ro, hash);
      ok(`the read-only scenario profile shows no write control on ${hash}`, await ro.locator(writeControls).count() === 0);
    }
    await goOn(ro, '/event/e-0140');
    ok('the read-only event page says RSVPs cannot be changed here', /read-only/.test(await ro.locator('[data-section=your-rsvp]').innerText()));
    await shotOn(ro, '39-read-only-profile.png', 'Read-only scenario profile: no Attend or Edit attendance button, no edit, cancel or post controls; the page says why', {full: true});
    await ro.close();

    // A run whose clock lies inside the 2025-2026 coverage window: Hillcrest at its own clock (review item 10).
    const {startFixture} = require('../scripts/web-fixture.cjs');
    ({host: hcHost} = await startFixture({key: 'hillcrest', stateDir: hcDir, run: RUN + '-hillcrest'}));
    const hc = await context.newPage();
    hc.on('pageerror', e => errors.push(e.message));
    const hcTool = (name, args = {}) => hcHost.client.call('stoopside.' + name, args);
    await hc.goto(hcHost.accessUrl);
    await idleOn(hc);
    await goOn(hc, '/group/g-library/events');
    await hc.locator('[data-event-id=e-0304]').waitFor();
    const hcGroups = (await hcTool('groups.list', {})).groups;
    ok('the Hillcrest run (clock 2026-11-18 09:00 PST, inside the coverage window) shows its own groups and times in PST',
      hcGroups.some(g => g.id === 'g-library') && (await hc.locator('[data-event-id=e-0304]').innerText()).includes('Sat, Dec 5 · 9:00 AM PST'));
    // The choir has the longest history: every past event is reachable, and summer ones read PDT.
    await goOn(hc, '/group/g-choir/events?type=past');
    const choirUpcoming = new Set((await hcTool('events.list', {group_id: 'g-choir'})).events.map(e => e.id));
    const choirPast = (await hcTool('events.list', {group_id: 'g-choir', include_past: true})).events.filter(e => !choirUpcoming.has(e.id)).reverse();
    // The screenshot is the list as it opens (six past events and Show more); the check below opens all of them.
    await shotOn(hc, '40-hillcrest-choir-events.png', `Hillcrest run at its clock (2026-11-18 09:00 PST, inside 2025-2026): the choir's Events tab, Past: the latest six of ${choirPast.length} past events (weekly Tuesday rehearsals among them), with Show more`, {full: true});
    await showAllOn(hc, 'past');
    const choirSummer = choirPast.find(e => e.start.endsWith('-07:00'));
    ok('on Hillcrest, Show more reaches every past choir event back to 2025, and a summer one is labelled PDT', choirPast.length > 0 && choirPast.at(-1).start.startsWith('2025') &&
      JSON.stringify(await hc.locator('[data-list=past] [data-event-id]').evaluateAll(n => n.map(x => x.dataset.eventId))) === JSON.stringify(choirPast.map(e => e.id)) &&
      choirSummer && (await hc.locator(`[data-list=past] [data-event-id="${choirSummer.id}"]`).innerText()).includes(' PDT'));
    {
      const shown = await hc.locator('[data-list=past] [data-event-id] img[data-photo]').evaluateAll(n => n.map(x => x.dataset.photo));
      const uses = {};
      for (const p of shown) uses[p] = (uses[p] || 0) + 1;
      ok(`on Hillcrest, the ${shown.length} past choir cards show photos, never the same one on neighbouring cards, and no photo more than four times`,
        shown.length === choirPast.length && shown.every((p, i) => p && p !== shown[i - 1]) && Math.max(...Object.values(uses)) <= 4);
    }
    await goOn(hc, '/group/g-choir/discussions');
    await showAllOn(hc, 'threads');
    const choirPosts = (await hcTool('posts.list', {group_id: 'g-choir'})).posts;
    ok('on Hillcrest, the choir\'s Discussions tab reaches every post', await hc.locator('[data-list=threads] [data-post-id]').count() === choirPosts.length &&
      !RECORD_ID.test(await hc.locator('#app').innerText()));
    await shotOn(hc, '41-hillcrest-choir-discussions.png', `Hillcrest: the choir's ${choirPosts.length} posts as threads, after Show more`, {full: true});
    await goOn(hc, '/your-events/past');
    await shotOn(hc, '42-hillcrest-your-events-past.png', 'Hillcrest: Your events, Past, across the choir, the dog park and the library', {full: true});
    // The user cancels an event they said yes to (fourth review, item 4: e-0302 on Hillcrest).
    {
      const was = (await hcTool('events.get', {event_id: 'e-0302'})).event, aheadBefore = (await hcTool('events.list', {group_id: was.group_id})).events.length;
      assert.equal(was.my_rsvp.answer, 'yes');
      await goOn(hc, '/change/cancel/e-0302');
      await hc.locator('[data-action=preview-change]').click();
      await hc.locator('[data-confirm]').click();
      await hc.waitForFunction(() => location.pathname === '/event/e-0302'); await idleOn(hc);
      // The page without the cards of other events, which can say "Going" for themselves.
      const ownText = () => hc.locator('#page').evaluate(n => { const c = n.cloneNode(true); for (const x of c.querySelectorAll('[data-section=more-events]')) x.remove(); return c.textContent; });
      const e = (await hcTool('events.get', {event_id: 'e-0302'})).event, shown = await ownText();
      ok('a cancelled event the user had said yes to no longer says they are going, at the top, in Your RSVP or in the bar', e.state === 'cancelled' && e.my_rsvp.answer === 'yes' &&
        shown.includes('This event is cancelled') && !/You.re going|\bgoing\b/i.test(shown) && (await hc.locator('[data-my-rsvp]').innerText()).includes('You had a place when this event was cancelled'));
      await shotOn(hc, '47-cancelled-event.png', 'Hillcrest: an event the user had said yes to, after its cancellation: "You had a place", not "You\'re going"', {full: true});
      const about = (await hcTool('groups.get', {group_id: was.group_id})).upcoming_events.map(x => x.id);
      await goOn(hc, `/group/${was.group_id}/events`);
      ok('the Events tab lists the same upcoming events as About, with the cancelled one apart under its own heading', about.length === aheadBefore - 1 && same(await eventIds(hc, '[data-list=upcoming]'), about) &&
        same(await eventIds(hc, '[data-list=cancelled]'), ['e-0302']) && !/Going/.test(await hc.locator('[data-list=cancelled]').innerText()));
      for (const [where, sel] of [['/', '[data-list=home-events]'], ['/find?source=EVENTS', '#records']]) {
        await goOn(hc, where);
        ok(`the cancelled event is not among the upcoming events on ${where}`, (await eventIds(hc, sel)).length > 0 && !(await eventIds(hc, sel)).includes('e-0302'));
      }
      await goOn(hc, '/your-events');
      ok('Your events drops it from Going and gains a Cancelled tab', !(await eventIds(hc, '[data-section=your-events]')).includes('e-0302') && await hc.locator('[data-your-events-tab=cancelled]').getAttribute('data-count') === '1');
      await hc.locator('[data-your-events-tab=cancelled]').click();
      await hc.waitForFunction(() => location.pathname === '/your-events/cancelled'); await idleOn(hc);
      ok('the Cancelled tab shows the event with the answer it had', same(await eventIds(hc, '[data-section=your-events]'), ['e-0302']) && (await hc.locator('[data-section=your-events]').innerText()).includes('You had a place'));
      await shotOn(hc, '48-your-events-cancelled.png', 'Hillcrest: Your events, Cancelled: the cancelled rehearsal, findable, marked cancelled and with the place the user had', {full: true});
      // Past events read as past.
      const went = (await hcTool('events.list', {include_past: true})).events.filter(x => x.state === 'past' && x.my_rsvp?.answer === 'yes').at(-1);
      await goOn(hc, '/event/' + went.id);
      const pastText = await ownText();
      ok('a past event the user went to says they went, not that they are going', !/You.re going/i.test(pastText) && /You went: /.test(await hc.locator('[data-my-rsvp]').innerText()));
    }
    await hc.close();

    // 8. The page points of the review of 134f7fd, on a Hillcrest run of their own.
    rvHost = await start({app: 'stoopside', registry: path.join(app, 'web.hillcrest.registry.json'), stateDir: rvDir, run: RUN + '-review', profile: 'sandbox'});
    rvInfra = new Client('stoopside', 'infra', rvHost.run, rvDir, 'stoopside-review-inspector', {registry: rvHost.registry});
    await rvInfra.initialize();
    const rv = await context.newPage();
    rv.on('pageerror', e => errors.push(e.message));
    rv.setDefaultTimeout(8000);
    await rv.goto(rvHost.accessUrl);
    await idleOn(rv);
    await require('./web-review-checks.cjs')({page: rv, host: rvHost, infra: rvInfra, ok, idle: () => idleOn(rv), go: route => goOn(rv, route),
      shot: (file, step, options) => shotOn(rv, file, step, options)});
    await rv.close();

    ok('no JavaScript errors', errors.length === 0);
    const report = {app: 'stoopside', passed: true, checks};
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    if (EVIDENCE) {
      const manifest = {
        about: 'Curated screenshots written by node apps/stoopside/tests/web-checks.cjs --evidence, all 1280 px wide except the two narrow-viewport ones (38 and 38a). Each step follows the check named in after_check. full_page steps show the whole page with the navigation; pairs_with names the Meetup reference screenshots (evidence/reference/) a step is compared with.',
        app_commit: git('rev-parse', 'HEAD'),
        app_tree_dirty: Boolean(git('status', '--porcelain', '--', 'apps/stoopside/gui', 'apps/stoopside/src', 'apps/stoopside/tools.json', 'apps/stoopside/fixtures')),
        gui_app_js_sha256: sha256(path.join(app, 'gui/src/app.js')),
        host: {file: 'runtime/web/server.cjs', last_commit: git('log', '-1', '--format=%H', '--', 'runtime/web'), sha256: sha256(path.join(root, 'runtime/web/server.cjs')), stylesheet_sha256: sha256(path.join(root, 'runtime/web/style.css'))},
        browser: `Chromium ${browser.version()} (Playwright, headless)`,
        node: process.version,
        viewport: VIEWPORT,
        run: {run_id: RUN, read_only_run_id: RUN + '-ro', hillcrest_run_id: RUN + '-hillcrest', hillcrest_registry: 'apps/stoopside/web.hillcrest.registry.json', profile: 'sandbox', read_only_profile: 'scenario', registry: 'apps/stoopside/web.registry.json',
          clock: JSON.parse(fs.readFileSync(path.join(app, 'web.registry.json'))).initial_time, seed: 'apps/stoopside/fixtures/minimal.json (loaded with env.load_seed)', seed_sha256: sha256(path.join(app, 'fixtures/minimal.json')),
          account: `st-dana (${profile.display_name}, member m-001)`},
        checks: checks.length,
        reference_pairs: shots.flatMap(x => x.pairs_with.map(r => ({reference: r, implementation: 'screens/' + x.file}))),
        screens: shots,
      };
      fs.writeFileSync(path.join(screens, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    }
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser?.close();
    await infra?.close();
    await host?.close();
    await roHost?.close();
    await hcHost?.close();
    await rvInfra?.close();
    await rvHost?.close();
    fs.rmSync(rvDir, {recursive: true, force: true});
    fs.rmSync(stateDir, {recursive: true, force: true});
    fs.rmSync(hcDir, {recursive: true, force: true});
    fs.rmSync(roDir, {recursive: true, force: true});
  }
}
main().catch(e => { console.error(e.stack || e.message); process.exitCode = 1; });
