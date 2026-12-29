#!/usr/bin/env node
'use strict';
// Ordered screenshots of every core workflow of the web page, taken while the real controls are used
// in Chromium against the repository's shared Web Host on a fresh run of the reference library.
// After each step the result is confirmed through a separate Agent MCP connection to the same run
// (record and version), and the sequence ends with a reload. Writes evidence/gui/*.jpg,
// evidence/gui/sequences.json and evidence/gui/SEQUENCES.md (or --out DIR). Needs the repository's
// pinned Playwright, like tests/web-browser.cjs; not part of `npm test`. sequences.json and SEQUENCES.md
// hold no wall-clock time, Node version or file size, so a re-run writes them byte for byte; the
// frames show the same content but their pixels can differ between runs.
//   node scripts/capture-workflows.cjs [--runtime DIR] [--out DIR]
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const locate = require('./locate.cjs'), {settle: pageSettle} = require('./page-settle.cjs');
const runtime = locate.runtimeDir(), {start} = require(path.join(runtime, 'web/server.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
const {chromium} = require(require.resolve('playwright', {paths: [path.dirname(runtime)]}));
const pkg = locate.packageDir, registry = path.join(pkg, 'web.registry.json');
const out = locate.option('out') || path.join(pkg, 'evidence/gui');
const DESKTOP = {width: 1280, height: 720}, PHONE = {width: 390, height: 844};

// Frames are whole pages: the full page from its top, or the whole window while a dialog or the
// full-screen viewer is open (both cover the window). A page taller than MAX_HEIGHT keeps its top
// MAX_HEIGHT pixels, the rule the reference captures follow; frames are JPEG to keep them small.
const MAX_HEIGHT = 2400, QUALITY = 70;

(async () => {
  fs.mkdirSync(out, {recursive: true});
  for (const f of fs.readdirSync(out)) if (/\.(png|jpg)$/.test(f)) fs.rmSync(path.join(out, f));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fernshelf-capture-'));
  const browser = await chromium.launch({headless: true});
  const frames = [], hosts = [], clients = [], errors = [];
  // Most items of the reference library are metadata only; the frames say so (see markdown()).
  const seed = JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures/reference.json'), 'utf8'));
  const report = {schema: 'fernshelf.gui-sequences.v1', browser: 'Chromium ' + browser.version(),
    host: 'runtime/web/server.cjs (public runtime ' + JSON.parse(fs.readFileSync(path.join(runtime, 'package.json'), 'utf8')).version + ')',
    run: 'capture', profile: 'sandbox', account: 'fernshelf-maya (Maya Fenwick, synthetic)', clock: JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures/clock.json'), 'utf8')).initial_time,
    viewports: {desktop: DESKTOP, phone: PHONE}, time_zone: 'America/Los_Angeles',
    library: {items: seed.items.length, items_with_image_file: seed.items.filter(i => i.file).length, active_items: seed.items.filter(i => i.state === 'active').length,
      active_items_with_image_file: seed.items.filter(i => i.state === 'active' && i.file).length,
      previews: fs.readdirSync(path.join(pkg, 'gui/public/previews')).filter(f => f.endsWith('.jpg')).length}, frames};
  try {
    const host = await start({app: 'fernshelf', registry, run: 'capture', stateDir, profile: 'sandbox'}); hosts.push(host);
    const open = async (role, run = 'capture') => { const c = new Client('fernshelf', role, run, stateDir, 'fernshelf-capture-check', {registry}); await c.initialize(); clients.push(c); return c; };
    const patient = c => ({call: async (name, args) => { for (let i = 0; ; i++) { try { return await c.call(name, args); } catch (e) { if (!/locked/.test(e.message) || i > 60) throw e; await new Promise(r => setTimeout(r, 150)); } } }});
    const mcp = patient(await open('agent')), infra = patient(await open('infra'));
    const until = async (what, fn) => { const end = Date.now() + 45000; let last; while (Date.now() < end) { last = await fn(); if (last) return last; await new Promise(r => setTimeout(r, 150)); } throw new Error('Timed out: ' + what); };
    const item = async id => (await mcp.call('fernshelf.items.get', {id}));
    const album = async id => (await mcp.call('fernshelf.albums.get', {id}));
    const ver = r => r.version ? r.version.epoch + '.' + r.version.revision : null;

    const context = await browser.newContext({viewport: DESKTOP, timezoneId: 'America/Los_Angeles', locale: 'en-GB'});
    let page = await context.newPage(); page.setDefaultTimeout(45000);
    const watch = (p, label) => { p.on('pageerror', e => errors.push(label + ' pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/status of 400/.test(m.text()) && !(label === 'read-only' && /status of 403/.test(m.text()))) errors.push(label + ' console: ' + m.text()); }); };
    // 400 answers are Core's "App is locked" while a separate connection commits (the page retries them);
    // on the read-only run the one 403 is the forced write this script sends on purpose.
    watch(page, 'desktop');
    const idle = (p = page) => p.locator('#app[aria-busy=false]').waitFor();
    // The full-screen viewer is a dialog of its own; the forms and confirmations are the others.
    const viewerOpen = (p = page) => p.locator('dialog.fs-viewer[open]');
    const closeViewer = async (p = page) => { if (await viewerOpen(p).count()) { await viewerOpen(p).locator('.fs-back').click(); await viewerOpen(p).waitFor({state: 'detached'}); } };
    // At phone width the navigation is a drawer opened from the top bar's menu button. An album page
    // takes the whole window; its back button returns to the views.
    const nav = async (label, p = page) => { await closeViewer(p); if (await p.locator('.fs-album-back').isVisible()) { await p.locator('.fs-album-back').click(); await idle(p); }
      if (await p.locator('.fs-menu-button').isVisible()) await p.locator('.fs-menu-button').click();
      await p.waitForTimeout(250); await p.locator('nav button').filter({hasText: label}).first().click(); await idle(p); };
    const dialog = page.locator('dialog[open]:not(.fs-viewer)');
    const submit = async () => { await dialog.locator('button[type=submit]').click(); };
    // Clicking a tile opens the viewer; its info column is the photo panel.
    const select = async (id, p = page) => { await closeViewer(p); await p.locator('#records [data-record-id="' + id + '"]').first().click(); await viewerOpen(p).waitFor(); await p.locator('.detail[data-selected-id="' + id + '"]').waitFor(); await idle(p); };
    // The album's Share dialog holds its members and links; its buttons open their form over the album page.
    const share = async () => { await page.locator('.fs-album-tools').getByRole('button', {name: 'Share', exact: true}).click(); await page.locator('dialog.fs-share[open]').waitFor(); };
    const closeShare = async () => { await page.locator('dialog.fs-share[open]').getByRole('button', {name: 'Close'}).click(); await page.locator('dialog.fs-share').waitFor({state: 'detached'}); };
    const albumMenu = async name => { await page.locator('.fs-album-head .fs-more summary').click(); await page.locator('.fs-album-head .fs-menu').getByRole('button', {name, exact: true}).click(); };
    // The photo's actions are icon buttons over the photo in the viewer (named by aria-label), as on Immich; the rest are in its ⋮ menu.
    const actionBar = () => page.locator('dialog.fs-viewer[open] .fs-vactions');
    const barButton = name => actionBar().getByRole('button', {name, exact: true});
    const moreButton = async name => { await actionBar().locator('.fs-vmore summary').click(); await actionBar().locator('.fs-menu').getByRole('button', {name, exact: true}).click(); };
    const detailButton = name => page.locator('.detail').getByRole('button', {name, exact: true});
    const PORTRAIT = 'it-2612-0527';
    const RAW = /\b(?:it|al|ln|rr|ct|vw|ntf|pl|st|img)-[a-z]*\d[\w-]*|\bundefined\b|\bnull\b|\{"|\b[a-z]+_[a-z_]+\b/;
    // Pictures load as tiles come near the window and album covers after their read: before a frame,
    // scroll through the page (and the open dialog), and wait until every picture is decoded
    // (scripts/page-settle.cjs). A frame with a picture box that holds no picture is not taken.
    const settle = async p => { await p.waitForTimeout(350);
      for (let i = 0; i < 60 && /Loading image…|Checking who can see it…/.test(await p.evaluate(() => document.body.innerText)); i++) await p.waitForTimeout(200);
      return pageSettle(p); };
    // One frame: the whole page (or the whole window while a dialog or the viewer is open), what was
    // done, what was expected and seen, and the MCP read that confirms it.
    const frame = async (workflow, slug, meta, p = page) => {
      const focus = meta.focus;
      for (const k of ['region', 'focus', 'keepScroll', 'union']) delete meta[k];
      if (focus) await p.locator(focus).first().scrollIntoViewIfNeeded();
      const pics = await settle(p);
      assert.ok(pics.decoded === pics.tiles && pics.failed === 0, slug + ': a picture box without a decoded picture: ' + JSON.stringify(pics));
      const text = await p.evaluate(() => document.body.innerText), raw = RAW.exec(text);
      assert.ok(!raw, slug + ': visible text has a raw ID, null or Agent wording: ' + (raw && text.slice(Math.max(0, raw.index - 60), raw.index + 60)));
      const n = frames.filter(f => f.workflow === workflow).length + 1, file = workflow.toLowerCase() + '-' + String(n).padStart(2, '0') + '-' + slug + '.jpg';
      const covered = await p.locator('dialog[open]').count(), vp = p.viewportSize();
      let shot, region;
      if (covered) { shot = await p.screenshot({type: 'jpeg', quality: QUALITY}); region = 'whole window (' + (await viewerOpen(p).count() && !(await p.locator('dialog[open]:not(.fs-viewer)').count()) ? 'viewer' : 'dialog') + ' open)'; }
      else {
        const height = await p.evaluate(() => document.documentElement.scrollHeight);
        shot = await p.screenshot({type: 'jpeg', quality: QUALITY, fullPage: true, clip: {x: 0, y: 0, width: vp.width, height: Math.min(height, MAX_HEIGHT)}});
        region = height > MAX_HEIGHT ? 'full page, top ' + MAX_HEIGHT + ' px' : 'full page';
      }
      fs.writeFileSync(path.join(out, file), shot);
      frames.push({workflow, n, file, viewport: p === page ? 'desktop' : 'phone', region, pictures: pics.decoded + ' of ' + pics.tiles + ' picture boxes decoded', ...meta});
      console.log('frame ' + file + ' (' + shot.length + ' bytes)');
    };

    await page.goto(host.accessUrl); await idle(); await page.locator('#records .fs-tile').first().waitFor();
    await until('thumbnails', () => page.locator('#records .fs-tile img').count());

    // W1: library, search, a photo with who can see it, storage (read-only).
    let r = await mcp.call('fernshelf.items.search', {archived: false});
    // The newest row that has an image file, opened later at phone width.
    const featured = r.rows.find(x => x.has_file);
    await idle();
    await frame('W1', 'photos-grid', {stage: 'start', action: 'Open the access link printed by the Host.', expected: 'One top bar across the window (name, search, account) with the sidebar below it; the Photos grid by day in one column, newest first, each day headed by its date and place, tiles in their own aspect ratio; no photo panel beside the grid.',
      observed: (await page.locator('#records .fs-tile').count()) + ' tiles shown; first tile ' + JSON.stringify(await page.locator('#records .fs-tile').first().getAttribute('aria-label')) + '; photo panel shown: ' + (await page.locator('.workspace > .detail').isVisible()) + '; page title ' + JSON.stringify(await page.title()) + '.',
      mcp: {call: 'fernshelf.items.search {"archived":false}', result: r.total + ' rows (stacks collapsed; archived items are under Archive); the first is ' + JSON.stringify(r.rows[0].caption || 'a photo without a caption'), version: ver(r)},
      test: 'web-browser.cjs "Photos is one column: the grid starts with the newest item, fills the main area and no photo panel is shown beside it"'});
    await page.locator('.toolbar input[type=search]').fill('pitch');
    await page.waitForTimeout(700); await idle(); await until('filtered', async () => (await page.locator('#records .fs-tile').count()) < 20);
    const filtered = await page.locator('#records .fs-tile').count();
    r = await mcp.call('fernshelf.items.search', {text: 'pitch'});
    await frame('W1', 'search-pitch', {region: 'list', stage: 'action', action: 'Type "pitch" in Search captions.', expected: 'Only photos whose caption contains "pitch" (items.search text).',
      observed: filtered + ' tile(s): ' + r.rows.map(x => JSON.stringify(x.caption) + (x.stack_size > 1 ? ' (a stack of ' + x.stack_size + ', shown by its cover)' : '')).join(', ') + '.', mcp: {call: 'fernshelf.items.search {"text":"rink"}', result: r.total + ' rows', version: ver(r)}, test: 'web-smoke.cjs reads for Photos'});
    // The photo opened is a portrait in a shared album, as the reference pair's photo (a portrait with Info open).
    await page.locator('.toolbar input[type=search]').fill(''); await page.waitForTimeout(700); await idle();
    await select(PORTRAIT);
    await page.locator('.detail .fs-exposure .fs-surface').first().waitFor();
    r = await mcp.call('fernshelf.exposure.get', {id: PORTRAIT});
    await frame('W1', 'photo-who-can-see', {focus: '.detail .fs-exposure', stage: 'outcome', action: 'Clear the search and click the photo "Christmas lights in Mount Pleasant" (25 December, a portrait in the shared album Christmas trip north).', expected: 'The full-screen viewer opens on the photo, fitted to the whole area, with its icon toolbar over it (Add to album, Info, Favourite, Edit details, Move to trash, ⋮) and its info panel: details and "who can see this": Christmas trip north and the people in it.',
      observed: 'Panel lists ' + JSON.stringify((await page.locator('.detail .fs-exposure').innerText()).split('\n').filter(Boolean).slice(0, 3).join(' / ')) + '.',
      mcp: {call: 'fernshelf.exposure.get {"id":"' + PORTRAIT + '"}', result: 'visible_to ' + r.visible_to.length + ' people, albums ' + r.albums.map(a => a.title).join(', ') + ', ' + r.views.length + ' recorded view(s)', version: ver(r)},
      test: 'web-browser.cjs "Before answering, the photo panel shows where the item is visible (exposure.get)"'});
    await closeViewer(); await page.locator('.toolbar input[type=search]').fill(''); await page.waitForTimeout(700); await idle();
    await nav('Storage');
    r = await mcp.call('fernshelf.storage.summary', {});
    const usedBefore = r.storage.used_bytes;
    await frame('W1', 'storage', {region: 'list', stage: 'outcome', action: 'Open Storage.', expected: 'Plan, used and free space, trash, duplicates, largest items.',
      observed: JSON.stringify((await page.locator('#app').innerText()).match(/[\d.]+ GB of [\d.]+ GB[^\n]*/)?.[0] || 'meter shown') + '.',
      mcp: {call: 'fernshelf.storage.summary {}', result: 'used_bytes ' + r.storage.used_bytes + ', trash_bytes ' + r.storage.trash_bytes, version: ver(r)}, test: 'web-smoke.cjs reads for Storage'});

    await nav('Photos');
    await page.getByRole('button', {name: 'Search filters'}).click();
    await dialog.locator('select[data-filter=place]').selectOption('Kenmore, Washington');
    await frame('W1', 'search-filters', {stage: 'action', action: 'Click Filters beside the search box and choose Kenmore, Washington as the place.', expected: 'A panel with the filters items.search accepts: person, place, dates, type, album, favourites, archived.', observed: (await dialog.locator('[data-filter]').count()) + ' filter controls.',
      mcp: null, test: 'web-browser.cjs "Filters: Place shows exactly the items items.search returns for that place, with a removable chip"'});
    await submit(); await dialog.waitFor({state: 'hidden'}); await idle();
    r = await mcp.call('fernshelf.items.search', {place: 'Kenmore, Washington', archived: false});
    await frame('W1', 'search-filtered', {stage: 'outcome', action: 'Click Search.', expected: 'Only photos taken in Kenmore, Washington, under a removable "Place: Kenmore, Washington" chip.', observed: (await page.locator('#records .fs-tile').count()) + ' tiles; chip ' + JSON.stringify(await page.locator('.fs-filter-chip').first().innerText()) + '.',
      mcp: {call: 'fernshelf.items.search {"place":"Kenmore, Washington","archived":false}', result: r.total + ' rows', version: ver(r)}, test: 'web-browser.cjs "Filters: Place shows exactly the items items.search returns for that place, with a removable chip"'});
    await page.locator('.fs-chips').getByRole('button', {name: 'Clear all'}).click(); await idle();

    // W2: edit an item (save, cancel, invalid), new album, add items, rename, a rename refused after a rename elsewhere, remove from album.
    await nav('Photos'); await select('it-2611-0943');
    await barButton('Edit details').click();
    await dialog.locator('[data-field="patch.caption"]').fill('Mum and me outside the stadium');
    await frame('W2', 'edit-details-form', {region: 'dialog', stage: 'action', action: 'On "Mum and me", click Edit details and change the caption.', expected: 'The form shows only caption, favourite, archived and corrected capture time.',
      observed: 'Form open with the new caption typed.', mcp: {call: 'fernshelf.items.get {"id":"it-2611-0943"}', result: 'caption ' + JSON.stringify((await item('it-2611-0943')).item.caption) + ' (unchanged until saved)', version: ver(await item('it-2611-0943'))},
      test: 'web-browser.cjs "Edit details: the dialog shows exactly patch.caption, patch.favorite, patch.archived, patch.taken_at"'});
    await submit(); await dialog.waitFor({state: 'hidden'}); await idle();
    r = await until('caption saved', async () => { const x = await item('it-2611-0943'); return x.item.caption === 'Mum and me outside the stadium' && x; });
    await frame('W2', 'edit-details-saved', {region: 'panel', stage: 'outcome', action: 'Click Save.', expected: 'The dialog closes and the panel shows the new caption.',
      observed: 'Panel title ' + JSON.stringify(await page.locator('.detail h2').innerText()) + '.', mcp: {call: 'fernshelf.items.get {"id":"it-2611-0943"}', result: 'caption ' + JSON.stringify(r.item.caption), version: ver(r)},
      test: 'web-browser.cjs "Hostile caption is stored as text and shown as text, never executed" (same form)'});
    const vSaved = ver(r);
    await barButton('Edit details').click();
    await dialog.locator('[data-field="patch.caption"]').fill('A caption that is not kept');
    await dialog.getByRole('button', {name: 'Cancel'}).click(); await dialog.waitFor({state: 'hidden'}); await idle();
    r = await item('it-2611-0943');
    assert.equal(r.item.caption, 'Mum and me outside the stadium'); assert.equal(ver(r), vSaved);
    await frame('W2', 'edit-details-cancelled', {region: 'panel', stage: 'outcome', action: 'Open Edit details again, type another caption, click Cancel.', expected: 'Nothing is written; the caption and version stay.',
      observed: 'Panel still shows ' + JSON.stringify(await page.locator('.detail h2').innerText()) + '.', mcp: {call: 'fernshelf.items.get {"id":"it-2611-0943"}', result: 'caption unchanged', version: ver(r) + ' (same as before)'}, test: 'capture only'});
    await barButton('Edit details').click();
    await dialog.locator('[data-field="patch.taken_at"]').fill('2026-11-19T12:00');
    await submit();
    await dialog.locator('[role=alert][data-code=invalid_arguments], .form-error[data-code=invalid_arguments]').first().waitFor();
    r = await item('it-2611-0943');
    await frame('W2', 'edit-details-invalid', {region: 'dialog', stage: 'outcome', action: 'Set the corrected capture time to 19 Nov 2026 12:00, after the photo was backed up (14 Nov), and save.', expected: 'Refused (the App answers invalid_arguments); the form stays open and names the rule: the capture time must not be later than when the photo was added, with that time.',
      observed: JSON.stringify(await dialog.locator('[data-code=invalid_arguments]').first().innerText()) + '.', mcp: {call: 'fernshelf.items.get {"id":"it-2611-0943"}', result: 'taken_at ' + r.item.taken_at + ' (unchanged)', version: ver(r) + ' (unchanged)'},
      test: 'w2-organising.test.cjs (corrected taken_at later than added_at is invalid_arguments); web-browser.cjs "Asia/Tokyo browser: a capture time later than when the photo was added is refused with that rule and the added time, and nothing changes"'});
    await dialog.getByRole('button', {name: 'Cancel'}).click(); await dialog.waitFor({state: 'hidden'}); await idle();
    // Add to album from a selection in the grid: the chooser, closed again without choosing.
    await nav('Photos');
    const pickTile = page.locator('#records .fs-tile').nth(2), pickId = await pickTile.getAttribute('data-record-id');
    await closeViewer(); await pickTile.hover(); await pickTile.locator('.fs-check').click();
    await page.locator('.fs-bulk').getByRole('button', {name: 'Add to album', exact: true}).click(); await dialog.waitFor();
    r = await item(pickId);
    await frame('W2', 'add-to-album-chooser', {region: 'dialog', stage: 'action', action: 'In Photos, tick the circle of one photo and click Add to album.', expected: '"Add 1 item to an album": a search box, New album…, the three most recent albums, then all albums, each with its cover, item count and Shared or Private.',
      observed: JSON.stringify((await dialog.innerText()).split('\n').filter(Boolean).slice(0, 3).join(' / ')) + '.', mcp: {call: 'fernshelf.items.get', result: 'in ' + r.item.albums.length + ' album(s)', version: ver(r)}, test: 'web-browser.cjs "Add to album drawn before the album changed elsewhere: confirming shows the conflict and nothing is written"'});
    await dialog.getByRole('button', {name: 'Close'}).click(); await dialog.waitFor({state: 'hidden'});
    await page.locator('.fs-bulk .fs-close').click(); await idle();
    await nav('Albums');
    await page.getByRole('button', {name: 'New album', exact: true}).click();
    await dialog.locator('[data-field=title]').fill('Gig Harbor');
    await frame('W2', 'new-album-form', {region: 'dialog', stage: 'action', action: 'In Albums, click New album and type a title.', expected: 'A form with the title only.', observed: 'Form with "Gig Harbor".',
      mcp: {call: 'fernshelf.albums.list {}', result: (r = await mcp.call('fernshelf.albums.list', {})).albums.length + ' albums', version: ver(r)}, test: 'web-browser.cjs "New album: the dialog shows exactly title"'});
    await submit(); await dialog.waitFor({state: 'hidden'}); await idle();
    await page.locator('.fs-album-meta[data-album-title="Gig Harbor"]').waitFor();
    const coast = (await mcp.call('fernshelf.albums.list', {})).albums.find(a => a.title === 'Gig Harbor').id;
    r = await album(coast);
    await frame('W2', 'new-album-created', {region: 'list', stage: 'outcome', action: 'Click Save.', expected: 'The new, empty, private album opens.', observed: 'Album page "Gig Harbor", no items.',
      mcp: {call: 'fernshelf.albums.get {"id":"<new album>"}', result: 'state ' + r.album.state + ', ' + r.album.entries.length + ' items', version: ver(r)}, test: 'web-browser.cjs "After creating, the page opens the new album"'});
    await page.getByRole('button', {name: 'Add items', exact: true}).click();
    // the photos of one day out: filter the picker by the place, then pick every photo it shows
    await dialog.locator('.fs-picker-tools input[type=search]').fill('Gig Harbor');
    const picks = dialog.locator('[data-pick-id]'); await until('filtered picker', async () => (await picks.count()) >= 5 && (await picks.count()) < 12);
    const chosen = [];
    for (let k = 0; k < await picks.count(); k++) { chosen.push(await picks.nth(k).getAttribute('data-pick-id')); await picks.nth(k).click(); }
    await frame('W2', 'add-items-picker', {region: 'dialog', stage: 'action', action: 'Click Add items, type "Gig Harbor" in the filter and pick every photo it shows (one day out).', expected: 'A picker over the whole window: the library\'s photos by day, newest first, with a filter box; picked photos are marked and counted.', observed: chosen.length + ' photos marked, all from Gig Harbor on one day.',
      mcp: {call: 'fernshelf.albums.get {"id":"<new album>"}', result: '0 items (not yet saved)', version: ver(r)}, test: 'web-browser.cjs "Add items: albums.update add_ids committed in order"'});
    await submit(); await dialog.waitFor({state: 'hidden'});
    r = await until('added', async () => { const x = await album(coast); return x.album.entries.length === chosen.length && x; }); await idle();
    assert.deepEqual(r.album.entries.map(e => e.id), chosen);
    await frame('W2', 'add-items-done', {region: 'list', stage: 'outcome', action: 'Click Add.', expected: 'The album shows the picked photos in the order picked.', observed: (await page.locator('#records .fs-tile').count()) + ' photos in the album.',
      mcp: {call: 'fernshelf.albums.get {"id":"<new album>"}', result: r.album.entries.length + ' items, in the picked order', version: ver(r)}, test: 'web-browser.cjs "Add items: albums.update add_ids committed in order"'});
    await albumMenu('Rename');
    await dialog.locator('[data-field=title]').fill('Gig Harbor, April 2025');
    await frame('W2', 'rename-form', {region: 'dialog', stage: 'action', action: 'Click Rename and type a new title.', expected: 'A form with the current title, the only field.', observed: 'Form with "Gig Harbor, April 2025".',
      mcp: {call: 'fernshelf.albums.get', result: 'title ' + JSON.stringify(r.album.title), version: ver(r)}, test: 'web-browser.cjs "The Rename form shows the title as it is now"'});
    await submit(); await dialog.waitFor({state: 'hidden'}); await idle();
    r = await until('renamed', async () => { const x = await album(coast); return x.album.title === 'Gig Harbor, April 2025' && x; });
    await page.locator('.fs-album-meta[data-album-title="Gig Harbor, April 2025"]').waitFor();
    await frame('W2', 'rename-saved', {region: 'list', stage: 'outcome', action: 'Click Save.', expected: 'The album page shows the new title.', observed: 'Title "Gig Harbor, April 2025".',
      mcp: {call: 'fernshelf.albums.get', result: 'title ' + JSON.stringify(r.album.title), version: ver(r)}, test: 'web-smoke.cjs W2 rename'});
    await albumMenu('Rename'); await dialog.locator('[data-field=title]').waitFor();
    const elsewhere = await mcp.call('fernshelf.albums.update', {id: coast, title: 'Gig Harbor (renamed elsewhere)', expected_version: r.version, request_id: 'capture-elsewhere-1'});
    assert.equal(elsewhere.status, 'committed');
    await dialog.locator('[data-field=title]').fill('Gig Harbor trip');
    await submit(); await dialog.locator('[data-code=changed]').first().waitFor();
    r = await album(coast);
    await frame('W2', 'rename-stale', {region: 'dialog', stage: 'outcome', action: 'Open Rename; meanwhile a separate MCP connection renames the album; type "Gig Harbor trip" and save.', expected: 'Not saved: the form says the album was renamed elsewhere and names the new title, and keeps the typed title; the other rename stays.',
      observed: JSON.stringify(await dialog.locator('[data-code=changed]').first().innerText()) + '; field ' + JSON.stringify(await dialog.locator('[data-field=title]').inputValue()) + '.', mcp: {call: 'fernshelf.albums.update (separate connection), then fernshelf.albums.get', result: 'title ' + JSON.stringify(r.album.title), version: ver(r)},
      test: 'web-browser.cjs "A form opened before a change elsewhere to what it edits shows the conflict, and the change elsewhere stays"'});
    await dialog.getByRole('button', {name: 'Cancel'}).click(); await dialog.waitFor({state: 'hidden'});
    await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle();
    await page.locator('.fs-album-meta[data-album-title="Gig Harbor (renamed elsewhere)"]').waitFor();
    await frame('W2', 'refresh-shows-other-change', {region: 'list', stage: 'outcome', action: 'Cancel, then click Refresh.', expected: 'The page shows the title set elsewhere.', observed: 'Title "Gig Harbor (renamed elsewhere)".',
      mcp: {call: 'fernshelf.albums.get', result: 'title ' + JSON.stringify(r.album.title), version: ver(r)}, test: 'web-browser.cjs "Refresh shows the change made elsewhere"'});
    await select(chosen[2]);
    await page.locator('.detail').getByRole('button', {name: /^Remove from “/}).click();
    r = await until('removed', async () => { const x = await album(coast); return x.album.entries.length === chosen.length - 1 && x; }); await idle(); await closeViewer();
    await frame('W2', 'remove-from-album', {region: 'list', stage: 'outcome', action: 'Open the third photo in the album and click Remove from "Gig Harbor (renamed elsewhere)".', expected: 'The album keeps the other photos; the photo stays in the library.',
      observed: (await page.locator('#records .fs-tile').count()) + ' photos in the album.', mcp: {call: 'fernshelf.albums.get; fernshelf.items.get', result: r.album.entries.length + ' items; removed photo state ' + (await item(chosen[2])).item.state, version: ver(r)},
      test: 'web-smoke.cjs W2; w2-organising.test.cjs T07 (remove_ids)'});

    // W3: invite, a join from Infra, create and revoke a link, change a role, save a contribution, a refused delete, a delete that ends access.
    await share(); await dialog.getByRole('button', {name: 'Invite', exact: true}).click();
    await dialog.locator('select[data-field=person_id]').selectOption('person-iris');
    await dialog.locator('select[data-field=role]').selectOption('contributor');
    await frame('W3', 'invite-form', {region: 'dialog', stage: 'action', action: 'On the album, click Share, then Invite; choose Iris and Contributor.', expected: 'A form with person and role only.', observed: 'Iris, Contributor chosen.',
      mcp: {call: 'fernshelf.albums.get', result: r.album.members.length + ' members', version: ver(r)}, test: 'web-browser.cjs "Invite: the dialog shows exactly person_id, role"'});
    await submit(); await dialog.waitFor({state: 'hidden'});
    r = await until('invited', async () => { const x = await album(coast); return x.album.members.some(m => m.person_id === 'person-iris' && m.status === 'invited') && x; }); await idle();
    await share();
    await frame('W3', 'invited', {region: 'list', stage: 'outcome', action: 'Click Send invitation, then Share.', expected: 'Iris is listed as invited; the album is shared.', observed: JSON.stringify((await page.locator('.fs-sharing').innerText()).split('\n').slice(0, 4).join(' / ')) + '.',
      mcp: {call: 'fernshelf.albums.get', result: 'state ' + r.album.state + '; Iris ' + r.album.members.find(m => m.person_id === 'person-iris').status + ' as ' + r.album.members.find(m => m.person_id === 'person-iris').role, version: ver(r)},
      test: 'web-browser.cjs "Invite: Iris invited as contributor"'});
    await closeShare();
    const join = await infra.call('env.apply_event', {expected_version: (await infra.call('env.snapshot')).version, event: {event_id: 'ev-capture-join', at: '2026-12-31T09:20:00-08:00',
      operation: 'fernshelf.member.changed', payload: {album_id: coast, person_id: 'person-iris', change: 'join'}}});
    assert.equal(join.status, 'committed');
    await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle();
    await until('joined shown', async () => /Iris[^;]*, Joined/.test(await page.locator('.fs-face-list').getAttribute('aria-label')));
    r = await album(coast);
    await share();
    await frame('W3', 'joined-after-refresh', {region: 'list', stage: 'outcome', action: 'Infra applies a member.changed join for Iris (env.apply_event on the separate Infra connection); click Refresh, then Share.', expected: 'Iris is listed as joined.',
      observed: 'Iris shown as Joined.', mcp: {call: 'env.apply_event ev-capture-join, then fernshelf.albums.get', result: 'Iris ' + r.album.members.find(m => m.person_id === 'person-iris').status, version: ver(r)},
      test: 'web-browser.cjs "Refresh shows a removal request that arrived as an event" (same mechanism)'});
    await dialog.getByRole('button', {name: 'Create link', exact: true}).click();
    await frame('W3', 'create-link-form', {region: 'dialog', stage: 'action', action: 'In the Share dialog, click Create link.', expected: 'A form with an optional expiry only.', observed: 'Form open, expiry empty.',
      mcp: {call: 'fernshelf.albums.get', result: r.album.links.length + ' links', version: ver(r)}, test: 'web-browser.cjs "Create link: the dialog shows exactly expires_at"'});
    await submit(); await dialog.waitFor({state: 'hidden'});
    r = await until('link', async () => { const x = await album(coast); return x.album.links.some(l => l.state === 'active') && x; }); await idle();
    await share();
    await frame('W3', 'link-active', {region: 'list', stage: 'outcome', action: 'Click Create link with no expiry, then Share.', expected: 'An active link is listed by state and creation date, never by ID.', observed: 'Active link listed.',
      mcp: {call: 'fernshelf.albums.get', result: 'link state active, expires_at none', version: ver(r)}, test: 'web-browser.cjs "Create link: an active link without expiry"'});
    await page.locator('.fs-sharing').getByRole('button', {name: 'Revoke', exact: true}).click();
    await frame('W3', 'revoke-confirm', {region: 'dialog', stage: 'intermediate', action: 'Click Revoke on the link.', expected: 'A confirmation; nothing is revoked yet.', observed: 'Confirmation open.',
      mcp: {call: 'fernshelf.albums.get', result: 'link still active', version: ver(r)}, test: 'web-browser.cjs "Revoke link: link revoked"'});
    await dialog.getByRole('button', {name: 'Revoke link'}).click(); await dialog.waitFor({state: 'hidden'});
    r = await until('revoked', async () => { const x = await album(coast); return x.album.links.every(l => l.state === 'revoked') && x; }); await idle();
    await share();
    await frame('W3', 'link-revoked', {region: 'list', stage: 'outcome', action: 'Click Revoke link, then Share.', expected: 'The link is listed as revoked.', observed: 'Link shown as revoked.',
      mcp: {call: 'fernshelf.albums.get', result: 'link state revoked', version: ver(r)}, test: 'web-browser.cjs "Revoke link: link revoked"'});
    await closeShare();
    await nav('Sharing');
    await frame('W3', 'sharing-overview', {stage: 'outcome', action: 'Open Sharing.', expected: 'Shared albums as cards, then who sees what: members by state and active links.', observed: (await page.locator('[data-shared-album]').count()) + ' shared albums.',
      mcp: {call: 'fernshelf.albums.list', result: (r = await mcp.call('fernshelf.albums.list', {})).albums.filter(a => a.state === 'shared').length + ' shared albums', version: ver(r)}, test: 'web-smoke.cjs reads for Sharing'});
    await nav('Albums'); await page.locator('[data-album-id="al-reunion-2026"]').click(); await idle();
    await share(); await page.locator('.fs-person', {hasText: 'Kofi Darrow'}).getByRole('button', {name: 'Change role'}).click();
    await dialog.locator('select[data-field=role]').selectOption('contributor');
    await frame('W3', 'change-role-form', {region: 'dialog', stage: 'action', action: 'On Reunion 2026, click Share, then Change role for Kofi, and choose Contributor.', expected: 'A form with the role only.', observed: 'Contributor chosen.',
      mcp: {call: 'fernshelf.albums.get {"id":"al-reunion-2026"}', result: 'Kofi viewer', version: ver(await album('al-reunion-2026'))}, test: 'web-browser.cjs "Change role: the dialog shows exactly role"'});
    await submit(); await dialog.waitFor({state: 'hidden'});
    r = await until('role', async () => { const x = await album('al-reunion-2026'); return x.album.members.find(m => m.person_id === 'person-kofi').role === 'contributor' && x; }); await idle();
    await share();
    await frame('W3', 'role-changed', {region: 'list', stage: 'outcome', action: 'Click Save role, then Share.', expected: 'Kofi is listed as a contributor.', observed: JSON.stringify((await page.locator('.fs-person', {hasText: 'Kofi Darrow'}).first().innerText()).split('\n').join(' / ')) + '.',
      mcp: {call: 'fernshelf.albums.get {"id":"al-reunion-2026"}', result: 'Kofi contributor', version: ver(r)}, test: 'web-browser.cjs "Change role: Kofi is a contributor"'});
    await closeShare();
    const saved = (await mcp.call('fernshelf.items.search', {source: 'saved_from_share'})), savedBefore = saved.total, savedIds = new Set(saved.rows.map(x => x.id));
    // A photo a member added that has a caption. Members' photos carry no image file in this library, so
    // the dialog and the saved copy show the contribution's preview.
    const shared = (await album('al-reunion-2026')).album.contributions.find(c => c.caption);
    await page.locator('[data-contribution-id="' + shared.id + '"]').click();
    await until('who can see the contribution', async () => !/Checking who can see it/.test(await dialog.innerText()));
    await frame('W3', 'contribution-dialog', {region: 'dialog', stage: 'intermediate', action: 'Click the photo ' + JSON.stringify(shared.caption) + ' that a member added.', expected: 'Its details, who added it, and Save to my library; the photo shows its preview (members\' photos have no image file).',
      observed: 'Dialog for ' + JSON.stringify(shared.caption) + ', ' + JSON.stringify((await dialog.innerText()).match(/Shared by [^\n]*/)?.[0] || 'shared photo') + '.',
      mcp: {call: 'fernshelf.items.search {"source":"saved_from_share"}', result: savedBefore + ' saved copies', version: ver(r)}, test: 'web-browser.cjs "Save to my library: albums.save_item"'});
    await dialog.getByRole('button', {name: 'Save to my library'}).click(); await dialog.waitFor({state: 'hidden'});
    r = await until('saved', async () => { const x = await mcp.call('fernshelf.items.search', {source: 'saved_from_share'}); return x.total === savedBefore + 1 && x; }); await idle();
    const copy = r.rows.find(x => !savedIds.has(x.id));
    await nav('Photos'); await select(copy.id);
    await frame('W3', 'contribution-saved', {region: 'panel', stage: 'outcome', action: 'Click Save to my library, then open the copy in Photos.', expected: 'A copy in my library with the member\'s caption, source "saved from a shared album"; like the shared photo, it has no image file.', observed: 'Panel for the copy: ' + JSON.stringify(await page.locator('.detail h2').innerText()) + '.',
      mcp: {call: 'fernshelf.items.search {"source":"saved_from_share"}', result: r.total + ' saved copies (+1)', version: ver(r)}, test: 'web-browser.cjs "Save to my library: albums.save_item"'});
    await nav('Albums'); await page.locator('[data-album-id="al-reunion-2026"]').click(); await idle();
    await albumMenu('Delete album');
    await dialog.getByRole('button', {name: 'Delete album'}).click();
    await dialog.locator('.form-error[data-code=confirm_required]').waitFor();
    r = await album('al-reunion-2026');
    await frame('W3', 'delete-refused', {region: 'dialog', stage: 'outcome', action: 'Click Delete album on Reunion 2026 and confirm without ticking "Also end access".', expected: 'Refused (confirm_required); the dialog says the album is still shared and what to tick; nothing is deleted.',
      observed: JSON.stringify(await dialog.locator('.form-error').innerText()) + '.', mcp: {call: 'fernshelf.albums.get {"id":"al-reunion-2026"}', result: 'deleted_at ' + r.album.deleted_at + ', state ' + r.album.state, version: ver(r)},
      test: 'web-browser.cjs "A refused delete (confirm_required) says what to do and changes nothing"'});
    await dialog.getByRole('button', {name: 'Cancel'}).click(); await dialog.waitFor({state: 'hidden'});
    await nav('Albums'); await page.locator('[data-album-id="' + coast + '"]').click(); await idle();
    await albumMenu('Delete album');
    await dialog.locator('input[type=checkbox]').check();
    await frame('W3', 'delete-with-end-access', {region: 'dialog', stage: 'intermediate', action: 'On the album Iris joined, click Delete album and tick "Also end access".', expected: 'The confirmation names the joined member it ends access for.', observed: JSON.stringify((await dialog.innerText()).split('\n').filter(Boolean).slice(0, 3).join(' / ')) + '.',
      mcp: {call: 'fernshelf.albums.get', result: 'Iris joined', version: ver(await album(coast))}, test: 'edge-cases.test.cjs "albums.delete asks for confirm only while…"'});
    await dialog.getByRole('button', {name: 'Delete album'}).click(); await dialog.waitFor({state: 'hidden'});
    r = await until('deleted', async () => { const x = await album(coast); return x.album.deleted_at && x; }); await idle();
    const listed = await page.locator('[data-album-id="' + coast + '"]').count();
    await frame('W3', 'album-deleted', {union: {label: 'first two rows of albums', selectors: ['section.collection h2', '.fs-album-card >> nth=5']}, stage: 'outcome', action: 'Click Delete album.', expected: 'The album is gone from Albums; its photos stay in the library; Iris no longer sees them.', observed: 'Albums view; the deleted album is ' + (listed ? 'still listed' : 'not listed') + '.',
      mcp: {call: 'fernshelf.albums.get; fernshelf.exposure.get', result: 'deleted_at ' + r.album.deleted_at + '; ' + chosen[0] + ' visible_to ' + JSON.stringify((await mcp.call('fernshelf.exposure.get', {id: chosen[0]})).visible_to), version: ver(r)},
      test: 'w2-organising.test.cjs T07; edge-cases.test.cjs "albums.delete revokes only the links active at that time"'});
    assert.equal(listed, 0);

    // W4: requests, where an item is visible, honour with the result, decline, a re-share warning, a new request arriving.
    await nav('Requests'); await page.locator('[data-request-id]').first().waitFor();
    let pending = (await mcp.call('fernshelf.removals.list', {state: 'pending'}));
    await frame('W4', 'requests', {stage: 'start', action: 'Open Requests.', expected: 'Pending requests first, each with requester, message, scope and the named photos.', observed: (await page.locator('[data-request-id]').count()) + ' request cards.',
      mcp: {call: 'fernshelf.removals.list {"state":"pending"}', result: pending.removals.length + ' pending', version: ver(pending)}, test: 'web-smoke.cjs "Requests (2 pending)"'});
    const albumScoped = pending.removals.find(x => x.scope.type === 'album'), other = pending.removals.find(x => x !== albumScoped);
    await select(albumScoped.item_ids[0]);
    await page.locator('.detail .fs-exposure .fs-surface').first().waitFor();
    r = await mcp.call('fernshelf.exposure.get', {id: albumScoped.item_ids[0]});
    await frame('W4', 'where-visible', {focus: '.detail .fs-exposure', stage: 'intermediate', action: 'Click the photo Theo\'s request names.', expected: 'The panel shows where it is visible before answering.', observed: 'Who can see this lists ' + r.albums.map(a => a.title).join(', ') + '.',
      mcp: {call: 'fernshelf.exposure.get', result: 'albums ' + r.albums.map(a => a.title).join(', ') + '; visible_to ' + r.visible_to.length, version: ver(r)}, test: 'web-browser.cjs "Before answering, the photo panel shows where the item is visible (exposure.get)"'});
    await closeViewer();
    await page.locator('[data-request-id="' + albumScoped.id + '"]').getByRole('button', {name: 'Honour…'}).click();
    await dialog.locator('[data-field=note]').fill('Taken out of the album, sorry.');
    await frame('W4', 'honour-form', {region: 'dialog', stage: 'action', action: 'Click Honour… on Theo\'s request and write a note.', expected: 'A form with the note only.', observed: 'Note typed.',
      mcp: {call: 'fernshelf.removals.list', result: albumScoped.state, version: ver(pending)}, test: 'web-browser.cjs "Honour: the dialog shows exactly note"'});
    await submit();
    await page.locator('dialog.fs-dialog[open] h2', {hasText: 'Request honoured'}).waitFor();
    r = await until('honoured', async () => { const x = await mcp.call('fernshelf.removals.list', {state: 'honored'}); return x.removals.some(y => y.id === albumScoped.id) && x; });
    const hon = r.removals.find(y => y.id === albumScoped.id);
    await frame('W4', 'honour-result', {region: 'dialog', stage: 'intermediate', action: 'Click Honour.', expected: 'A summary of what was taken down and the views and saves that cannot be called back.', observed: JSON.stringify((await page.locator('dialog.fs-dialog[open]').innerText()).split('\n').filter(Boolean).slice(0, 3).join(' / ')) + '.',
      mcp: {call: 'fernshelf.removals.list {"state":"honored"}', result: 'state honored, cleared ' + hon.cleared.map(c => c.album_ids.length + ' album(s)').join(', ') + ', note ' + JSON.stringify(hon.answers.at(-1).note), version: ver(r)},
      test: 'web-browser.cjs "Honour shows what was taken down and what was already seen"'});
    await page.locator('dialog.fs-dialog[open]').getByRole('button', {name: 'Close'}).click(); await idle();
    await frame('W4', 'honoured-card', {focus: '[data-request-id="' + albumScoped.id + '"]', stage: 'outcome', action: 'Close the summary.', expected: 'The request is shown as honoured with the note and the albums it was taken down from.', observed: JSON.stringify((await page.locator('[data-request-id="' + albumScoped.id + '"]').innerText()).split('\n').filter(Boolean).slice(0, 2).join(' / ')) + '.',
      mcp: {call: 'fernshelf.items.get', result: 'removal_history rows ' + (await item(albumScoped.item_ids[0])).item.removal_history.length, version: ver(r)}, test: 'web-browser.cjs "Honour: request honoured with the note"'});
    await page.locator('[data-request-id="' + other.id + '"]').getByRole('button', {name: 'Decline…'}).click();
    await dialog.locator('[data-field=note]').fill('It is only in my own library; nothing is shared.');
    await frame('W4', 'decline-form', {region: 'dialog', stage: 'action', action: 'Click Decline… on Sam\'s request and write a note.', expected: 'A form with the note only.', observed: 'Note typed.',
      mcp: {call: 'fernshelf.removals.list', result: other.state, version: ver(r)}, test: 'web-browser.cjs "Decline: the dialog shows exactly note"'});
    await submit(); await dialog.waitFor({state: 'hidden'});
    r = await until('declined', async () => { const x = await mcp.call('fernshelf.removals.list', {state: 'declined'}); return x.removals.some(y => y.id === other.id) && x; }); await idle();
    await frame('W4', 'declined', {focus: '[data-request-id="' + other.id + '"]', stage: 'outcome', action: 'Click Decline.', expected: 'The request is shown as declined with the note; no album changes.', observed: JSON.stringify((await page.locator('[data-request-id="' + other.id + '"]').innerText()).split('\n').filter(Boolean).slice(0, 2).join(' / ')) + '.',
      mcp: {call: 'fernshelf.removals.list {"state":"declined"}', result: 'state declined', version: ver(r)}, test: 'web-browser.cjs "Decline: request declined"'});
    await select(albumScoped.item_ids[0]);
    await barButton('Add to album').click();
    await frame('W4', 're-share-chooser', {region: 'dialog', stage: 'action', action: 'On the honoured photo, click Add to album.', expected: 'A chooser of my albums.', observed: 'Chooser open.',
      mcp: {call: 'fernshelf.albums.list', result: (await mcp.call('fernshelf.albums.list', {})).albums.length + ' albums', version: ver(r)}, test: 'web-browser.cjs "Re-sharing an honoured item shows the removal_honored warning"'});
    await dialog.getByRole('button', {name: /Family 2026/}).first().click();
    const warned = page.locator('dialog.fs-dialog[open]', {hasText: /Shown again to people who asked for removal/i}); await warned.waitFor();
    r = await album('al-family-2026');
    await frame('W4', 're-share-warning', {region: 'dialog', stage: 'outcome', action: 'Choose Family 2026, which is shared.', expected: 'Accepted, with a notice naming Theo, the photo and when his request was honoured.', observed: JSON.stringify((await warned.innerText()).split('\n').filter(Boolean).slice(0, 2).join(' / ')) + '.',
      mcp: {call: 'fernshelf.albums.get {"id":"al-family-2026"}', result: 'contains the photo: ' + r.album.entries.some(e => e.id === albumScoped.item_ids[0]), version: ver(r)}, test: 'web-browser.cjs "Re-sharing an honoured item shows the removal_honored warning"'});
    await warned.getByRole('button', {name: 'Close'}).click(); await idle();
    const scenario = JSON.parse(fs.readFileSync(path.join(pkg, 'examples/scenario.json'), 'utf8'));
    assert.equal((await infra.call('env.apply_event', {expected_version: (await infra.call('env.snapshot')).version, event: scenario})).status, 'committed');
    await nav('Requests'); await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle();
    await page.locator('[data-request-id="' + scenario.payload.removal_id + '"]').waitFor();
    pending = await mcp.call('fernshelf.removals.list', {state: 'pending'});
    await frame('W4', 'request-arrives', {region: 'list', stage: 'outcome', action: 'Infra applies Dana\'s removal.requested (examples/scenario.json); click Refresh.', expected: 'The new request is listed first and counted in the navigation.', observed: JSON.stringify((await page.locator('nav').innerText()).match(/Requests[^\n]*/)[0]) + '.',
      mcp: {call: 'env.apply_event ' + scenario.event_id + ', then fernshelf.removals.list {"state":"pending"}', result: pending.removals.length + ' pending', version: ver(pending)}, test: 'web-browser.cjs "Refresh shows a removal request that arrived as an event"'});

    // W5: the kept version of a stack, storage, trash and restore, delete forever with the freed space,
    // a stale confirmation, storage after.
    await nav('Photos'); await select('it-2611-0942');
    r = await item('it-2611-0942');
    const stackBefore = r.item.stack;
    await frame('W5', 'stack-versions', {focus: '.detail .fs-versions', stage: 'start', action: 'Open a photo that has edited versions.', expected: 'The viewer shows the versions as a strip of small thumbnails under the picture; the panel lists every version with its time and size and marks the cover.',
      observed: JSON.stringify((await page.locator('.detail .fs-versions').innerText()).split('\n').filter(Boolean).slice(0, 4).join(' / ')) + '.',
      mcp: {call: 'fernshelf.items.get {"id":"it-2611-0942"}', result: 'stack of ' + stackBefore.versions.length + ', cover is version ' + (stackBefore.versions.findIndex(v => v.id === stackBefore.cover_id) + 1), version: ver(r)}, test: 'web-browser.cjs "Make cover: the stack cover changes"'});
    await page.locator('.detail .fs-versions').getByRole('button', {name: 'Make cover'}).first().click();
    r = await until('cover', async () => { const x = await item('it-2611-0942'); return x.item.stack.cover_id !== stackBefore.cover_id && x; }); await idle();
    // The grid shows a stack by its cover, so the new cover is the tile to open.
    await select(r.item.stack.cover_id);
    await page.locator('.detail .fs-versions').first().waitFor();
    await frame('W5', 'cover-changed', {focus: '.detail .fs-versions', stage: 'outcome', action: 'Click Make cover on another version, then open the stack again from the grid.', expected: 'That version becomes the cover and the grid shows the stack by it; nothing is deleted.',
      observed: JSON.stringify((await page.locator('.detail .fs-versions').innerText()).split('\n').filter(Boolean).slice(0, 4).join(' / ')) + '.',
      mcp: {call: 'fernshelf.items.get {"id":"it-2611-0942"}', result: 'cover is now version ' + (r.item.stack.versions.findIndex(v => v.id === r.item.stack.cover_id) + 1) + ' of ' + r.item.stack.versions.length, version: ver(r)}, test: 'web-browser.cjs "Make cover: the stack cover changes"; w2-organising.test.cjs T06 covers'});
    await nav('Photos');
    // A photo of the grid that no request names and no earlier step used.
    const used = new Set([...(await mcp.call('fernshelf.removals.list', {})).removals.flatMap(x => x.item_ids), 'it-2611-0931', 'it-2611-0943', ...chosen]);
    const tiles = await until('tiles with images', async () => { const t = await page.locator('#records .fs-tile').evaluateAll(n => n.map(x => ({id: x.dataset.recordId, image: !!x.querySelector('img'), caption: /\S/.test(x.innerText)}))); return t.some(x => x.image) && t; });
    let victim;
    for (const t of tiles.filter(x => !used.has(x.id) && x.image)) { const x = (await item(t.id)).item; if (x.caption && x.source === 'camera' && !x.stack) { victim = t.id; break; } }
    await select(victim);
    r = await item(victim);
    const victimAlbums = r.item.albums.length;
    await frame('W5', 'before-trash', {stage: 'start', action: 'Open a photo.', expected: 'The viewer\'s toolbar over the photo offers Move to trash (the bin icon).', observed: 'Panel for ' + JSON.stringify(await page.locator('.detail h2').innerText()) + '.',
      mcp: {call: 'fernshelf.items.get', result: 'state ' + r.item.state, version: ver(r)}, test: 'web-browser.cjs "Move to trash: item trashed"'});
    await barButton('Move to trash').click();
    r = await until('trashed', async () => { const x = await item(victim); return x.item.state === 'trashed' && x; }); await idle();
    await nav('Trash');
    const trashRows = (await mcp.call('fernshelf.items.search', {state: 'trashed', limit: 200}));
    await frame('W5', 'trash', {stage: 'outcome', action: 'Click Move to trash (the bin icon in the viewer\'s toolbar), then open Trash.', expected: 'The trash ordered by when items were moved there, newest first, each tile with its days left, under the 30-day rule.',
      observed: (await page.locator('#records .fs-tile').count()) + ' tiles; first group ' + JSON.stringify(await page.locator('.fs-day-head span').first().innerText()) + '.',
      mcp: {call: 'fernshelf.items.search {"state":"trashed"}', result: trashRows.total + ' rows with trashed_at and days_left', version: ver(trashRows)}, test: 'web-browser.cjs "Trash: newest deletion first, each tile labelled with its days left"'});
    await select(victim);
    await frame('W5', 'in-trash', {stage: 'outcome', action: 'Open the photo in Trash.', expected: 'The viewer\'s info panel says when it was moved to the trash and when it is deleted for good, with Restore and Delete forever.', observed: JSON.stringify(await page.locator('.detail .fs-warning').innerText()) + '.',
      mcp: {call: 'fernshelf.items.get', result: 'state trashed, purge_at ' + r.item.purge_at, version: ver(r)}, test: 'web-browser.cjs "Trashed item shows when it will be deleted for good"'});
    await detailButton('Restore').click();
    r = await until('restored', async () => { const x = await item(victim); return x.item.state === 'active' && x; }); await idle(); await closeViewer();
    await frame('W5', 'restored', {region: 'list', stage: 'outcome', action: 'Click Restore.', expected: 'The photo leaves the trash and is back in the ' + victimAlbums + ' album(s) it was in.', observed: 'Trash no longer lists it.',
      mcp: {call: 'fernshelf.items.get', result: 'state active, in ' + r.item.albums.length + ' album(s)', version: ver(r)}, test: 'web-browser.cjs "Restore: item back in its albums"'});
    await closeViewer(); await page.getByRole('button', {name: 'Select', exact: true}).click(); await idle();
    const binned = (await page.locator('#records .fs-tile').evaluateAll(n => n.map(x => x.dataset.recordId))).slice(0, 2);
    for (const id of binned) await page.locator('#records [data-record-id="' + id + '"]').click();
    await page.locator('.fs-bulk').getByRole('button', {name: 'Delete forever'}).click();
    await frame('W5', 'delete-forever-confirm', {region: 'dialog', stage: 'intermediate', action: 'In Trash, click Select, pick two items, click Delete forever.', expected: 'A confirmation that this cannot be undone.', observed: JSON.stringify((await dialog.innerText()).split('\n').filter(Boolean).slice(0, 2).join(' / ')) + '.',
      mcp: {call: 'fernshelf.items.get (both)', result: 'both trashed', version: ver(await item(binned[0]))}, test: 'web-browser.cjs "Delete forever: items.purge with confirm, and the freed space is shown"'});
    await dialog.getByRole('button', {name: 'Delete forever'}).click();
    const freed = page.locator('dialog.fs-dialog[open]', {hasText: 'freed'}); await freed.waitFor();
    r = await until('purged', async () => { const x = await Promise.all(binned.map(item)); return x.every(i => i.item.state === 'purged') && x[1]; });
    await frame('W5', 'freed', {region: 'dialog', stage: 'outcome', action: 'Click Delete forever.', expected: 'The freed space is shown.', observed: JSON.stringify((await freed.innerText()).match(/[\d.]+ [KMG]?B freed/)?.[0]) + '.',
      mcp: {call: 'fernshelf.items.get (both)', result: 'both purged', version: ver(r)}, test: 'web-browser.cjs "Delete forever: items.purge with confirm, and the freed space is shown"'});
    await freed.getByRole('button', {name: 'Close'}).click(); await dialog.waitFor({state: 'hidden'}); await idle();
    await idle();
    const last = await page.locator('#records .fs-tile').first().getAttribute('data-record-id');
    await select(last);
    await detailButton('Delete forever').click();
    const restoredElsewhere = await mcp.call('fernshelf.items.restore', {ids: [last], expected_version: (await item(last)).version, request_id: 'capture-restore-elsewhere'});
    assert.equal(restoredElsewhere.status, 'committed');
    await dialog.getByRole('button', {name: 'Delete forever'}).click();
    await dialog.locator('[data-code=changed]').first().waitFor();
    r = await item(last);
    await frame('W5', 'delete-forever-stale', {region: 'dialog', stage: 'outcome', action: 'Open Delete forever on another trashed item; meanwhile a separate MCP connection restores it; confirm.', expected: 'Not deleted: the dialog says the item left the trash elsewhere.',
      observed: JSON.stringify(await dialog.locator('[data-code=changed]').first().innerText()) + '.', mcp: {call: 'fernshelf.items.restore (separate connection), then fernshelf.items.get', result: 'state ' + r.item.state, version: ver(r)},
      test: 'web-browser.cjs "Delete forever drawn before the item was restored elsewhere: confirming shows the conflict and nothing is written"'});
    await dialog.getByRole('button', {name: /^(Cancel|Close)$/}).click(); await dialog.waitFor({state: 'hidden'}); await idle();
    // The page reads the view again (it would on its next read anyway, since the item was restored elsewhere).
    await closeViewer(); await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle();
    await nav('Storage');
    // An exact copy (a group of items with the same content; the near-duplicate stacks are groups too).
    const dup = page.locator('#records .fs-day-tiles').last().locator('.fs-tile:not(:has(.fs-badge.stack))').first(), dupId = await dup.getAttribute('data-record-id');
    await dup.click(); await idle(); await page.locator('#records .fs-compare-copy').nth(1).waitFor();
    r = await item(dupId);
    await frame('W5', 'compare-copies', {stage: 'intermediate', action: 'In Storage, click an exact copy under Duplicates.', expected: 'The Duplicates page shows that group, one of every group the storage total counts (exact copies and near-duplicate stacks): the items with the same content side by side with time, size, pixel size, source and state, each with Move to trash, and previous and next through the groups.', observed: (await page.locator('#records .fs-compare-copy').count()) + ' copies compared; ' + JSON.stringify(await page.locator('.fs-pager span').innerText()) + ' groups.',
      mcp: {call: 'fernshelf.items.get', result: 'content_hash shared by the copies; source ' + r.item.source, version: ver(r)}, test: 'web-browser.cjs "Compare copies: Move to trash on one copy trashes it (items.trash)"'});
    await nav('Storage');
    r = await mcp.call('fernshelf.storage.summary', {});
    await frame('W5', 'storage-after', {region: 'list', stage: 'outcome', action: 'Open Storage.', expected: 'Used space is lower by the bytes deleted for good.', observed: JSON.stringify((await page.locator('#app').innerText()).match(/[\d.]+ GB of [\d.]+ GB[^\n]*/)?.[0] || 'meter shown') + '.',
      mcp: {call: 'fernshelf.storage.summary', result: 'used_bytes ' + r.storage.used_bytes + ' (' + (r.storage.used_bytes - usedBefore) + ' since the start)', version: ver(r)}, test: 'w5-storage.test.cjs T13 (only a purge frees bytes)'});

    // Reload: committed state is read back.
    await nav('Requests');
    await page.reload(); await idle(); await page.locator('[data-request-id="' + albumScoped.id + '"]').waitFor();
    r = await mcp.call('fernshelf.removals.list', {});
    await frame('Reload', 'requests-after-reload', {region: 'list', stage: 'outcome', action: 'Reload the browser tab.', expected: 'The open view and every committed answer are read back.', observed: (await page.locator('[data-request-id]').count()) + ' request cards; the honoured and declined answers are shown.',
      mcp: {call: 'fernshelf.removals.list', result: r.removals.map(x => x.state).join(', '), version: ver(r)}, test: 'web-browser.cjs "Reload: committed caption and favourite are read back"'});
    await nav('Photos'); await select('it-2611-0943');
    await frame('Reload', 'caption-after-reload', {region: 'panel', stage: 'outcome', action: 'Open "Mum and me outside the stadium" after the reload.', expected: 'The caption saved in W2.', observed: 'Panel title ' + JSON.stringify(await page.locator('.detail h2').innerText()) + '.',
      mcp: {call: 'fernshelf.items.get', result: 'caption ' + JSON.stringify((await item('it-2611-0943')).item.caption), version: ver(await item('it-2611-0943'))}, test: 'web-browser.cjs "Reload: committed caption and favourite are read back"'});
    await context.close();

    // Phone width.
    const phone = await browser.newContext({viewport: PHONE, isMobile: true, hasTouch: true, timezoneId: 'America/Los_Angeles', locale: 'en-GB'});
    const p = await phone.newPage(); p.setDefaultTimeout(45000); watch(p, 'phone');
    await p.goto(host.accessUrl); await idle(p); await p.locator('#records .fs-tile').first().waitFor();
    await until('phone thumbnails', () => p.locator('#records .fs-tile img').count());
    await frame('Phone', 'photos', {stage: 'start', action: 'Open the page at 390 px.', expected: 'One top bar (menu, search, account); the day-grouped grid is the page, full width, with no inner scroll box.', observed: 'No horizontal overflow: ' + (await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)) + '; top bar ' + Math.round((await p.locator('.toolbar').boundingBox()).height) + ' px high.',
      mcp: null, test: 'web-browser.cjs "390 px: one top bar with the menu, search and account, no inner scroll box for the grid"'}, p);
    await p.locator('.fs-menu-button').click(); await p.locator('.sidebar nav').waitFor(); await p.waitForTimeout(400);
    await frame('Phone', 'menu-drawer', {stage: 'intermediate', action: 'Tap the menu button.', expected: 'The navigation opens as a drawer with every entry whole, the storage meter at its foot.', observed: (await p.locator('nav button').count()) + ' entries in the drawer.',
      mcp: null, test: 'web-browser.cjs "390 px: the menu drawer shows every navigation entry whole"'}, p);
    await p.locator('.fs-scrim').click({position: {x: 370, y: 400}});
    await p.locator('#records [data-record-id="' + featured.id + '"]').click(); await viewerOpen(p).waitFor(); await p.locator('.detail[data-selected-id="' + featured.id + '"]').waitFor({state: 'attached'}); await p.waitForTimeout(800);
    await frame('Phone', 'viewer', {stage: 'outcome', action: 'Close the drawer and tap the photo ' + JSON.stringify(featured.caption) + '.', expected: 'The full-screen viewer opens on the photo, with previous and next.',
      observed: 'Viewer open: ' + (await viewerOpen(p).count() === 1) + '.', mcp: null, test: 'web-browser.cjs "390 px: tapping a photo opens the full-screen viewer"'}, p);
    await viewerOpen(p).getByRole('button', {name: 'Info'}).click(); await p.waitForTimeout(500);
    await frame('Phone', 'photo-info', {stage: 'outcome', action: 'Tap Info.', expected: 'The photo panel opens as a sheet over the photo.',
      observed: 'Panel title visible: ' + (await p.locator('.detail .fs-photo h2').isVisible()) + '.', mcp: null, test: 'web-browser.cjs "390 px: Info opens the photo panel as a sheet over the photo"'}, p);
    await nav('Albums', p); await p.locator('[data-album-id="al-vancouver-xmas"]').click(); await idle(p);
    await frame('Phone', 'album', {stage: 'outcome', action: 'Open Albums, then Christmas trip north (three days).', expected: 'The album page takes the whole screen: no top bar, its own back button, the title, date range and count, and the grid by day; it fits the width.', observed: 'No horizontal overflow: ' + (await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)) + '.',
      mcp: null, test: 'web-browser.cjs "390 px: album page has no horizontal page overflow"'}, p);
    await nav('Requests', p); await p.locator('[data-request-id]').first().waitFor();
    await frame('Phone', 'requests', {stage: 'outcome', action: 'Open Requests.', expected: 'Request cards with their answer buttons fit the width.', observed: (await p.locator('[data-request-id]').count()) + ' request cards.',
      mcp: null, test: 'web-browser.cjs "390 px: Requests has no horizontal page overflow"'}, p);
    await phone.close();

    // Read-only profile: a fresh run where the Agent may only read.
    const restricted = await start({app: 'fernshelf', registry, run: 'capture-readonly', stateDir, profile: 'scenario'}); hosts.push(restricted);
    const rc = await browser.newContext({viewport: DESKTOP, timezoneId: 'America/Los_Angeles', locale: 'en-GB'}), rp = await rc.newPage(); rp.setDefaultTimeout(45000); watch(rp, 'read-only');
    await rp.goto(restricted.accessUrl); await idle(rp); await rp.locator('.detail[data-selected-id]').waitFor({state: 'attached'});
    await nav('Requests', rp);
    const rmcp = patient(await open('agent', 'capture-readonly')), before = await rmcp.call('fernshelf.removals.list', {state: 'pending'});
    const denied = await rp.evaluate(async () => { const s = await (await fetch('/session')).json(); const res = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': s.csrf}, body: JSON.stringify({name: 'fernshelf.removals.respond', arguments: {id: 'rr-0012', decision: 'decline', request_id: 'forced', expected_version: {epoch: 1, revision: 0}}})}); return res.status; });
    await frame('Denied', 'read-only-profile', {stage: 'outcome', action: 'Open a run started with --profile scenario (reads only); open Requests; send a write directly from the page\'s session.', expected: 'No Honour or Decline buttons; the forced write is refused by the Host.',
      observed: (await rp.getByRole('button', {name: /^(Honour…|Decline…)$/}).count()) + ' answer buttons; forced write answered HTTP ' + denied + '.', mcp: {call: 'fernshelf.removals.list {"state":"pending"} on that run, before and after', result: before.removals.length + ' pending before, ' + (r = await rmcp.call('fernshelf.removals.list', {state: 'pending'})).removals.length + ' after', version: ver(before) + ' → ' + ver(r)}, test: 'web-browser.cjs "Restricted profile: requests are readable but cannot be answered"; "a forced write from the page is refused by the Host"'}, rp);
    assert.equal(denied, 403);
    await rc.close();
    assert.deepEqual(errors, [], 'JavaScript errors');
    report.passed = true;
  } finally {
    report.javascript_errors = errors;
    fs.writeFileSync(path.join(out, 'sequences.json'), JSON.stringify(report, null, 2) + '\n');
    fs.writeFileSync(path.join(out, 'SEQUENCES.md'), markdown(report));
    for (const c of clients) await c.close().catch(() => {});
    await browser.close();
    for (const h of hosts) await h.close().catch(() => {});
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
  console.log(frames.length + ' frames in ' + out + (report.passed ? '' : ' (INCOMPLETE)'));
  if (!report.passed) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });

function markdown(r) {
  const cell = s => String(s == null ? '—' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const L = ['# Fernshelf web page: workflow sequences', '',
    'Captured by `node scripts/capture-workflows.cjs` (real controls in ' + r.browser + ', ' + r.host + ', run `' + r.run + '`, profile `' + r.profile + '`, account ' + r.account +
    ', clock ' + r.clock + ', browser time zone ' + r.time_zone + '). Desktop frames are ' + r.viewports.desktop.width + '×' + r.viewports.desktop.height + ', phone frames ' + r.viewports.phone.width + '×' + r.viewports.phone.height +
    '. After every step the script reads the record through a separate Agent MCP connection to the same run; that read and the version it answered are in the last columns. ' +
    'Every frame was checked by the script for raw record IDs, `null` and Agent wording in the visible text. ' + r.frames.length + ' frames' + (r.passed ? '.' : '; the run did not finish.'), '',
    'Frames are whole pages: the full page from its top (pages taller than ' + MAX_HEIGHT + ' px keep their top ' + MAX_HEIGHT + ' px), or the whole window while a dialog or the full-screen viewer is open. ' +
    'Pictures: every tile, cover and thumbnail shows a preview picture, a page asset served from the App\'s static root (' + r.library.previews + ' previews in `gui/public/previews/`: one per item that is not deleted for good and one per member contribution; made from real, openly licensed photographs credited in ATTRIBUTION.md). ' +
    'In the viewer, every record shows its viewer picture (`gui/public/viewer/`, long edge 1280 px or the photograph\'s own size, fitted to the window and never enlarged); the ' + r.library.items_with_image_file + ' items that have an image file (the runtime profile allows at most 64 files and 1 MiB per bundle) are also read through `fernshelf.items.read`. ' +
    'Before each frame the script scrolls through the page and the open dialog and waits until every picture is decoded; it refuses a frame in which a picture box holds no decoded picture (the count for each frame is in `sequences.json`).', '',
    'Reproducible: this file and `sequences.json` hold no wall-clock time, Node version or file size, and a re-run of the script writes them byte for byte; the frames show the same content, but their pixels can differ between runs.', ''];
  for (const wf of [...new Set(r.frames.map(f => f.workflow))]) {
    L.push('## ' + wf, '', '| # | Frame | Stage | Action | Expected | Observed | MCP confirmation | Version | Test or check |', '| ---: | --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const f of r.frames.filter(x => x.workflow === wf)) {
      L.push('| ' + f.n + ' | [' + f.file + '](' + f.file + ') | ' + f.stage + ' | ' + cell(f.action) + ' | ' + cell(f.expected) + ' | ' + cell(f.observed) + ' | ' +
        (f.mcp ? '`' + cell(f.mcp.call) + '`: ' + cell(f.mcp.result) : 'not applicable (layout)') + ' | ' + cell(f.mcp && f.mcp.version) + ' | ' + cell(f.test) + ' |');
    }
    L.push('');
  }
  return L.join('\n');
}
