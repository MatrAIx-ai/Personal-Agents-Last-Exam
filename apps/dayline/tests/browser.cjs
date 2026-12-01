#!/usr/bin/env node
'use strict';
// Browser acceptance for Dayline's business page on the public Web Host, with the evaluation dataset.
// Drives the real controls in Chromium and checks each outcome through a separate Agent MCP client on
// the same run. Writes an ordered, annotated sequence per workflow, screenshots and report.json.
// Needs Playwright (the repository pins playwright 1.56.1 for browser tests; `npm ci` at the
// repository root, then `npx playwright install chromium`). Not part of `npm test`, which needs no install.
// Usage, from the repository root: node apps/dayline/tests/browser.cjs [--out DIR]
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {startDayline} = require('../examples/web.cjs');

const pkg = path.resolve(__dirname, '..'), repo = path.resolve(pkg, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime');
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const outIndex = process.argv.indexOf('--out');
const out = path.resolve(outIndex > 0 ? process.argv[outIndex + 1] : path.join(repo, '.artifacts/dayline-web'));
const data = file => JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation', file), 'utf8'));
const DESKTOP = {width: 1360, height: 900}, PHONE = {width: 390, height: 844}, TIMEZONE = 'Asia/Kolkata';
const git = args => { try { return execFileSync('git', ['-C', pkg, ...args], {encoding: 'utf8'}).trim(); } catch { return null; } };
// Dayline's reads carry no time zone; the evaluation dataset declares its reader's, and the page shows
// every time there, formatted as below. The browser runs in another zone (TIMEZONE) to prove it is unused.
const ACCOUNT_ZONE = data('dataset.json').sources.map(x => x.generation?.parameters?.time_zone).find(Boolean);
const zoned = new Intl.DateTimeFormat('en-US', {timeZone: ACCOUNT_ZONE, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'});
const shownTime = iso => { const p = Object.fromEntries(zoned.formatToParts(new Date(iso)).map(x => [x.type, x.value])); return p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod + ' ' + p.timeZoneName; };
const ZONE_TIME = /^[A-Z][a-z]{2} \d{1,2}, \d{4}, \d{1,2}:\d{2} (AM|PM) (PST|PDT)$/;
// Every ID in the run's data that could not pass for a word: edition, story, outlet, front page, account and
// person IDs with a hyphen or digit. (The others are "local", "state", "national", "world", "sports" and
// "tallywire", which the page shows only as ordinary words or as the outlet name "Tallywire".)
const IDS = (() => {
  const seed = data('seed.json'), binding = data('binding.json');
  return [...new Set([seed.account_id, seed.owner_person_id, ...seed.outlets.map(o => o.outlet_id), ...seed.stories.map(x => x.story_id),
    ...seed.editions.map(e => e.edition_id), ...seed.front_pages.map(f => f.front_page_id),
    ...binding.people.map(x => x.person_id), ...binding.accounts.map(x => x.account_id)])].filter(id => /[-0-9]/.test(id));
})();
const ID_PATTERN = new RegExp('(?<![A-Za-z0-9-])(' + IDS.map(id => id.replace(/[.]/g, '\\.')).sort((x, y) => y.length - x.length).join('|') + ')(?![A-Za-z0-9-])');

(async () => {
  fs.mkdirSync(out, {recursive: true});
  for (const f of fs.readdirSync(out)) if (/^(w|s|m)\d.*\.png$/.test(f)) fs.rmSync(path.join(out, f));
  const browser = await chromium.launch({headless: true});
  const report = {
    schema: 'dayline.browser-acceptance.v1', app_id: 'dayline', package_sha256: digestTree(pkg),
    package_commit: git(['log', '-1', '--format=%H', '--', '.']), package_tree_clean: git(['status', '--porcelain', '--', '.']) === '',
    node: process.version, playwright: require('playwright/package.json').version, browser: 'Chromium ' + browser.version(),
    viewports: {desktop: DESKTOP, phone: PHONE}, browser_timezone: TIMEZONE, account_time_zone: ACCOUNT_ZONE, dataset_clock: data('clock.json').initial_time,
    reader_account: data('seed.json').account_id, started_at: new Date().toISOString(), runs: {}, checks: [], sequences: [], console: [],
    visible_scan: {states: 0, ids_watched: IDS.length, times_seen: 0, hits: []}, passed: false
  };
  const hosts = [], clients = [];
  const check = (name, value) => { assert.ok(value, name); report.checks.push(name); };
  let seq;
  const sequence = (id, title, reference) => { seq = {id, title, reference, steps: []}; report.sequences.push(seq); };
  // Each step's page state is scanned: its visible text, labels, placeholders, tooltips, options and
  // input values must hold no UTC or Z-suffixed or raw ISO time, no clock time without PST or PDT, and no
  // Dayline ID; every shown <time> must be in the account zone's format.
  async function scan(page, where) {
    const seen = await page.evaluate(() => {
      const shown = n => n.getClientRects().length > 0;
      const texts = [document.body.innerText];
      for (const n of document.querySelectorAll('[placeholder],[aria-label],[title],[alt]'))
        for (const a of ['placeholder', 'aria-label', 'title', 'alt']) if (n.hasAttribute(a)) texts.push(n.getAttribute(a));
      for (const n of document.querySelectorAll('input,textarea')) texts.push(n.value);
      for (const n of document.querySelectorAll('option')) texts.push(n.textContent);
      return {texts, times: [...document.querySelectorAll('time')].filter(shown).map(t => t.textContent.trim())};
    });
    const hit = (kind, value) => report.visible_scan.hits.push({where, kind, value});
    for (const t of seen.texts) {
      for (const m of t.matchAll(/\bUTC\b|\bGMT\b|\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?Z\b|\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/g)) hit('utc-or-raw-time', m[0]);
      for (const m of t.matchAll(/\b\d{1,2}:\d{2}\s?(?:AM|PM)\b(?! (?:PST|PDT)\b)/g)) hit('time-without-zone', m[0]);
      const id = ID_PATTERN.exec(t);
      if (id) hit('id', id[1] + ' in "' + t.slice(Math.max(0, id.index - 30), id.index + id[1].length + 30).replace(/\s+/g, ' ') + '"');
    }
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
  async function host(run, opts = {}) {
    const h = await startDayline({run, ...opts});
    hosts.push(h);
    const agent = new Client('dayline', 'agent', run, h.stateDir, 'dayline-browser-independent-reader', {registry: h.registry});
    await agent.initialize(); clients.push(agent);
    report.runs[run] = {profile: opts.profile || 'sandbox', state_dir: path.basename(h.stateDir)};
    return {...h, agent};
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
  const selected = (page, id) => page.waitForSelector('.detail[data-selected-id="' + id + '"]').then(() => settled(page));
  const statusIs = (page, text) => page.waitForFunction(t => document.querySelector('#status')?.textContent.includes(t), text).then(() => settled(page));
  const write = async (page, selector, done) => { await act(page, () => page.click(selector)); await statusIs(page, done); };
  async function route(page, hash, id) {
    await act(page, () => page.evaluate(h => { if (location.hash === h) document.querySelector('[data-action=refresh]').click(); else location.hash = h; }, hash));
    if (id) await selected(page, id);
  }
  const click = (page, selector) => act(page, () => page.click(selector));
  // A section tab in the header (the front pages, then Reading list, History and Outlets).
  async function tab(page, name, id) {
    await click(page, '.dl-tabs a:has-text("' + name + '")');
    if (id) await selected(page, id);
  }
  // The story cards on a front page as shown, and as grouped from dayline.front_page.get: one card per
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
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  const text = (page, sel) => page.locator(sel).first().innerText().then(t => t.trim().replace(/\s*\n+\s*/g, ' — '));
  const savedIds = async agent => (await agent.call('dayline.saved.list')).entries.map(x => x.edition.edition_id);

  try {
    const a = await host('browser-dayline-a');
    const page = await open(a);
    const firstFront = (await a.agent.call('dayline.front_pages.list')).front_pages[0];
    check('The access link opens a session and lands on the first front page', /#\/front$/.test(page.url()) && (await text(page, '.section-title')) === firstFront.title && (await text(page, '.dl-tabs [aria-current=page]')) === firstFront.title);

    // W1. One story reached from two sections (approved proposal check: "open one story from two sections").
    sequence('w1', 'Story discovery from two sections', {product: 'Google News', page: 'Section page, then Full Coverage', url: 'https://news.google.com/'});
    await step(page, 'Click the Valley tab.', 'One story card per story in editorial order, lead story first; each card groups the outlets\' editions of its story; the lead opens in the reader.', async () => {
      await tab(page, 'Valley', 'library-1');
      const front = await a.agent.call('dayline.front_page.get', {front_page_id: 'local'});
      const cards = await cardsShown(page), expected = cardsExpected(front);
      check('W1 the Valley front page shows its five entries as story cards, in editorial order', front.entries.length === 5 && same(cards, expected));
      const gulls = cards.find(c => c.story === 'gulls-owls');
      check('W1 the gulls-owls story card on the Valley page groups the editions front_page.get returns for that story', gulls && same(gulls.editions, front.entries.filter(e => e.story_id === 'gulls-owls').map(e => e.edition_id)));
      const rail = cards.find(c => c.story === 'rail-funding');
      const railEntries = front.entries.filter(e => e.story_id === 'rail-funding').map(e => e.edition_id);
      check('W1 the two Valley Line editions on the Valley page share one card, the earlier entry leading', railEntries.length === 2 && rail && same(rail.editions, railEntries));
      return cards.length + ' story cards for ' + front.entries.length + ' entries: ' + cards.map(c => c.story + ' (' + c.editions.join(', ') + ')').join('; ') + '; lead "' + (await text(page, '.detail h2')) + '" open in the reader';
    });
    await step(page, 'Click "Eastbank\'s Ortega comes through in extra innings".', 'The Valley Daily edition opens with its byline and publication time in the account\'s time zone.', async () => {
      await click(page, '#records [data-record-id="gulls-valley-1"]'); await selected(page, 'gulls-valley-1');
      const published = await page.locator('.detail time').first().innerText();
      const e = (await a.agent.call('dayline.edition.get', {edition_id: 'gulls-valley-1'})).edition;
      check('W1 the publication time is shown in the account zone, not the browser\'s', published === shownTime(e.published_at) && /PDT$/.test(published));
      return '"' + (await text(page, '.detail h2')) + '", published ' + published;
    });
    await step(page, 'Click "Full coverage of this story".', 'The story group lists every edition, oldest first, with the same edition selected.', async () => {
      await click(page, '[data-action=coverage]'); await selected(page, 'gulls-valley-1');
      const story = await a.agent.call('dayline.story.get', {story_id: 'gulls-owls'});
      const shown = await page.locator('#records .record').evaluateAll(rows => rows.map(r => r.dataset.recordId));
      check('W1 the story page shows exactly the editions story.get returns, in its order', JSON.stringify(shown) === JSON.stringify(story.editions.map(e => e.edition_id)));
      return story.story.title + ': ' + shown.length + ' editions, oldest first';
    });
    await step(page, 'Click the Sports tab; its lead, "Ortega\'s double in the 11th sends Gulls past Owls 5-4", opens in the reader.', 'A different outlet\'s edition of the same story opens; the story\'s card groups its three editions on this page.', async () => {
      await tab(page, 'Sports', 'gulls-recap-1');
      const front = await a.agent.call('dayline.front_page.get', {front_page_id: 'sports'});
      const cards = await cardsShown(page), gulls = cards.find(c => c.story === 'gulls-owls');
      check('W1 the Sports page shows its entries as story cards, the three gulls-owls editions in one card', same(cards, cardsExpected(front)) && gulls?.editions.length === 3);
      return 'Sports lead "' + (await text(page, '.detail h2')) + '" (' + (await text(page, '.detail .kicker')) + '); its card also lists ' + gulls.editions.slice(1).join(', ');
    });
    await step(page, 'Click "Full coverage of this story" again.', 'The same story group as from the Valley page.', async () => {
      await click(page, '[data-action=coverage]'); await selected(page, 'gulls-recap-1');
      check('W1 both sections lead to the same story group', (await text(page, '.section-title')) === (await a.agent.call('dayline.story.get', {story_id: 'gulls-owls'})).story.title);
      return 'Story "' + (await text(page, '.section-title')) + '" again, now with the Sports lead selected';
    });

    // W2. Trace a credited edition (approved proposal check).
    sequence('w2', 'Trace a credited edition', {product: 'Google News', page: 'No matching page; Dayline-only sequence', url: null});
    await step(page, 'Click the World tab, then "Valdora controllers\' strike to hit two airports Friday".', 'The Tallywire edition shows a "Credited reporting" section naming its source.', async () => {
      await tab(page, 'World', 'election-standard-1');
      await click(page, '#records [data-record-id="strike-wire-1"]'); await selected(page, 'strike-wire-1');
      await page.locator('[data-credit]').scrollIntoViewIfNeeded();
      const credit = await text(page, '[data-credit]');
      check('W2 the credit matches the edition\'s publisher-disclosed credit', credit === (await a.agent.call('dayline.edition.get', {edition_id: 'strike-wire-1'})).edition.credits[0].credit);
      return 'Credit: "' + credit + '"';
    });
    await step(page, 'Click the credit.', 'The credited El Faro edition opens inside its own story group, in Spanish; its −03:00 publication time is shown in the account\'s time zone.', async () => {
      await click(page, '[data-credit="strike-faro-1"]'); await selected(page, 'strike-faro-1');
      const e = (await a.agent.call('dayline.edition.get', {edition_id: 'strike-faro-1'})).edition;
      const published = await page.locator('.detail time').first().innerText();
      check('W2 the credited edition opens with the headline Dayline returns', (await text(page, '.detail h2')) === e.headline);
      check('W2 a −03:00 edition is shown in the account zone, not its own offset', e.published_at.endsWith('-03:00') && published === shownTime(e.published_at) && published.endsWith(' PDT'));
      return '"' + e.headline + '" (' + e.outlet_name + '), published ' + e.published_at + ', shown ' + published;
    });

    // W3. Save and remove a recap; mark it read (approved proposal check: "save and remove a recap").
    sequence('w3', 'Save, keep and remove a recap', {product: 'Google News', page: 'Save a story, then Saved stories', url: 'https://news.google.com/'});
    let before;
    await step(page, 'Click the Sports tab; its lead is the recap.', 'The recap is not saved or read; "Mark as read" and "Save to reading list" are offered.', async () => {
      await tab(page, 'Sports', 'gulls-recap-1');
      before = await a.agent.call('dayline.saved.list');
      check('W3 the recap starts unsaved', !before.entries.some(x => x.edition.edition_id === 'gulls-recap-1'));
      return (await text(page, '[data-state=reader]')) + '; buttons: ' + (await page.locator('.detail-actions button').allInnerTexts()).join(', ');
    });
    await step(page, 'Click "Save to reading list".', 'A confirmation in the status line; the button becomes "Remove from reading list"; Dayline commits one save at the clock.', async () => {
      await write(page, '[data-action=save]', 'Saved to your reading list.');
      const after = await a.agent.call('dayline.saved.list'), entry = after.entries.find(x => x.edition.edition_id === 'gulls-recap-1');
      check('W3 the save is committed once, dated at the clock, and the version advances', entry && entry.saved_at === report.dataset_clock && after.entries.length === before.entries.length + 1 && after.version.revision === before.version.revision + 1);
      return 'Status "' + (await text(page, '#status')) + '"; MCP saved.list: ' + after.entries.length + ' entries, recap saved_at ' + entry.saved_at + ', version ' + JSON.stringify(after.version);
    });
    await step(page, 'Reload the browser tab, then click the Reading list tab.', 'The recap is the first saved card after the reload, with its saved time and a Remove control.', async () => {
      await page.reload(); await after(page, 0);
      await tab(page, 'Reading list', 'gulls-recap-1');
      const first = await page.locator('#records .record').first().getAttribute('data-record-id');
      check('W3 the save persists across a reload', first === 'gulls-recap-1');
      return 'Reading list: ' + (await text(page, '.collection-count')) + ', first card "' + (await text(page, '#records .saved-card .record-title')) + '", ' + (await text(page, '#records .saved-card .card-foot small'));
    });
    await step(page, 'Click "Mark as read".', 'The edition shows as read and is first in History.', async () => {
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
      return 'Status "' + (await text(page, '#status')) + '"; MCP still lists the recap';
    });
    await step(page, 'Click "Remove" on the recap\'s reading-list card, then "Remove" in the dialog.', 'The recap leaves the reading list; its history entry stays.', async () => {
      await page.click('.saved-card:has([data-record-id="gulls-recap-1"]) [data-action=remove-saved]'); await page.waitForSelector('dialog[open]');
      await write(page, 'dialog button[value=remove]', 'Removed from your reading list.');
      const ids = await savedIds(a.agent), h = await a.agent.call('dayline.history.list', {limit: 1});
      check('W3 remove deletes the save and keeps the history entry', !ids.includes('gulls-recap-1') && h.entries[0].edition.edition_id === 'gulls-recap-1');
      check('W3 the recap\'s card leaves the reading list page', (await page.locator('#records [data-record-id="gulls-recap-1"]').count()) === 0);
      return 'Status "' + (await text(page, '#status')) + '"; MCP saved.list ' + ids.length + ' entries; history still starts with the recap';
    });

    // W4. Private state across two account instances (approved proposal check).
    sequence('w4', 'Private reading lists in two account instances', {product: 'Google News', page: 'No matching page; Dayline-only sequence', url: null});
    const b = await host('browser-dayline-b');
    const pageB = await open(b);
    await step(page, 'Reader A: click the Calder tab and save "Calder budget heads to governor after late Senate vote", then click the Reading list tab.', 'Saved in A.', async () => {
      await tab(page, 'Calder', 'budget-courier-1');
      await click(page, '#records [data-record-id="budget-wire-1"]'); await selected(page, 'budget-wire-1');
      await write(page, '[data-action=save]', 'Saved to your reading list.');
      await tab(page, 'Reading list', 'budget-wire-1');
      return 'Reader A reading list: ' + (await text(page, '.collection-count')) + ', first "' + (await text(page, '#records .record .record-title')) + '"';
    });
    await step(pageB, 'Reader B (a second run with the same catalog): click the Reading list tab.', 'B\'s list does not contain A\'s save.', async () => {
      await tab(pageB, 'Reading list');
      const shown = await pageB.locator('#records .record').evaluateAll(r => r.map(x => x.dataset.recordId));
      const [ida, idb] = [await savedIds(a.agent), await savedIds(b.agent)];
      check('W4 a save in one account instance is absent from the other', ida.includes('budget-wire-1') && !idb.includes('budget-wire-1') && !shown.includes('budget-wire-1'));
      return 'Reader B reading list: ' + shown.length + ' editions, without "budget-wire-1"; MCP A has it, B does not';
    });

    // S1. Stale page after an independent update through the public interface, then Refresh.
    sequence('s1', 'Stale page after an independent update', null);
    await step(page, 'Click the National tab; "Stamp price to rise to 78 cents in January" is already saved, so open "First-class stamps going up 5 cents".', 'Unsaved and unread.', async () => {
      await tab(page, 'National', 'postal-standard-1');
      await click(page, '#records [data-record-id="postal-wire-1"]'); await selected(page, 'postal-wire-1');
      return await text(page, '[data-state=reader]');
    });
    let independent;
    await step(page, 'A separate Agent MCP session marks "Valley Line repairs get green light" read.', 'The open page is not changed by itself.', async () => {
      const v = (await a.agent.call('dayline.saved.list')).version;
      independent = await a.agent.call('dayline.history.mark_read', {edition_id: 'rail-local-1', expected_version: v, request_id: 'independent-1'});
      check('S1 the independent write commits', independent.status === 'committed');
      return 'MCP history.mark_read: ' + independent.status + ', version ' + JSON.stringify(independent.version);
    }, {shot: false});
    await step(page, 'On the open page, click "Save to reading list".', 'Dayline refuses the stale version; the page says so and saves nothing.', async () => {
      await page.click('[data-action=save]'); await page.waitForSelector('#status[data-code=stale_version]'); await settled(page);
      check('S1 a stale save is refused and nothing is saved', !(await savedIds(a.agent)).includes('postal-wire-1'));
      return 'Status "' + (await text(page, '#status')) + '"; MCP saved.list unchanged';
    });
    await step(page, 'Click "Refresh", then "Save to reading list"; then click the Valley tab.', 'The save succeeds on the current version; the Valley front page now shows the independent read.', async () => {
      await click(page, '[data-action=refresh]');
      await write(page, '[data-action=save]', 'Saved to your reading list.');
      check('S1 after Refresh the save commits', (await savedIds(a.agent)).includes('postal-wire-1'));
      await tab(page, 'Valley', 'library-1');
      const tags = await page.locator('#records [data-record-id="rail-local-1"] .tag').allInnerTexts();
      check('S1 the independent read is visible after Refresh', tags.includes('Read'));
      return 'Saved after Refresh; "Valley Line repairs get green light" now tagged ' + tags.join(', ');
    });

    // S2. Lost response: the retry reuses the request, so the save is applied once.
    sequence('s2', 'Retry after a lost response', null);
    await step(page, 'Open "Valley libraries add Sunday hours starting Nov. 1"; the next response to a save is dropped after Dayline commits it.', 'Unsaved.', async () => {
      await route(page, '#/front/local/library-1', 'library-1');
      return await text(page, '[data-state=reader]');
    }, {shot: false});
    let dropped = false, requestIds = [];
    await page.route('**/api/call', async r => {
      const body = r.request().postDataJSON();
      if (body.name === 'dayline.saved.add') requestIds.push(body.arguments.request_id);
      if (body.name === 'dayline.saved.add' && !dropped) { dropped = true; await r.fetch(); return r.abort('connectionreset'); }
      return r.continue();
    });
    page.expected.push(/ERR_CONNECTION_RESET|Failed to load resource/);
    await step(page, 'Click "Save to reading list" (the response is lost).', 'The page reports the dropped connection and that a retry cannot apply the save twice.', async () => {
      await page.click('[data-action=save]'); await page.waitForSelector('#status[data-code=connection_lost]'); await settled(page);
      check('S2 the save committed although the page lost the response', (await savedIds(a.agent)).includes('library-1'));
      return 'Status "' + (await text(page, '#status')) + '"; MCP shows the save committed';
    });
    await step(page, 'Click "Save to reading list" again.', 'The same request ID is resent; Dayline returns the original result; one save exists.', async () => {
      const count = (await savedIds(a.agent)).length;
      await write(page, '[data-action=save]', 'Saved to your reading list.');
      check('S2 the retry resends the same request ID', requestIds.length === 2 && requestIds[0] === requestIds[1]);
      check('S2 the retry does not save twice', (await savedIds(a.agent)).length === count);
      return 'Request IDs ' + requestIds.join(' = ') + '; MCP saved.list still ' + count + ' entries';
    });
    await page.unroute('**/api/call');

    // S3. Unknown edition and empty states.
    sequence('s3', 'Unknown edition, no results and empty lists', null);
    await step(page, 'Open a link to an edition that does not exist (#/edition/no-such-edition).', 'A not-found message, no reader.', async () => {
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
    const snap = await (async () => { const i = new Client('dayline', 'infra', c.run, c.stateDir, 'dayline-browser-setup', {registry: c.registry}); await i.initialize(); clients.push(i); return {i, s: await i.call('env.snapshot')}; })();
    const fresh = {...snap.s.snapshot.data, reading_history: [], reading_list: []};
    const reload = await snap.i.call('env.load_seed', {expected_version: snap.s.version, request_id: 'new-reader', data: fresh, binding: data('binding.json'), policies: data('policies.json'), bundle: snap.s.snapshot.resources.bundle, virtual_now: report.dataset_clock});
    check('S3 setup: a third run holds a reader with no history and no saves', reload.status === 'ready');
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

    // S4. Read-only (scenario) run.
    sequence('s4', 'Read-only account (scenario profile)', null);
    const d = await host('browser-dayline-read-only', {profile: 'scenario'});
    const pageD = await open(d);
    const writeControls = '.detail-actions button, [data-action=read], [data-action=save], [data-action=unsave], [data-action=remove-saved]';
    await step(pageD, 'Open the first front page in a run whose policy allows reads only.', 'The reader shows the edition with a read-only note and no write buttons.', async () => {
      const buttons = await pageD.locator(writeControls).count();
      const tools = await pageD.evaluate(() => fetch('/api/tools').then(r => r.json()).then(x => x.tools.map(t => t.name)));
      check('S4 the read-only run exposes no write tools and shows no write buttons', buttons === 0 && !tools.some(t => /mark_read|saved\.(add|remove)/.test(t)));
      return (await text(pageD, '.detail-actions')) + ' (' + tools.length + ' read tools discovered)';
    });
    await step(pageD, 'Click the Reading list tab in the same run.', 'The saved editions are listed without Remove controls.', async () => {
      await tab(pageD, 'Reading list');
      const cards = await pageD.locator('#records .saved-card').count(), controls = await pageD.locator(writeControls).count();
      check('S4 the read-only reading list shows its saved editions without write controls', cards === (await d.agent.call('dayline.saved.list')).entries.length && cards > 0 && controls === 0);
      return cards + ' saved cards, ' + controls + ' write controls; ' + (await text(pageD, '.detail-actions'));
    });
    pageD.expected.push(/status of 403 \(Forbidden\)/);
    await step(pageD, 'Send a save directly to the Host from the page.', 'The Host refuses it; nothing is saved.', async () => {
      const r = await pageD.evaluate(async () => { const {csrf} = await (await fetch('/session')).json(); const x = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'dayline.saved.add', arguments: {edition_id: 'library-1', expected_version: {epoch: 2, revision: 0}, request_id: 'forbidden'}})}); return {status: x.status, body: await x.json()}; });
      check('S4 the Host refuses a write tool outside the policy', r.status === 403 && !(await savedIds(d.agent)).includes('library-1'));
      return 'HTTP ' + r.status + ' "' + r.body.error + '"; MCP saved.list unchanged';
    }, {shot: false});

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
    await step(page, 'Click the Outlets tab.', 'Each outlet is shown by name with its own drawn mark; no IDs.', async () => {
      await tab(page, 'Outlets');
      const marks = await page.locator('.outlet-card .outlet-badge').evaluateAll(xs => xs.map(x => x.className));
      check('S5 every outlet card has a drawn mark', marks.length === (await a.agent.call('dayline.outlets.list')).outlets.length && new Set(marks).size === marks.length);
      return marks.length + ' outlets: ' + (await page.locator('.outlet-card h3').allInnerTexts()).join(', ');
    });

    // M. Small screen.
    sequence('m1', 'Small-screen pass', null);
    const phone = await open(a, PHONE);
    for (const [hash, id, what] of [['#/front/sports', 'gulls-recap-1', 'Sports front page'], ['#/saved', null, 'Reading list'], ['#/edition/strike-faro-1', 'strike-faro-1', 'Credited El Faro edition']]) {
      await step(phone, 'At 390×844, open the ' + what + '.', 'Readable without horizontal scrolling.', async () => {
        await route(phone, hash, id);
        const width = await phone.evaluate(() => document.documentElement.scrollWidth);
        check('M ' + what + ' fits a 390 px screen', width <= PHONE.width);
        const layout = await phone.evaluate(() => {
          const top = sel => document.querySelector(sel).getBoundingClientRect().top;
          const body = document.querySelector('.story-body');
          return {readerFirst: top('.detail') < top('#records'), cardColumns: body ? getComputedStyle(body).gridTemplateColumns.split(' ').length : 0};
        });
        if (hash === '#/front/sports') check('M the Sports front page is one column of story cards, ahead of the reader', layout.cardColumns === 1 && !layout.readerFirst);
        if (id === 'strike-faro-1') check('M an opened edition comes first on a phone, above its story', layout.readerFirst);
        return 'Page width ' + width + ' px; ' + (layout.readerFirst ? 'reader first' : 'list first');
      });
    }

    const scanned = report.visible_scan, hits = kind => scanned.hits.filter(x => kind.includes(x.kind));
    check('Every page state (' + scanned.states + ' scanned, ' + scanned.times_seen + ' times) shows times only in the account zone: no UTC, no Z-suffixed or raw ISO time, PST or PDT on every time', scanned.states >= 30 && scanned.times_seen > 0 && hits(['utc-or-raw-time', 'time-without-zone', 'time-format']).length === 0);
    check('No page state shows a Dayline ID (' + scanned.ids_watched + ' IDs watched) in text, labels, placeholders, tooltips, options or inputs', hits(['id']).length === 0);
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
