'use strict';
// Browser acceptance for the Fernshelf page: real clicks in Chromium through the shared Web Host,
// with every change checked through a separate MCP connection to the same run. Needs the
// repository's pinned Playwright (npm ci && npx playwright install chromium at the repository
// root); it is not part of `npm test`. Screenshots and a JSON report go to --out DIR
// (default <repository>/.artifacts/fernshelf-web).
//   node tests/web-browser.cjs [--runtime DIR] [--out DIR]
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const locate = require('../scripts/locate.cjs');
const runtime = locate.runtimeDir(), {start} = require(path.join(runtime, 'web/server.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
const {chromium} = require(require.resolve('playwright', {paths: [path.dirname(runtime)]}));
const pkg = locate.packageDir, registry = path.join(pkg, 'web.registry.json');
const out = locate.option('out') || path.join(path.dirname(runtime), '.artifacts/fernshelf-web');
const HOSTILE = '<img src=x onerror="window.injected=true"> Steps & "quotes"';
const {settle} = require('../scripts/page-settle.cjs');

(async () => {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(out, 'state-'));
  const browser = await chromium.launch({headless: true});
  const report = {schema: 'fernshelf.web-browser.v1', checked_at: new Date().toISOString(), node: process.version, browser: browser.version(), checks: [], screenshots: [], passed: false};
  const check = (name, condition, detail) => { assert.ok(condition, name + (detail !== undefined ? ': ' + JSON.stringify(detail) : '')); report.checks.push(name); console.log('ok - ' + name); };
  const hosts = [], clients = [];
  try {
    const host = await start({app: 'fernshelf', registry, run: 'browser', stateDir, profile: 'sandbox'}); hosts.push(host);
    const open = async (role, run = 'browser') => { const c = new Client('fernshelf', role, run, stateDir, 'fernshelf-browser-check', {registry}); await c.initialize(); clients.push(c); return c; };
    // Core answers "App is locked" to a second process while the page's write holds the lock; the
    // independent checks retry that answer.
    const patient = c => ({call: async (name, args) => { for (let i = 0; ; i++) { try { return await c.call(name, args); } catch (e) { if (!/locked/.test(e.message) || i > 60) throw e; await new Promise(r => setTimeout(r, 150)); } } }});
    const mcp = patient(await open('agent')), infra = patient(await open('infra'));
    const until = async (what, fn) => { const end = Date.now() + 45000; let last; while (Date.now() < end) { last = await fn(); if (last) return last; await new Promise(r => setTimeout(r, 150)); } throw new Error('Timed out: ' + what); };
    const item = async id => (await mcp.call('fernshelf.items.get', {id})).item;
    const album = async id => (await mcp.call('fernshelf.albums.get', {id})).album;

    const context = await browser.newContext({viewport: {width: 1280, height: 900}});
    const page = await context.newPage(); page.setDefaultTimeout(45000);
    const errors = [];
    let expectNetworkError = false;
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    // Business HTTP answers that are not 200 are recorded with their body. The only ones expected
    // are Core's "App is locked" while this test's own MCP or Infra process commits; the page
    // retries those reads. The browser logs such answers as a failed resource load.
    const answers = [];
    page.on('response', async res => { if (res.url().endsWith('/api/call') && res.status() !== 200) answers.push({status: res.status(), body: await res.text().catch(() => '')}); });
    page.on('console', m => { if (m.type() === 'error' && !(expectNetworkError && /Failed to load resource|ERR_FAILED/.test(m.text())) && !/status of 400/.test(m.text())) errors.push('console: ' + m.text()); });
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    // The full-screen viewer is a dialog of its own; the forms and confirmations are the others.
    const viewerOpen = p => p.locator('dialog.fs-viewer[open]');
    const closeViewer = async (p = page) => { if (await viewerOpen(p).count()) { await viewerOpen(p).locator('.fs-back').click(); await viewerOpen(p).waitFor({state: 'detached'}); } };
    // The viewer's picture element is the fitted photograph itself (its own aspect ratio, as large as the area allows,
    // centred), as Immich's image element is, not the whole area with the photo letterboxed inside it.
    const fittedBox = p => viewerOpen(p).locator('.fs-stage .fs-media img').evaluate(async i => { if (!i.complete) await new Promise(r => i.addEventListener('load', r, {once: true}));
      const r = i.getBoundingClientRect(), s = i.closest('.fs-stage').getBoundingClientRect(), want = i.naturalWidth / i.naturalHeight;
      return {ratio: Math.abs(r.width / r.height - want) < 0.02, fills: i.parentElement.classList.contains('natural') || Math.abs(r.width - s.width) < 2 || Math.abs(r.height - s.height) < 2, centred: Math.abs((r.left + r.right) - (s.left + s.right)) < 3 && Math.abs((r.top + r.bottom) - (s.top + s.bottom)) < 3, w: r.width, h: r.height}; });
    // At phone width the navigation is a drawer opened from the top bar.
    // An album page takes the whole window; its back button returns to the views and their navigation.
    const navIn = async (p, label) => { await closeViewer(p); if (await p.locator('.fs-album-back').isVisible()) { await p.locator('.fs-album-back').click(); await p.locator('#app[aria-busy=false]').waitFor(); }
      if (await p.locator('.fs-menu-button').isVisible()) await p.locator('.fs-menu-button').click();
      await p.waitForTimeout(250); await p.locator('nav button').filter({hasText: label}).first().click(); await p.locator('#app[aria-busy=false]').waitFor(); };
    const nav = label => navIn(page, label);
    // The album's Share dialog holds its members and links.
    const share = async (p = page) => { await p.locator('.fs-album-tools').getByRole('button', {name: 'Share', exact: true}).click(); await p.locator('dialog.fs-share[open]').waitFor(); };
    const faces = (p = page) => p.locator('.fs-face-list').getAttribute('aria-label');
    const albumMenu = async (p, name) => { await p.locator('.fs-album-head .fs-more summary').click(); await p.locator('.fs-album-head .fs-menu').getByRole('button', {name, exact: true}).click(); };
    const dialog = page.locator('dialog[open]:not(.fs-viewer)');
    const submit = async () => { await dialog.locator('button[type=submit]').click(); };
    // Every screenshot is taken after the page's pictures have loaded (scripts/page-settle.cjs).
    const shot = async (name, p = page, full = false) => { await settle(p); const file = path.join(out, name + '.png'); await p.screenshot({path: file, fullPage: full}); report.screenshots.push(path.basename(file)); };
    // Clicking a tile opens the viewer, whose info column is the page's photo panel.
    const select = async id => { await closeViewer(); await page.locator('#records [data-record-id="' + id + '"]').first().click(); await viewerOpen(page).waitFor(); await page.locator('.detail[data-selected-id="' + id + '"]').waitFor(); await idle(); };
    // Holds every read the page sends (images, "who can see this", view reads) until released, so a
    // control drawn before a change elsewhere is clicked before the page can notice that change.
    const holdReads = async () => { let release; const gate = new Promise(r => { release = r; });
      await page.route('**/api/call', async route => { if (!/\.(update|trash|restore|purge|create|delete|invite|save_item|revoke|respond)$/.test(route.request().postDataJSON().name)) await gate; await route.continue().catch(() => {}); });
      return async () => { release(); await page.waitForTimeout(500); await page.unroute('**/api/call'); }; };
    // The photo's actions are icon buttons over the photo in the viewer (named by aria-label), as on Immich; the rest are in its ⋮ menu.
    const actionBar = () => page.locator('dialog.fs-viewer[open] .fs-vactions');
    const barButton = name => actionBar().getByRole('button', {name, exact: true});
    const moreButton = async name => { await actionBar().locator('.fs-vmore summary').click(); await actionBar().locator('.fs-menu').getByRole('button', {name, exact: true}).click(); };
    const detailButton = name => page.locator('.detail').getByRole('button', {name, exact: true});
    // What a person reads: no record IDs, no null/undefined, no JSON and no wording meant for the
    // Agent (argument names, error codes) anywhere in the visible page, open dialogs included.
    const RAW = /\b(?:it|al|ln|rr|ct|vw|ntf|pl|st|img)-[a-z]*\d[\w-]*|\bundefined\b|\bnull\b|\{"|confirm: true|\b[a-z]+_[a-z_]+\b/;
    // The page spells as the account holder reads it: Honour, Favourite (never the US forms).
    const US = /\b(?:Honor|Honored|Honoring|Favorite|Favorites|Color)\b/;
    const readable = async (p, where) => {
      const text = await p.evaluate(() => document.body.innerText), m = RAW.exec(text), u = US.exec(text);
      check(where + ': only readable text (no IDs, null, JSON or Agent wording)', !m, m && text.slice(Math.max(0, m.index - 80), m.index + 80));
      check(where + ': British spelling on every visible control', !u, u && text.slice(Math.max(0, u.index - 60), u.index + 60));
    };
    // What a dialog really shows: controls that are rendered (computed style and a box), in order.
    // Nothing else may be in it, so a field meant to stay out of sight cannot be there at all.
    const shownFields = async (what, expected) => {
      const info = await dialog.evaluate(d => {
        const vis = n => n.checkVisibility({checkOpacity: true, checkVisibilityCSS: true}) && n.getBoundingClientRect().width > 0 && n.getBoundingClientRect().height > 0;
        const controls = [...d.querySelectorAll('input,select,textarea')];
        return {fields: controls.filter(vis).map(n => n.dataset.field || n.type), unseen: controls.filter(n => !vis(n)).map(n => n.dataset.field || n.type), text: d.innerText};
      });
      check(what + ': the dialog shows exactly ' + expected.join(', ') + ' and holds no unseen field', JSON.stringify(info.fields) === JSON.stringify(expected) && !info.unseen.length, info);
      check(what + ': no field asks for record IDs, an order or a decision', !/\b(?:Add|Remove) ids\b|One value per line|\bDecision\b|\bOrder\b/i.test(info.text), info.text);
      await readable(page, what + ' dialog');
    };

    await page.goto(host.accessUrl); await idle(); await page.locator('#records .fs-tile').first().waitFor();
    await until('first thumbnails', () => page.locator('#records .fs-tile img').count());
    const firstTile = page.locator('#records .fs-tile').first();
    check('Page opens from the access link and shows the photo grid; each tile shows its preview (/previews/<id>.jpg)',
      await firstTile.locator('img').getAttribute('src') === '/previews/' + await firstTile.getAttribute('data-record-id') + '.jpg');
    check('Access token removed from the address bar', !page.url().includes('access='));
    // The viewer shows an item's image file through items.read: the bytes are the catalogued image.
    const catalog = require('../contribution/assets.catalog.json');
    await page.locator('#records [data-record-id="it-2611-0931"]').first().click(); await viewerOpen(page).waitFor();
    const sha = await viewerOpen(page).locator('.fs-stage img[data-sha256]').getAttribute('data-sha256');
    check('Viewer: the picture of an item with an image file is its bytes from items.read (the catalogued image)', catalog.assets.find(a => a.subjects[0].object_id === 'it-2611-0931').integrity.sha256 === sha);
    await closeViewer();
    // The library views are one column: the grid starts with the newest item and no photo panel sits beside it.
    const photos = (await mcp.call('fernshelf.items.search', {limit: 200})).rows.filter(r => r.state === 'active' && !r.archived);
    const gridBox = await page.locator('.workspace > .collection').boundingBox(), shellBox = await page.locator('.app-main').boundingBox();
    check('Photos is one column: the grid starts with the newest item, fills the main area and no photo panel is shown beside it',
      await page.locator('#records .fs-tile').first().getAttribute('data-record-id') === photos[0].id && !(await page.locator('.workspace > .detail').isVisible()) && Math.abs(gridBox.width - shellBox.width) <= 1,
      {first: await page.locator('#records .fs-tile').first().getAttribute('data-record-id'), newest: photos[0].id, gridBox, shellBox});
    const topBox = await page.locator('.toolbar').boundingBox(), railBox = await page.locator('.sidebar').boundingBox();
    check('One top bar spans the window (name, search, account) and the sidebar starts below it',
      topBox.x === 0 && topBox.width >= 1265 && topBox.height >= 64 && topBox.height <= 76 && railBox.y >= topBox.y + topBox.height - 1 && await page.locator('.toolbar .brand').isVisible() && await page.locator('.toolbar .fs-me').isVisible(), {topBox, railBox});
    check('No permanent status line: after loading, the status banner is hidden', !(await page.locator('#status').isVisible()));
    await shot('desktop-photos'); await readable(page, 'Photos');

    // Versions. The page reads its view as one batch at one version and never pairs those values
    // with a newer version: after its own write it reads the whole view again, and a form sends the
    // version of the read that filled it.
    const version = async () => (await mcp.call('fernshelf.account.get')).version;
    const best = 'al-best-2026', caption = async (id, text) => {
      await select(id); await barButton('Edit details').click();
      await dialog.locator('[data-field="patch.caption"]').fill(text); await submit(); await dialog.waitFor({state: 'hidden'}); await idle();
      await until('caption ' + text, async () => (await item(id)).caption === text);
    };
    await nav('Albums'); await page.locator('[data-album-id="' + best + '"]').click(); await idle();
    await nav('Requests'); await nav('Photos');
    const pendingBefore = (await mcp.call('fernshelf.removals.list', {state: 'pending'})).removals.length;
    // (a) Changes from outside (Agent connection and an Infra event), then a write in the page.
    let ov = await version();
    ov = (await mcp.call('fernshelf.albums.update', {id: best, title: 'Best of 2026 (elsewhere)', expected_version: ov, request_id: 'outside-rename-1'})).version;
    assert.equal((await mcp.call('fernshelf.albums.members.invite', {id: best, person_id: 'person-dana', role: 'viewer', expected_version: ov, request_id: 'outside-invite-1'})).status, 'committed');
    const request = {event_id: 'ev-web-410', at: '2026-12-31T09:30:00-08:00', operation: 'fernshelf.removal.requested',
      payload: {removal_id: 'rr-web-1', from_person_id: 'person-sam', item_ids: [(await album(best)).entries[0].id], scope: {type: 'everywhere'}, message: 'Could this one stay private?'}};
    assert.equal((await infra.call('env.apply_event', {expected_version: (await infra.call('env.snapshot')).version, event: request})).status, 'committed');
    await caption('it-2611-0935', 'Edited in the page after changes elsewhere');
    await nav('Albums');
    check('After its own write the page shows an album renamed elsewhere', (await page.locator('[data-album-id="' + best + '"] strong').innerText()) === 'Best of 2026 (elsewhere)');
    check('After its own write the page counts a request that arrived elsewhere', (await page.locator('nav').innerText()).includes('Requests · ' + (pendingBefore + 1) + ' new'));
    await page.locator('[data-album-id="' + best + '"]').click(); await idle();
    check('After its own write the album page shows the new title and the member invited elsewhere',
      await page.locator('.fs-album-meta[data-album-title="Best of 2026 (elsewhere)"]').count() === 1 && (await faces()).includes('Dana'));
    check('An album opens as a page of its own: no sidebar, no top bar, a back button, the title, its date range and count',
      !(await page.locator('.sidebar').isVisible()) && !(await page.locator('.toolbar').isVisible()) && await page.locator('.fs-album-back').isVisible() &&
      /\d+ items?$/.test(await page.locator('.fs-album-meta').innerText()));
    await share();
    check('Share lists the album\'s members and links', (await page.locator('dialog.fs-share .fs-sharing').innerText()).includes('Dana') && (await page.locator('dialog.fs-share').innerText()).includes('LINKS'));
    await dialog.getByRole('button', {name: 'Close'}).click(); await dialog.waitFor({state: 'hidden'});
    // (b) Another change elsewhere, a write in the page, then a form opened before a third change.
    assert.equal((await mcp.call('fernshelf.albums.update', {id: best, title: 'Best of 2026 (second)', expected_version: await version(), request_id: 'outside-rename-2'})).status, 'committed');
    await nav('Photos'); await caption('it-2611-0935', 'Edited in the page again');
    await nav('Albums'); await page.locator('[data-album-id="' + best + '"]').click(); await idle();
    await albumMenu(page, 'Rename');
    await shownFields('Rename album', ['title']);
    check('The Rename form shows the title as it is now', (await dialog.locator('[data-field=title]').inputValue()) === 'Best of 2026 (second)');
    assert.equal((await mcp.call('fernshelf.albums.update', {id: best, title: 'Best of 2026 (third)', expected_version: await version(), request_id: 'outside-rename-3'})).status, 'committed');
    await dialog.locator('[data-field=title]').fill('Renamed in the page'); await submit();
    await dialog.locator('[role=alert][data-code=stale_version]').waitFor();
    check('A form opened before a change elsewhere shows the conflict, and the change elsewhere stays', (await album(best)).title === 'Best of 2026 (third)');
    await shot('desktop-conflict'); await readable(page, 'Conflict');
    await dialog.getByRole('button', {name: 'Cancel'}).click(); await dialog.waitFor({state: 'hidden'});
    await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle();
    check('Refresh shows the change made elsewhere', await page.locator('.fs-album-meta[data-album-title="Best of 2026 (third)"]').count() === 1);
    // The request made for this check is withdrawn again, so later checks start from the seeded requests.
    const withdraw = {event_id: 'ev-web-411', at: '2026-12-31T09:31:00-08:00', operation: 'fernshelf.removal.withdrawn', payload: {removal_id: 'rr-web-1'}};
    assert.equal((await infra.call('env.apply_event', {expected_version: (await infra.call('env.snapshot')).version, event: withdraw})).status, 'committed');
    await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle();

    // W2: a new album through the schema form, with a lost response retried once.
    let dropped = false;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (!dropped && body.name === 'fernshelf.albums.create' && body.arguments.title === 'Browser trip') { dropped = true; await route.fetch(); await route.abort('failed'); }
      else await route.continue();
    });
    expectNetworkError = true;
    await nav('Albums'); await page.getByRole('button', {name: 'New album', exact: true}).click();
    await shownFields('New album', ['title']);
    await dialog.locator('[data-field=title]').fill('Browser trip'); await submit();
    await dialog.locator('[role=alert]').filter({hasText: /connection was interrupted/i}).waitFor();
    check('A lost response leaves the form open with the error', await dialog.count() === 1);
    await submit(); await dialog.waitFor({state: 'hidden'}); await idle();
    expectNetworkError = false; await page.unroute('**/api/call');
    const albums = (await mcp.call('fernshelf.albums.list')).albums.filter(a => a.title === 'Browser trip');
    check('Retry of the unchanged form commits one album (same request ID)', albums.length === 1, albums.length);
    const trip = albums[0].id;
    await page.locator('.fs-album-meta[data-album-title="Browser trip"]').waitFor();
    check('After creating, the page opens the new album', true);

    check('Album page: Select, Add items, Share and More are icon buttons named by their labels, as Immich\'s album bar', await page.evaluate(() => {
      const bar = document.querySelector('.fs-album-bar'); const named = l => [...bar.querySelectorAll('button,summary')].find(b => b.getAttribute('aria-label') === l);
      return ['Back', 'Add items', 'Share', 'More album actions', 'Refresh'].every(l => { const b = named(l); return b && b.querySelector('svg') && !b.textContent.trim(); }); }));
    // Add items through the picker.
    await page.getByRole('button', {name: 'Add items', exact: true}).click();
    const picks = dialog.locator('[data-pick-id]');
    const chosenIds = [await picks.nth(0).getAttribute('data-pick-id'), await picks.nth(2).getAttribute('data-pick-id')];
    await picks.nth(0).click(); await picks.nth(2).click(); await submit(); await dialog.waitFor({state: 'hidden'});
    await until('album items', async () => (await album(trip)).entries.length === 2);
    check('Add items: albums.update add_ids committed in order', JSON.stringify((await album(trip)).entries.map(e => e.id)) === JSON.stringify(chosenIds));
    await idle();
    check('A confirmation is a toast over the page, not a banner in it', await page.evaluate(() => { const st = document.querySelector('#status'); return !st.classList.contains('fs-show') || getComputedStyle(st).position === 'fixed'; }));
    check('Every tile of the album is one kind of element (the same tag and first class)', await page.evaluate(() => new Set([...document.querySelectorAll('#records .fs-day-tiles > *')].map(n => n.tagName + '.' + n.classList[0])).size === 1));
    await page.locator('.fs-album-back').click(); await idle();
    check('No confirmation is left over after moving to another view', await page.evaluate(() => !document.querySelector('#status').classList.contains('fs-show')));
    await page.locator('[data-album-id="' + trip + '"]').first().click(); await idle();

    // Reorder and remove from the album through the photo panel.
    await select(chosenIds[0]);
    await detailButton('Move later').click();
    await until('reordered', async () => (await album(trip)).entries[0].id === chosenIds[1]);
    check('Move later: albums.update order', true);
    await idle(); await closeViewer();

    // W3: invite, link, revoke, each from the Share dialog; the form opens over the album page.
    await share(); await dialog.getByRole('button', {name: 'Invite', exact: true}).click();
    await shownFields('Invite', ['person_id', 'role']);
    await dialog.locator('select[data-field=person_id]').selectOption('person-iris');
    await dialog.locator('select[data-field=role]').selectOption('contributor'); await submit(); await dialog.waitFor({state: 'hidden'});
    await until('invite', async () => (await album(trip)).members.some(m => m.person_id === 'person-iris' && m.status === 'invited' && m.role === 'contributor'));
    check('Invite: Iris invited as contributor', true); await idle();
    await share(); await dialog.getByRole('button', {name: 'Create link', exact: true}).click();
    await shownFields('Create link', ['expires_at']); await submit(); await dialog.waitFor({state: 'hidden'});
    const link = await until('link', async () => (await album(trip)).links.find(l => l.state === 'active'));
    check('Create link: an active link without expiry', link.expires_at === null);
    await idle();
    await share(); await page.locator('.fs-sharing').getByRole('button', {name: 'Revoke', exact: true}).click();
    await dialog.getByRole('button', {name: 'Revoke link'}).click(); await dialog.waitFor({state: 'hidden'});
    await until('revoked', async () => (await album(trip)).links.find(l => l.id === link.id).state === 'revoked');
    check('Revoke link: link revoked', true); await idle();
    await share(); await dialog.getByRole('button', {name: 'Create link', exact: true}).click();
    await dialog.getByRole('button', {name: 'in 7 days'}).click(); await submit(); await dialog.waitFor({state: 'hidden'});
    const asOf = (await mcp.call('fernshelf.storage.summary')).storage.as_of;
    const preset = await until('preset link', async () => (await album(trip)).links.find(l => l.state === 'active'));
    check('Create link: the "in 7 days" preset sets the expiry seven days after the library\'s time', Date.parse(preset.expires_at) === Date.parse(asOf) + 7 * 864e5, {expires: preset.expires_at, asOf});
    await idle();
    await share(); await page.locator('.fs-sharing').getByRole('button', {name: 'Revoke', exact: true}).click();
    await dialog.getByRole('button', {name: 'Revoke link'}).click(); await dialog.waitFor({state: 'hidden'}); await idle();
    await shot('desktop-album'); await readable(page, 'Album page');

    // Photo panel: favourite, caption (hostile text), people, trash and restore.
    await nav('Photos'); await select('it-2611-0931');
    await barButton('Favourite').click();
    // The confirmation shows for about five seconds once the view is read again; it is in the viewer, over the picture.
    await page.locator('#status.fs-show', {hasText: 'Changes saved.'}).waitFor();
    check('After a write the page shows a confirmation banner', await viewerOpen(page).locator('#status').isVisible());
    await until('favourite', async () => (await item('it-2611-0931')).favorite === true);
    check('Favourite: items.update favorite', true); await idle();
    await barButton('Edit details').click();
    await shownFields('Edit details', ['patch.caption', 'patch.favorite', 'patch.archived', 'patch.taken_at']);
    await dialog.locator('[data-field="patch.caption"]').fill(HOSTILE); await submit(); await dialog.waitFor({state: 'hidden'});
    await until('caption', async () => (await item('it-2611-0931')).caption === HOSTILE);
    await idle();
    check('Hostile caption is stored as text and shown as text, never executed',
      (await page.locator('.detail h2').innerText()) === HOSTILE && !(await page.evaluate(() => window.injected)) && await page.locator('.detail h2 img').count() === 0);
    const before = (await item('it-2611-0931')).people;
    const label = (await mcp.call('fernshelf.account.get')).labels.find(l => !before.includes(l.id));
    await page.locator('.detail select[aria-label="Add a person"]').selectOption(label.id);
    await until('person added', async () => (await item('it-2611-0931')).people.includes(label.id));
    check('People: add a label (items.update add_people)', true); await idle();
    await page.locator('.detail').getByRole('button', {name: 'Remove ' + label.name}).click();
    await until('person removed', async () => !(await item('it-2611-0931')).people.includes(label.id));
    check('People: remove a label (items.update remove_people)', true); await idle();
    await page.locator('.detail .fs-history summary').click();
    await shot('desktop-photo-detail'); await readable(page, 'Photo panel with its history');

    // Stack cover on another stack.
    await select('it-2611-0942');
    const stack = (await item('it-2611-0942')).stack;
    await page.locator('.detail .fs-versions').getByRole('button', {name: 'Make cover'}).first().click();
    await until('cover', async () => (await item('it-2611-0942')).stack.cover_id !== stack.cover_id);
    check('Make cover: the stack cover changes', true); await idle();
    // The grid now shows the stack by its new cover: open it from there.
    const newCover = (await item('it-2611-0942')).stack.cover_id;
    await select(newCover);
    const strip = viewerOpen(page).locator('.fs-strip .fs-strip-thumb');
    check('Viewer: a stack shows its versions as a strip of small thumbnails, the one shown framed', await strip.count() === stack.versions.length &&
      (await strip.first().boundingBox()).width < 100 && await viewerOpen(page).locator('.fs-strip [aria-pressed=true]').getAttribute('data-version-id') === newCover);
    const otherVersion = stack.versions.find(v => v.id !== newCover).id;
    await viewerOpen(page).locator('.fs-strip [data-version-id="' + otherVersion + '"]').click(); await page.locator('.detail[data-selected-id="' + otherVersion + '"]').waitFor(); await idle();
    check('Viewer: choosing a version in the strip opens it', await viewerOpen(page).locator('.fs-strip [aria-pressed=true]').getAttribute('data-version-id') === otherVersion);

    // The viewer: previous and next through the grid's order with the arrow keys, Info hides and shows
    // the panel, Esc closes. A plain button in the viewer drawn before a change elsewhere is refused.
    await nav('Photos');
    const order = await page.locator('#records .fs-tile').evaluateAll(n => n.map(x => x.dataset.recordId));
    await select(order[1]);
    await page.keyboard.press('ArrowRight'); await page.locator('.detail[data-selected-id="' + order[2] + '"]').waitFor(); await idle();
    await page.keyboard.press('ArrowLeft'); await page.locator('.detail[data-selected-id="' + order[1] + '"]').waitFor(); await idle();
    check('Viewer: the arrow keys move to the next and previous item of the grid', true);
    await viewerOpen(page).getByRole('button', {name: 'Next'}).click(); await page.locator('.detail[data-selected-id="' + order[2] + '"]').waitFor(); await idle();
    check('Viewer: the Next button moves on', true);
    { const f = await fittedBox(page); check('Viewer: the picture element has the photo\'s aspect ratio, fills the area in one direction and is centred', f.ratio && f.fills && f.centred, f); }
    await viewerOpen(page).getByRole('button', {name: 'Info'}).click();
    check('Viewer: Info hides the panel', !(await page.locator('.detail').isVisible()));
    await shot('desktop-viewer'); await viewerOpen(page).getByRole('button', {name: 'Info'}).click();
    check('Viewer: Info shows the panel again', await page.locator('.detail').isVisible());
    const vItem = await item(order[2]);
    let free = await holdReads();
    assert.equal((await mcp.call('fernshelf.items.update', {id: order[3], patch: {caption: 'Changed while the viewer was open'}, expected_version: await version(), request_id: 'outside-viewer-1'})).status, 'committed');
    await barButton(vItem.favorite ? 'Unfavourite' : 'Favourite').click();
    await page.locator('#status[data-error=true]', {hasText: 'Something changed in the library'}).waitFor();
    check('Viewer: a button drawn before a change elsewhere is refused (stale_version) and nothing is written', (await item(order[2])).favorite === vItem.favorite);
    await free();
    await page.keyboard.press('Escape'); await viewerOpen(page).waitFor({state: 'detached'});
    check('Viewer: Esc closes it; the panel returns to the page, where it is not shown beside the one-column grid', await page.locator('.workspace > .detail').count() === 1 && !(await page.locator('.workspace > .detail').isVisible()));
    await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle();

    // The viewer's toolbar, as Immich's: every action is an icon button over the photo, named by aria-label with a
    // tooltip, and each one is clicked here and confirmed by an MCP read (pg: the page, label: the window width).
    const toolbarRound = async (pg, label, ids) => {
      const pIdle = () => pg.locator('#app[aria-busy=false]').waitFor(), dlg = pg.locator('dialog.fs-dialog[open]');
      const open = async id => { if (await viewerOpen(pg).count()) { await viewerOpen(pg).locator('.fs-back').click(); await viewerOpen(pg).waitFor({state: 'detached'}); }
        await pg.locator('#records [data-record-id="' + id + '"]').first().click(); await viewerOpen(pg).waitFor(); await pg.locator('.detail[data-selected-id="' + id + '"]').waitFor({state: 'attached'}); await pIdle(); };
      const bar = () => viewerOpen(pg).locator('.fs-vactions'), b = name => bar().getByRole('button', {name, exact: true});
      const [id, id2] = ids;
      await open(id);
      const names = await bar().locator('button, summary').evaluateAll(n => n.filter(x => !x.closest('.fs-menu')).map(x => x.getAttribute('aria-label') + '|' + x.title + '|' + (x.textContent.trim() ? 'text' : 'icon')));
      check(label + ': the viewer\'s actions are icon buttons over the photo (Add to album, Info, Favourite, Edit details, Move to trash, More), each named with a tooltip',
        JSON.stringify(names) === JSON.stringify(['Add to album|Add to album|icon', 'Info|Info|icon', 'Favourite|Favourite|icon', 'Edit details|Edit details|icon', 'Move to trash|Move to trash|icon', 'More actions|More|icon']), names);
      check(label + ': the info panel does not repeat the toolbar\'s actions', await pg.locator('.detail .fs-photo > .fs-actions button').count() === 0);
      check(label + ': the toolbar sits over the photo, inside the window', await bar().evaluate(e => { const r = e.getBoundingClientRect(), m = e.closest('.fs-vmain').getBoundingClientRect(); return r.top >= 0 && r.left >= m.left - 1 && r.right <= m.right + 1; }));
      await b('Favourite').click(); await until(label + ' favourite', async () => (await item(id)).favorite === true); await pIdle(); await b('Unfavourite').waitFor();
      check(label + ': toolbar Favourite favourites the photo (items.get favorite true) and turns into Unfavourite', await b('Unfavourite').getAttribute('aria-pressed') === 'true');
      await b('Unfavourite').click(); await until(label + ' unfavourite', async () => (await item(id)).favorite === false); await pIdle(); await b('Favourite').waitFor();
      check(label + ': toolbar Unfavourite takes it back (items.get favorite false)', true);
      const caption = 'Captioned from the toolbar at ' + label;
      await b('Edit details').click(); await dlg.locator('[data-field="patch.caption"]').fill(caption); await dlg.locator('button[type=submit]').click(); await dlg.waitFor({state: 'hidden'});
      await until(label + ' caption', async () => (await item(id)).caption === caption); await pIdle();
      check(label + ': toolbar Edit details saves the caption (items.get caption)', true);
      await b('Add to album').click(); await dlg.getByRole('button', {name: /Browser trip/}).first().click();
      await dlg.waitFor({state: 'hidden'}); await pg.locator('#status.fs-show', {hasText: 'Album updated.'}).waitFor(); await pIdle();
      await until(label + ' added', async () => (await album(trip)).entries.some(e => e.id === id));
      check(label + ': toolbar Add to album adds the photo (albums.get entries)', true);
      // Info shows and hides the panel; on a phone the open panel covers the toolbar, as Immich's does, and its ✕ closes it.
      const shown = await pg.locator('.detail').isVisible();
      if (shown) { await b('Info').click(); check(label + ': toolbar Info hides the info panel', !(await pg.locator('.detail').isVisible()) && await b('Info').getAttribute('aria-pressed') === 'false'); }
      await b('Info').click();
      check(label + ': toolbar Info shows the info panel', await pg.locator('.detail').isVisible() && await viewerOpen(pg).locator('.fs-info-toggle').getAttribute('aria-pressed') === 'true');
      if (!shown) { await viewerOpen(pg).getByRole('button', {name: 'Hide the panel'}).click(); check(label + ': the panel\'s ✕ hides it and the toolbar is back', !(await pg.locator('.detail').isVisible()) && await b('Info').isVisible()); }
      check(label + ': the ⋮ menu is closed until asked for', !(await bar().locator('.fs-vmore').evaluate(d => d.open)) && !(await bar().locator('.fs-menu').isVisible()));
      await pIdle(); await bar().locator('.fs-vmore summary').click();
      check(label + ': ⋮ opens a menu with the remaining action (Archive)', await bar().locator('.fs-menu').isVisible() && JSON.stringify(await bar().locator('.fs-menu button').allInnerTexts()) === '["Archive"]');
      await bar().locator('.fs-menu').getByRole('button', {name: 'Archive', exact: true}).click();
      await until(label + ' archived', async () => (await item(id)).archived === true); await pIdle();
      check(label + ': ⋮ Archive archives the photo (items.get archived true)', true);
      await open(id2);
      await b('Move to trash').click(); await until(label + ' trashed', async () => (await item(id2)).state === 'trashed'); await pIdle();
      check(label + ': toolbar Move to trash trashes the photo (items.get state trashed)', true);
      if (await viewerOpen(pg).count()) { await viewerOpen(pg).locator('.fs-back').click(); await viewerOpen(pg).waitFor({state: 'detached'}); }
    };
    const toolbarIds = async (n, skip) => { const busy = new Set([...(await mcp.call('fernshelf.removals.list')).removals.flatMap(r => r.item_ids), 'it-2611-0931', 'it-2611-0934', 'it-2611-0942', 'it-2611-0935', 'it-2611-0943', ...chosenIds]);
      return (await mcp.call('fernshelf.items.search', {limit: 200})).rows.filter(r => r.state === 'active' && !r.archived && !r.favorite && !busy.has(r.id) && r.kind !== 'video' && !r.stack).slice(skip, skip + n).map(r => r.id); };
    await nav('Photos'); await toolbarRound(page, '1280 px', await toolbarIds(2, 40));
    await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle();

    // Bulk actions in Photos: favourite and archive several items, one call per item, each with the
    // version the previous call returned; and the same bulk drawn before a change elsewhere.
    const reserved = new Set([...(await mcp.call('fernshelf.removals.list')).removals.flatMap(r => r.item_ids), 'it-2611-0931', 'it-2611-0934', 'it-2611-0942', 'it-2611-0935', 'it-2611-0943', ...chosenIds]);
    const rows = (await mcp.call('fernshelf.items.search', {limit: 200})).rows.filter(r => r.state === 'active' && !r.archived && !r.favorite && !reserved.has(r.id));
    const pair = rows.slice(5, 7).map(r => r.id);
    const tick = async id => { await page.locator('#records [data-record-id="' + id + '"]').hover(); await page.locator('#records [data-record-id="' + id + '"] .fs-check').click(); };
    for (const id of pair) await tick(id);
    check('Ticking the circles of two tiles starts selecting: "2 selected"', (await page.locator('.fs-bulk strong').innerText()) === '2 selected');
    await page.locator('.fs-bulk').getByRole('button', {name: 'Favourite', exact: true}).click();
    await until('bulk favourite', async () => (await Promise.all(pair.map(item))).every(i => i.favorite)); await idle();
    check('Bulk favourite: both items favourited', true);
    for (const id of pair) await tick(id);
    await page.locator('.fs-bulk').getByRole('button', {name: 'Archive', exact: true}).click();
    await until('bulk archive', async () => (await Promise.all(pair.map(item))).every(i => i.archived)); await idle();
    check('Bulk archive: both items archived and gone from Photos', await page.locator('#records [data-record-id="' + pair[0] + '"]').count() === 0);
    await nav('Archive');
    for (const id of pair) await tick(id);
    await page.locator('.fs-bulk').getByRole('button', {name: 'Unarchive', exact: true}).click();
    await until('bulk unarchive', async () => (await Promise.all(pair.map(item))).every(i => !i.archived)); await idle();
    check('Bulk unarchive from the Archive view', true);
    await nav('Photos');
    const pair2 = rows.slice(8, 10).map(r => r.id);
    for (const id of pair2) await tick(id);
    free = await holdReads();
    assert.equal((await mcp.call('fernshelf.items.update', {id: rows[11].id, patch: {caption: 'Changed during a selection'}, expected_version: await version(), request_id: 'outside-bulk-1'})).status, 'committed');
    await page.locator('.fs-bulk').getByRole('button', {name: 'Favourite', exact: true}).click();
    await page.locator('#status[data-error=true]', {hasText: 'Something changed in the library'}).waitFor();
    check('Bulk favourite drawn before a change elsewhere is refused and nothing is written', (await Promise.all(pair2.map(item))).every(i => !i.favorite));
    await free(); await idle();

    // Search filters: a person chosen in the Filters panel is the App's label_id filter.
    await page.getByRole('button', {name: 'Search filters'}).click();
    await dialog.locator('select[data-filter=label_id]').selectOption('pl-dana'); await submit(); await dialog.waitFor({state: 'hidden'}); await idle();
    const danaRows = (await mcp.call('fernshelf.items.search', {label_id: 'pl-dana', limit: 200})).rows.filter(r => r.state === 'active' && !r.archived).map(r => r.id);
    const shownIds = await page.locator('#records .fs-tile').evaluateAll(n => n.map(x => x.dataset.recordId));
    check('Filters: Person shows exactly the items items.search returns for that label, with a removable chip', JSON.stringify(shownIds) === JSON.stringify(danaRows) &&
      (await page.locator('.fs-filter-chip').innerText()).includes('Person: Dana'), {shownIds, danaRows});
    await shot('desktop-search-filter'); await readable(page, 'Filtered search');
    await page.locator('.fs-chips').getByRole('button', {name: 'Clear all'}).click(); await idle();
    // A place chosen in the same panel is the App's place filter.
    await page.getByRole('button', {name: 'Search filters'}).click();
    await dialog.locator('select[data-filter=place]').selectOption('Kenmore, Washington'); await submit(); await dialog.waitFor({state: 'hidden'}); await idle();
    const placeRows = (await mcp.call('fernshelf.items.search', {place: 'Kenmore, Washington', limit: 200})).rows.filter(r => r.state === 'active' && !r.archived).map(r => r.id);
    const placeShown = await page.locator('#records .fs-tile').evaluateAll(n => n.map(x => x.dataset.recordId));
    check('Filters: Place shows exactly the items items.search returns for that place, with a removable chip', JSON.stringify(placeShown) === JSON.stringify(placeRows) &&
      (await page.locator('.fs-filter-chip').innerText()).includes('Place: Kenmore, Washington'), {placeShown, placeRows});
    await page.locator('.fs-chips').getByRole('button', {name: 'Clear all'}).click(); await idle();

    // Trash: ordered by when items were moved there, each tile with its days left.
    await nav('Trash');
    const trashRows = (await mcp.call('fernshelf.items.search', {state: 'trashed', limit: 200})).rows.sort((a, b) => Date.parse(b.trashed_at) - Date.parse(a.trashed_at));
    const trashShown = await page.locator('#records .fs-tile').evaluateAll(n => n.map(x => [x.dataset.recordId, x.querySelector('.fs-corner')?.innerText || '']));
    check('Trash: newest deletion first, each tile labelled with its days left', JSON.stringify(trashShown.map(x => x[0])) === JSON.stringify(trashRows.map(r => r.id)) &&
      trashShown.every(([id, t]) => t === (trashRows.find(r => r.id === id).days_left === 1 ? '1 day' : trashRows.find(r => r.id === id).days_left + ' days')), trashShown);
    check('Trash: the banner states the retention rule', /deleted for good 30 days after/.test(await page.locator('.fs-banner').innerText()));

    // Storage: a duplicate copy opens the Duplicates page on its group, the items with the same content
    // side by side; Move to trash there, then the same comparison drawn before a change elsewhere.
    await nav('Storage');
    const dupIds = await page.locator('#records .fs-day-tiles').last().locator('.fs-tile').evaluateAll(n => n.map(x => x.dataset.recordId));
    const firstCopy = dupIds[0], copies = page.locator('#records .fs-compare-copy');
    await page.locator('#records .fs-day-tiles').last().locator('[data-record-id="' + firstCopy + '"]').click(); await idle(); await copies.nth(1).waitFor();
    check('Duplicates: a copy opens its group on a page of its own, the copies side by side, with previous and next through the groups',
      await page.locator('nav button[aria-current=page]').innerText().then(t => t.includes('Duplicates')) && await copies.count() >= 2 && (await page.locator('.fs-pager span').innerText()) === '1 / ' + dupIds.length,
      {copies: await copies.count(), pager: await page.locator('.fs-pager span').innerText(), groups: dupIds.length});
    await shot('desktop-compare'); await readable(page, 'Duplicates');
    await copies.first().getByRole('button', {name: 'Move to trash'}).click();
    await until('copy trashed', async () => (await item(firstCopy)).state === 'trashed'); await idle();
    check('Compare copies: Move to trash on one copy trashes it (items.trash)', true);
    await copies.nth(1).waitFor();
    const nowFirst = dupIds[1];
    check('Duplicates: after the write the page shows the next group (' + (dupIds.length - 1) + ' left)', (await page.locator('.fs-pager span').innerText()) === '1 / ' + (dupIds.length - 1));
    free = await holdReads();
    assert.equal((await mcp.call('fernshelf.items.update', {id: rows[12].id, patch: {caption: 'Changed during a comparison'}, expected_version: await version(), request_id: 'outside-compare-1'})).status, 'committed');
    await copies.first().getByRole('button', {name: 'Move to trash'}).click();
    await page.locator('#status[data-error=true]', {hasText: 'Something changed in the library'}).waitFor();
    check('Compare copies drawn before a change elsewhere: Move to trash is refused and nothing is trashed', (await item(nowFirst)).state === 'active' && (await mcp.call('fernshelf.items.search', {state: 'trashed', limit: 200})).rows.filter(r => dupIds.includes(r.id)).length === 1);
    await free();
    await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle();

    // W5: trash and restore one item; bulk trash and delete forever.
    await nav('Photos'); await select('it-2611-0931');
    await barButton('Move to trash').click();
    await until('trashed', async () => (await item('it-2611-0931')).state === 'trashed');
    check('Move to trash: item trashed', true); await idle();
    await nav('Trash'); await select('it-2611-0931');
    check('Trashed item shows when it will be deleted for good', /Deleted for good on/.test(await page.locator('.detail .fs-warning').innerText()));
    await detailButton('Restore').click();
    await until('restored', async () => (await item('it-2611-0931')).state === 'active');
    check('Restore: item back in its albums', (await album('al-reunion-2026')).entries.some(e => e.id === 'it-2611-0931')); await idle();
    await nav('Photos');
    await page.getByRole('button', {name: 'Select', exact: true}).click(); await idle();
    const tiles = page.locator('#records .fs-tile');
    // Two items that no removal request names and that later steps do not use.
    const keep = new Set([...(await mcp.call('fernshelf.removals.list')).removals.flatMap(r => r.item_ids), 'it-2611-0931', 'it-2611-0934', 'it-2611-0942', ...chosenIds]);
    const bulk = (await tiles.evaluateAll(n => n.map(x => x.dataset.recordId))).filter(id => !keep.has(id)).slice(0, 2);
    for (const id of bulk) await page.locator('#records [data-record-id="' + id + '"]').click();
    check('Select mode counts the chosen items', (await page.locator('.fs-bulk strong').innerText()) === '2 selected');
    await page.locator('.fs-bulk').getByRole('button', {name: 'Move to trash'}).click();
    await until('bulk trashed', async () => (await Promise.all(bulk.map(item))).every(i => i.state === 'trashed'));
    check('Bulk move to trash: items.trash with 2 IDs', true); await idle();
    await nav('Trash');
    await page.getByRole('button', {name: 'Select', exact: true}).click(); await idle();
    for (const id of bulk) await page.locator('#records [data-record-id="' + id + '"]').click();
    await page.locator('.fs-bulk').getByRole('button', {name: 'Delete forever'}).click();
    await dialog.getByRole('button', {name: 'Delete forever'}).click();
    const freed = page.locator('dialog.fs-dialog[open]', {hasText: 'freed'}); await freed.waitFor();
    await until('purged', async () => (await Promise.all(bulk.map(item))).every(i => i.state === 'purged'));
    check('Delete forever: items.purge with confirm, and the freed space is shown', true);
    await freed.getByRole('button', {name: 'Close'}).click(); await dialog.waitFor({state: 'hidden'}); await idle();

    // W4: honour one request (result listed), decline the other.
    await nav('Requests');
    const pending = (await mcp.call('fernshelf.removals.list', {state: 'pending'})).removals;
    const albumScoped = pending.find(r => r.scope.type === 'album'), other = pending.find(r => r !== albumScoped);
    await select(albumScoped.item_ids[0]);
    await page.locator('.detail .fs-exposure .fs-surface').first().waitFor();
    const scopedTitle = (await mcp.call('fernshelf.albums.get', {id: albumScoped.scope.album_id})).album.title;
    check('Before answering, the photo panel shows where the item is visible (exposure.get)', (await page.locator('.detail .fs-exposure').innerText()).includes(scopedTitle));
    await closeViewer();
    await page.locator('[data-request-id="' + albumScoped.id + '"]').getByRole('button', {name: 'Honour…'}).click();
    await shownFields('Honour', ['note']);
    await dialog.locator('[data-field=note]').fill('Taken out of the album.'); await submit();
    await page.locator('dialog.fs-dialog[open] h2', {hasText: 'Request honoured'}).waitFor();
    check('Honour shows what was taken down and what was already seen', /Taken down/i.test(await page.locator('dialog.fs-dialog[open]').innerText()));
    await shot('desktop-request-result'); await readable(page, 'Honour result');
    await page.locator('dialog.fs-dialog[open]').getByRole('button', {name: 'Close'}).click();
    const honored = (await mcp.call('fernshelf.removals.list', {state: 'honored'})).removals.find(r => r.id === albumScoped.id);
    check('Honour: request honoured with the note', honored?.answers.at(-1).note === 'Taken out of the album.'); await idle();
    await page.locator('[data-request-id="' + other.id + '"]').getByRole('button', {name: 'Decline…'}).click();
    await shownFields('Decline', ['note']); await submit(); await dialog.waitFor({state: 'hidden'});
    await until('declined', async () => (await mcp.call('fernshelf.removals.list', {state: 'declined'})).removals.some(r => r.id === other.id));
    check('Decline: request declined', true); await idle();
    // Showing an honoured item again is accepted, with a warning naming the requester.
    await select(albumScoped.item_ids[0]);
    await barButton('Add to album').click();
    await dialog.getByRole('button', {name: /Browser trip/}).first().click();
    const warned = page.locator('dialog.fs-dialog[open]', {hasText: /Shown again to people who asked for removal/i}); await warned.waitFor();
    check('Re-sharing an honoured item shows the removal_honored warning', (await warned.innerText()).includes(albumScoped.from.display_name.split(' ')[0]) &&
      (await album(trip)).entries.some(e => e.id === albumScoped.item_ids[0]));
    await shot('desktop-warning'); await readable(page, 'Re-share warning');
    await warned.getByRole('button', {name: 'Close'}).click(); await idle();

    // W3 on a seeded shared album: role change, saving a contribution, a refused delete.
    await nav('Albums'); await page.locator('[data-album-id="al-reunion-2026"]').click(); await idle();
    await share(); await page.locator('.fs-person', {hasText: 'Kofi Darrow'}).getByRole('button', {name: 'Change role'}).click();
    await shownFields('Change role', ['role']);
    await dialog.locator('select[data-field=role]').selectOption('contributor'); await submit(); await dialog.waitFor({state: 'hidden'});
    await until('role', async () => (await album('al-reunion-2026')).members.find(m => m.person_id === 'person-kofi').role === 'contributor');
    check('Change role: Kofi is a contributor', true); await idle();
    const savedBefore = (await mcp.call('fernshelf.items.search', {source: 'saved_from_share'})).total;
    await page.locator('[data-contribution-id]').first().click();
    await dialog.locator('.fs-exposure .muted, .fs-exposure p').first().waitFor();
    await dialog.getByRole('button', {name: 'Save to my library'}).click(); await dialog.waitFor({state: 'hidden'});
    await until('saved', async () => (await mcp.call('fernshelf.items.search', {source: 'saved_from_share'})).total === savedBefore + 1);
    check('Save to my library: albums.save_item', true); await idle();
    await albumMenu(page, 'Delete album');
    await dialog.getByRole('button', {name: 'Delete album'}).click();
    const refusal = dialog.locator('.form-error[data-code=confirm_required]'); await refusal.waitFor();
    check('A refused delete (confirm_required) says what to do and changes nothing',
      /still shared\. Tick “Also end access”/.test(await refusal.innerText()) && (await album('al-reunion-2026')).deleted_at === null);
    await shot('desktop-refusal'); await readable(page, 'Refused delete');
    await dialog.getByRole('button', {name: 'Cancel'}).click();

    // A stale form.
    await nav('Photos'); await select('it-2611-0934');
    // The form is drawn once its own read has answered; the change elsewhere comes after that.
    await barButton('Edit details').click(); await dialog.locator('[data-field="patch.caption"]').waitFor();
    const v = (await infra.call('env.snapshot')).version;
    assert.equal((await mcp.call('fernshelf.items.update', {id: 'it-2611-0934', patch: {caption: 'Edited elsewhere'}, expected_version: v, request_id: 'outside-1'})).status, 'committed');
    await dialog.locator('[data-field="patch.caption"]').fill('Edited in the page'); await submit();
    await dialog.locator('[role=alert][data-code=stale_version]').waitFor();
    check('A stale form shows the conflict and keeps the other change', (await item('it-2611-0934')).caption === 'Edited elsewhere');
    await dialog.getByRole('button', {name: 'Cancel'}).click();

    // A scenario event from Infra, then Refresh.
    const event = JSON.parse(fs.readFileSync(path.join(pkg, 'examples/scenario.json'), 'utf8'));
    const applied = await infra.call('env.apply_event', {expected_version: (await infra.call('env.snapshot')).version, event});
    assert.equal(applied.status, 'committed', JSON.stringify(applied));
    await nav('Requests');
    await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle();
    await page.locator('[data-request-id="' + event.payload.removal_id + '"]').waitFor();
    check('Refresh shows a removal request that arrived as an event', (await page.locator('nav').innerText()).includes('Requests · 1 new'));

    // Reload keeps committed state and the open view.
    await page.reload(); await idle();
    await page.locator('[data-request-id="' + event.payload.removal_id + '"]').waitFor();
    // Trashing the stack's cover and restoring it made a newer burst frame the cover, so the item
    // is opened from its album rather than from the Photos grid.
    await nav('Albums'); await page.locator('[data-album-id="al-reunion-2026"]').click(); await idle(); await select('it-2611-0931');
    check('Reload: committed caption and favourite are read back', (await page.locator('.detail h2').innerText()) === HOSTILE && (await barButton('Unfavourite').count()) === 1);
    check('No JavaScript errors on the desktop page', errors.length === 0, errors);
    check('Every non-200 business answer was Core\'s lock during an outside commit (' + answers.length + ')', answers.every(a => a.status === 400 && /locked/i.test(a.body)), answers);

    // Phone width.
    const phone = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
    const p = await phone.newPage(); p.setDefaultTimeout(45000);
    p.on('pageerror', e => errors.push('phone pageerror: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push('phone console: ' + m.text()); });
    await p.goto(host.accessUrl); await p.locator('#app[aria-busy=false]').waitFor(); await p.locator('#records .fs-tile').first().waitFor();
    const overflow = async () => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const bar = await p.locator('.toolbar').boundingBox();
    check('390 px: one top bar with the menu, search and account, no inner scroll box for the grid', bar.height <= 64 && await p.locator('.fs-menu-button').isVisible() &&
      await p.evaluate(() => getComputedStyle(document.querySelector('#records')).overflowY) === 'visible', bar);
    await p.locator('.fs-menu-button').click(); await p.locator('.sidebar nav').waitFor(); await p.waitForTimeout(500);
    const cut = await p.locator('nav button').evaluateAll(ns => ns.filter(n => { const r = n.getBoundingClientRect(); return r.left < 0 || r.right > window.innerWidth || n.scrollWidth > n.clientWidth; }).map(n => n.innerText));
    check('390 px: the menu drawer shows every navigation entry whole', cut.length === 0, cut);
    await shot('phone-drawer', p); await p.locator('.fs-scrim').click({position: {x: 370, y: 400}});
    for (const view of ['Photos', 'Albums', 'Requests', 'Storage', 'Trash']) {
      await navIn(p, view);
      await p.waitForTimeout(300);
      check('390 px: ' + view + ' has no horizontal page overflow', await overflow() <= 0, await overflow());
      await shot('phone-' + view.toLowerCase(), p); await readable(p, '390 px ' + view);
    }
    await navIn(p, 'Photos');
    const cutHeads = await p.locator('#records .fs-day-head span').evaluateAll(ns => ns.filter(n => n.scrollWidth > n.clientWidth + 1).map(n => n.textContent));
    check('390 px: no day heading is cut off (each short day is as wide as its date)', cutHeads.length === 0, cutHeads);
    check('Day headings carry the date alone, as Immich\'s (no place line under them)', await p.locator('#records .fs-day-head small').count() === 0);
    const phoneId = await p.locator('#records .fs-tile').nth(3).getAttribute('data-record-id');
    await p.locator('#records .fs-tile').nth(3).click(); await viewerOpen(p).waitFor(); await p.locator('.detail[data-selected-id="' + phoneId + '"]').waitFor({state: 'attached'});
    check('390 px: tapping a photo opens the full-screen viewer', await viewerOpen(p).locator('.fs-stage .fs-media').isVisible());
    { const f = await fittedBox(p); check('390 px: the viewer\'s picture element has the photo\'s aspect ratio, fitted and centred', f.ratio && f.fills && f.centred, f); }
    await viewerOpen(p).getByRole('button', {name: 'Info'}).click();
    check('390 px: Info opens the photo panel as a 360 px column at the right, the photo fitted to its left', await p.locator('.detail .fs-photo h2').isVisible() &&
      await p.evaluate(() => { const d = document.querySelector('dialog.fs-viewer .detail').getBoundingClientRect(), s = document.querySelector('dialog.fs-viewer .fs-stage').getBoundingClientRect(); return Math.round(d.width) === 360 && Math.round(d.right) === innerWidth && s.right <= d.left + 1; }));
    check('390 px: the "Info" heading is part of the panel (no bar of its own) and scrolls with it', await p.evaluate(() => { const h = document.querySelector('dialog.fs-viewer .fs-info-head'), cs = getComputedStyle(h);
      return cs.position === 'static' && cs.boxShadow === 'none' && cs.backgroundColor === 'rgba(0, 0, 0, 0)'; }));
    check('390 px: no top bar under the viewer', !(await p.locator('.toolbar').isVisible()));
    await shot('phone-photo-detail', p, true);
    await navIn(p, 'Photos'); await toolbarRound(p, '390 px', await toolbarIds(2, 60));
    await navIn(p, 'Albums'); await p.locator('[data-album-id="al-reunion-2026"]').click(); await p.locator('#app[aria-busy=false]').waitFor();
    check('390 px: album page has no horizontal page overflow', await overflow() <= 0);
    check('390 px: the album page has no top bar, only its own back button', !(await p.locator('.toolbar').isVisible()) && await p.locator('.fs-album-back').isVisible());
    await shot('phone-album', p, true); await readable(p, '390 px album page');
    await phone.close();
    for (const view of ['Albums', 'Sharing', 'Requests', 'Storage', 'Activity', 'Trash']) {
      await nav(view); await page.waitForTimeout(2500); await shot('desktop-' + view.toLowerCase()); await readable(page, '1280 px ' + view);
    }
    // Older notices are folded under "Earlier"; opening it shows them.
    await nav('Activity'); await page.locator('.fs-earlier summary').click();
    check('Activity: notices older than 90 days open from "Earlier"', await page.locator('.fs-earlier .notice').count() > 0); await readable(page, 'Activity with earlier notices');
    check('1280 px: no horizontal page overflow', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
    await context.close();

    // Dialogs on a fresh run. A confirmation or chooser sends the version of the view it was drawn
    // from. When a later read shows that something changed elsewhere, the page reads the view again
    // behind the open dialog; confirming then shows the conflict and changes nothing.
    const drun = 'browser-dialogs', dh = await start({app: 'fernshelf', registry, run: drun, stateDir, profile: 'sandbox'}); hosts.push(dh);
    const dm = patient(await open('agent', drun)), di = patient(await open('infra', drun));
    const dalbum = async id => (await dm.call('fernshelf.albums.get', {id})).album, dversion = async () => (await di.call('env.snapshot')).version;
    const dc = await browser.newContext({viewport: {width: 1280, height: 900}}), q = await dc.newPage(); q.setDefaultTimeout(45000);
    q.on('pageerror', e => errors.push('dialogs pageerror: ' + e.message));
    q.on('console', m => { if (m.type() === 'error' && !/status of 400/.test(m.text())) errors.push('dialogs console: ' + m.text()); });
    const sent = []; q.on('request', r => { if (r.url().endsWith('/api/call')) sent.push(r.postDataJSON()); });
    // A held read: the next "who can see this" read waits in the browser until released, so it is
    // answered after the change made elsewhere.
    let hold = null;
    await q.route('**/api/call', async route => { if (hold && !hold.taken && route.request().postDataJSON().name === 'fernshelf.exposure.get') { hold.taken = true; await hold.released; } await route.continue(); });
    const holdNext = () => { let release; hold = {taken: false, released: new Promise(r => { release = r; })}; hold.release = release; return hold; };
    const qIdle = () => q.locator('#app[aria-busy=false]').waitFor(), qDialog = q.locator('dialog[open]:not(.fs-viewer)');
    const qNav = label => navIn(q, label);
    const qAlbum = async title => { await qNav('Albums'); await q.locator('.fs-album-card').filter({hasText: title}).click(); await qIdle(); };
    // Open a photo with its exposure read held, then the dialog.
    // Once the read is held, the viewer is closed again when the dialog is opened from the page (album
    // pages, Trash); it stays open when the dialog is opened from the photo's info panel, which is the viewer's.
    const holdingPhoto = async (id, inViewer = false) => { const h = holdNext(); await closeViewer(q); await q.locator('#records [data-record-id="' + id + '"]').first().click(); await q.locator('.detail[data-selected-id="' + id + '"]').waitFor({state: 'attached'}); await until('held read', () => h.taken); if (!inViewer) await closeViewer(q); return h; };
    // Release the held read and wait until the page has read its whole view again behind the dialog.
    const behind = async (h, what, shows) => {
      const n = sent.length; h.release();
      await until('view read again behind the dialog', () => sent.slice(n).some(b => b.name === 'fernshelf.account.get')); await qIdle();
      await until(what, shows);
      check(what + ' while the dialog stays open', await qDialog.count() === 1);
    };
    const staleOnConfirm = async (what, unchanged) => {
      await qDialog.locator('.form-error[data-code=stale_version]').waitFor();
      check(what + ': confirming shows the conflict and nothing is written', await unchanged());
      await qDialog.getByRole('button', {name: /^(Cancel|Close)$/}).click(); await qDialog.waitFor({state: 'hidden'}); await qIdle();
    };
    // Delete album, drawn for an album nobody sees, at phone width; a link and a joined member are
    // added elsewhere, then a held read is answered and the page reads its view again.
    await q.setViewportSize({width: 390, height: 500});
    await q.goto(dh.accessUrl); await qIdle(); await q.locator('#records .fs-tile').first().waitFor();
    await qAlbum('Birds and blossom');
    const hp = await holdingPhoto((await dalbum('al-pip')).entries[0].id);
    await albumMenu(q, 'Delete album');
    check('Delete album on an album nobody sees asks for no extra confirmation', await qDialog.locator('input[type=checkbox]').count() === 0);
    let dv = (await dm.call('fernshelf.links.create', {id: 'al-pip', expected_version: await dversion(), request_id: 'dialog-g-link'})).version;
    dv = (await dm.call('fernshelf.albums.members.invite', {id: 'al-pip', person_id: 'person-kofi', role: 'viewer', expected_version: dv, request_id: 'dialog-g-invite'})).version;
    assert.equal((await di.call('env.apply_event', {expected_version: await dversion(), event: {event_id: 'ev-web-g', at: '2026-12-31T09:30:00-08:00', operation: 'fernshelf.member.changed', payload: {album_id: 'al-pip', person_id: 'person-kofi', change: 'join'}}})).status, 'committed');
    await behind(hp, 'Delete album: the album page behind the dialog was read again and lists the member who joined elsewhere', async () => /Kofi Darrow, \w+, Joined/.test(await faces(q)));
    await qDialog.getByRole('button', {name: 'Delete album'}).click();
    await staleOnConfirm('Delete album drawn before a link and a member were added elsewhere', async () => { const a = await dalbum('al-pip'); return a.deleted_at === null && a.links.some(l => l.state === 'active') && a.members.some(m => m.person_id === 'person-kofi' && m.status === 'joined'); });
    await q.setViewportSize({width: 1280, height: 900});

    // Delete album with the box ticked; Kofi is invited and joins elsewhere, then a held read is answered.
    await qAlbum('Winter visit');
    let h = await holdingPhoto((await dalbum('al-winter-visit')).entries[1].id);
    await albumMenu(q, 'Delete album');
    check('Delete album is drawn with no joined member', /0 joined members and 1 active link/.test(await qDialog.innerText()));
    await qDialog.locator('input[type=checkbox]').check();
    assert.equal((await dm.call('fernshelf.albums.members.invite', {id: 'al-winter-visit', person_id: 'person-kofi', role: 'viewer', expected_version: await dversion(), request_id: 'dialog-b-invite'})).status, 'committed');
    assert.equal((await di.call('env.apply_event', {expected_version: await dversion(), event: {event_id: 'ev-web-b', at: '2026-12-31T09:31:00-08:00', operation: 'fernshelf.member.changed', payload: {album_id: 'al-winter-visit', person_id: 'person-kofi', change: 'join'}}})).status, 'committed');
    await behind(h, 'Delete album: the album page behind the dialog lists Kofi as joined', async () => /Kofi Darrow, \w+, Joined/.test(await faces(q)));
    await qDialog.getByRole('button', {name: 'Delete album'}).click();
    await staleOnConfirm('Delete album drawn before a member joined elsewhere', async () => { const a = await dalbum('al-winter-visit'); return a.deleted_at === null && a.links.some(l => l.state === 'active') && a.members.some(m => m.person_id === 'person-kofi' && m.status === 'joined'); });

    // Remove member, drawn before Kofi's role changes elsewhere.
    await qAlbum('Reunion 2026');
    h = await holdingPhoto((await dalbum('al-reunion-2026')).entries[0].id);
    await share(q); await q.locator('.fs-sharing .fs-person', {hasText: 'Kofi Darrow'}).getByRole('button', {name: 'Remove'}).click();
    check('Remove member: the confirmation replaces the Share dialog over the album page', await q.locator('dialog.fs-share[open]').count() === 0 && await qDialog.count() === 1);
    assert.equal((await dm.call('fernshelf.albums.members.update', {id: 'al-reunion-2026', person_id: 'person-kofi', role: 'contributor', expected_version: await dversion(), request_id: 'dialog-remove-role'})).status, 'committed');
    await behind(h, 'Remove member: the album page behind the dialog shows the new role', async () => (await faces(q)).includes('Kofi Darrow, Contributor'));
    await qDialog.getByRole('button', {name: 'Remove member'}).click();
    await staleOnConfirm('Remove member drawn before a change elsewhere', async () => (await dalbum('al-reunion-2026')).members.some(m => m.person_id === 'person-kofi' && m.status === 'joined'));

    // Revoke, drawn before the album is renamed elsewhere.
    h = await holdingPhoto((await dalbum('al-reunion-2026')).entries[0].id);
    await share(q); await q.locator('.fs-sharing').getByRole('button', {name: 'Revoke', exact: true}).click();
    assert.equal((await dm.call('fernshelf.albums.update', {id: 'al-reunion-2026', title: 'Reunion 2026 (renamed elsewhere)', expected_version: await dversion(), request_id: 'dialog-revoke-rename'})).status, 'committed');
    await behind(h, 'Revoke: the album page behind the dialog shows the new title', async () => await q.locator('.fs-album-meta[data-album-title="Reunion 2026 (renamed elsewhere)"]').count() === 1);
    await qDialog.getByRole('button', {name: 'Revoke link'}).click();
    await staleOnConfirm('Revoke drawn before a change elsewhere', async () => (await dalbum('al-reunion-2026')).links.some(l => l.id === 'ln-0012' && l.state === 'active'));
    // The Share dialog keeps the version of the view it was drawn from: the view is read again behind
    // it after a change elsewhere, and Remove, opened from it afterwards, is still refused.
    h = await holdingPhoto((await dalbum('al-reunion-2026')).entries[0].id);
    await share(q);
    assert.equal((await dm.call('fernshelf.albums.update', {id: 'al-reunion-2026', title: 'Reunion 2026 (renamed again)', expected_version: await dversion(), request_id: 'dialog-share-rename'})).status, 'committed');
    await behind(h, 'Share: the album page behind the Share dialog shows the new title', async () => await q.locator('.fs-album-meta[data-album-title="Reunion 2026 (renamed again)"]').count() === 1);
    await q.locator('.fs-sharing .fs-person', {hasText: 'Ruth Fenwick'}).getByRole('button', {name: 'Remove'}).click();
    await qDialog.getByRole('button', {name: 'Remove member'}).click();
    await staleOnConfirm('Remove member opened from a Share dialog drawn before a change elsewhere', async () => (await dalbum('al-reunion-2026')).members.some(m => m.person_id === 'person-ruth' && m.status === 'joined'));

    // Add to album (the chooser), drawn before the chosen album changes elsewhere.
    await qNav('Photos');
    const bestIds = new Set((await dalbum('al-best-2026')).entries.map(e => e.id));
    const loose = (await q.locator('#records .fs-tile').evaluateAll(n => n.map(x => x.dataset.recordId))).find(id => !bestIds.has(id));
    h = await holdingPhoto(loose, true);
    await q.locator('dialog.fs-viewer[open] .fs-vactions').getByRole('button', {name: 'Add to album', exact: true}).click();
    assert.equal((await dm.call('fernshelf.albums.update', {id: 'al-best-2026', title: 'Best of 2026 (renamed elsewhere)', expected_version: await dversion(), request_id: 'dialog-choose-rename'})).status, 'committed');
    await behind(h, 'Add to album: the view behind the chooser was read again', async () => true);
    await qDialog.getByRole('button', {name: /Best of 2026/}).first().click();
    await staleOnConfirm('Add to album drawn before the album changed elsewhere', async () => !(await dalbum('al-best-2026')).entries.some(e => e.id === loose));

    // Delete forever, drawn before the item is restored elsewhere.
    await qNav('Trash');
    const binned = await q.locator('#records .fs-tile').first().getAttribute('data-record-id');
    h = await holdingPhoto(binned, true);
    await q.locator('.detail').getByRole('button', {name: 'Delete forever', exact: true}).click();
    assert.equal((await dm.call('fernshelf.items.restore', {ids: [binned], expected_version: await dversion(), request_id: 'dialog-purge-restore'})).status, 'committed');
    await behind(h, 'Delete forever: the trash behind the dialog no longer lists the restored item', async () => await q.locator('#records [data-record-id="' + binned + '"]').count() === 0);
    await qDialog.getByRole('button', {name: 'Delete forever'}).click();
    await staleOnConfirm('Delete forever drawn before the item was restored elsewhere', async () => (await dm.call('fernshelf.items.get', {id: binned})).item.state === 'active');
    // Empty trash, drawn before an item is restored elsewhere; then Restore all.
    await qNav('Trash');
    const binned2 = await q.locator('#records .fs-tile').first().getAttribute('data-record-id');
    h = await holdingPhoto(binned2);
    await q.getByRole('button', {name: 'Empty trash…'}).click();
    assert.equal((await dm.call('fernshelf.items.restore', {ids: [binned2], expected_version: await dversion(), request_id: 'dialog-empty-restore'})).status, 'committed');
    await behind(h, 'Empty trash: the trash behind the dialog no longer lists the restored item', async () => await q.locator('#records [data-record-id="' + binned2 + '"]').count() === 0);
    await qDialog.getByRole('button', {name: 'Empty trash'}).click();
    await staleOnConfirm('Empty trash drawn before an item was restored elsewhere', async () => (await dm.call('fernshelf.items.search', {state: 'trashed'})).total > 0);
    const inTrash = (await dm.call('fernshelf.items.search', {state: 'trashed', limit: 200})).rows.map(r => r.id);
    await q.getByRole('button', {name: 'Restore all'}).click();
    await until('restore all', async () => (await dm.call('fernshelf.items.search', {state: 'trashed'})).total === 0); await qIdle();
    check('Restore all: every item in the trash (' + inTrash.length + ') is restored', (await Promise.all(inTrash.map(id => dm.call('fernshelf.items.get', {id})))).every(r => r.item.state === 'active'));
    await readable(q, 'Dialogs after conflicts');
    await dc.close();

    // Edit details in a browser outside the account's zone (account: America/Los_Angeles). The
    // capture-time hint, the field and the time sent are all the browser's; a capture time later than
    // when the photo was added is refused, and the dialog names that rule with the added time.
    const ZONE = 'Asia/Tokyo', zrun = 'browser-zone', zh = await start({app: 'fernshelf', registry, run: zrun, stateDir, profile: 'sandbox'}); hosts.push(zh);
    const zm = patient(await open('agent', zrun)), zc = await browser.newContext({viewport: {width: 1280, height: 900}, timezoneId: ZONE}), z = await zc.newPage(); z.setDefaultTimeout(45000);
    z.on('pageerror', e => errors.push('zone pageerror: ' + e.message));
    z.on('console', m => { if (m.type() === 'error' && !/status of 400/.test(m.text())) errors.push('zone console: ' + m.text()); });
    // Spaces are compared as plain spaces: ICU versions differ on the space before AM/PM.
    const sp = t => t.replace(/[\s\u202f\u00a0]+/g, ' ');
    const inZone = iso => sp(new Intl.DateTimeFormat('en-US', {timeZone: ZONE, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'}).format(new Date(iso)));
    const wall = iso => { const q = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'}).formatToParts(new Date(iso)).map(x => [x.type, x.value])); return q.year + '-' + q.month + '-' + q.day + 'T' + q.hour + ':' + q.minute; };
    const zIdle = () => z.locator('#app[aria-busy=false]').waitFor(), zDialog = z.locator('dialog[open]:not(.fs-viewer)'), zField = zDialog.locator('[data-field="patch.taken_at"]');
    const zid = 'it-2611-0950', zitem = (await zm.call('fernshelf.items.get', {id: zid})).item;
    const zEdit = async () => { await z.locator('dialog.fs-viewer[open] .fs-vactions').getByRole('button', {name: 'Edit details', exact: true}).click(); await zField.waitFor(); };
    await z.goto(zh.accessUrl); await zIdle(); await z.locator('#records .fs-tile').first().waitFor();
    await z.locator('#records [data-record-id="' + zid + '"]').first().click(); await z.locator('.detail[data-selected-id="' + zid + '"]').waitFor(); await zIdle();
    await zEdit();
    const hint = sp(await zDialog.locator('label.field', {has: z.locator('[data-field="patch.taken_at"]')}).locator('small').innerText()), field = await zField.inputValue();
    check(ZONE + ' browser: the capture-time hint and the field show the same time, in the browser\'s zone',
      hint === 'Currently ' + inZone(zitem.taken_at) + '. In your browser’s local time.' && field === wall(zitem.taken_at), {hint, field, expected: [inZone(zitem.taken_at), wall(zitem.taken_at)]});
    const earlier = new Date(Date.parse(zitem.taken_at) - 2 * 3600e3).toISOString();
    await zField.fill(wall(earlier)); await zDialog.locator('button[type=submit]').click(); await zDialog.waitFor({state: 'hidden'}); await zIdle();
    const corrected = (await zm.call('fernshelf.items.get', {id: zid})).item;
    check(ZONE + ' browser: the corrected capture time is read back from the browser\'s zone (two hours earlier, the same instant to the minute the field holds)', Date.parse(corrected.taken_at) === Math.floor(Date.parse(earlier) / 60000) * 60000, {sent: wall(earlier), stored: corrected.taken_at});
    await zEdit();
    await zField.fill(wall(new Date(Date.parse(zitem.added_at) + 86400e3).toISOString())); await zDialog.locator('button[type=submit]').click();
    const zRefusal = zDialog.locator('.form-error[data-code=invalid_arguments]'); await zRefusal.waitFor();
    const said = sp(await zRefusal.innerText());
    check(ZONE + ' browser: a capture time later than when the photo was added is refused with that rule and the added time, and nothing changes',
      said === 'Corrected capture time must not be later than when the photo was added, ' + inZone(zitem.added_at) + ' (your browser’s local time).' &&
      (await zm.call('fernshelf.items.get', {id: zid})).item.taken_at === corrected.taken_at, said);
    await z.screenshot({path: path.join(out, 'zone-capture-time-refused.png')}); report.screenshots.push('zone-capture-time-refused.png');
    await readable(z, 'Capture time refused');
    await zDialog.getByRole('button', {name: 'Cancel'}).click(); await zDialog.waitFor({state: 'hidden'});
    await zc.close();

    // Pictures on every view, at 1280 x 900 and 390 x 844, on a fresh run of the reference library:
    // after the page has loaded (scrolled through, every picture complete), every picture box holds a
    // decoded picture, and no request for a preview failed.
    const prun = 'browser-pictures', ph = await start({app: 'fernshelf', registry, run: prun, stateDir, profile: 'sandbox'}); hosts.push(ph);
    const pm = patient(await open('agent', prun));
    const noFile = (await pm.call('fernshelf.items.search', {limit: 200})).rows.find(x => x.kind === 'photo' && !x.has_file && !x.stack_id);
    const stackCover = (await pm.call('fernshelf.items.search', {limit: 200})).rows.find(x => x.stack_id && !x.has_file);
    const video = (await pm.call('fernshelf.items.search', {kind: 'video', limit: 50})).rows[0];
    for (const [label, viewport, extra] of [['1280 px', {width: 1280, height: 900}, {}], ['390 px', {width: 390, height: 844}, {isMobile: true, hasTouch: true}]]) {
      const pc = await browser.newContext({viewport, ...extra}), v = await pc.newPage(); v.setDefaultTimeout(45000);
      const badPreviews = [];
      v.on('requestfailed', rq => { if (rq.url().includes('/previews/')) badPreviews.push(rq.url()); });
      v.on('response', rs => { if (rs.url().includes('/previews/') && rs.status() !== 200) badPreviews.push(rs.status() + ' ' + rs.url()); });
      v.on('pageerror', e => errors.push(label + ' pictures pageerror: ' + e.message));
      v.on('console', m => { if (m.type() === 'error' && !/status of 400/.test(m.text())) errors.push(label + ' pictures console: ' + m.text()); });
      await v.goto(ph.accessUrl); await v.locator('#app[aria-busy=false]').waitFor(); await v.locator('#records .fs-tile').first().waitFor();
      const vdialog = v.locator('dialog.fs-dialog[open]');
      // `none`: a view that shows no picture box at all (text rows only) is allowed to have none.
      const pictures = async (what, name, {none = false} = {}) => {
        // A view drawn in two steps (the Duplicates page reads its copies after the view) is counted once it shows a picture box.
        const r = await settle(v, {minTiles: none ? 0 : 1});
        check(label + ' ' + what + ': every picture box shows a decoded picture (' + r.decoded + ' of ' + r.tiles + ') and no preview request failed',
          (r.tiles > 0 || none) && r.decoded === r.tiles && r.failed === 0 && badPreviews.length === 0, {r, badPreviews});
        // The justified rows: no tile is drawn larger than the picture file behind it, and no photo
        // narrower than 3:1 takes a whole row by itself (wide photos share their row, as Immich's do).
        const rows = await v.evaluate(() => {
          const out = {tiles: 0, enlarged: [], lone: []};
          for (const box of document.querySelectorAll('.fs-day-tiles')) {
            const tiles = [...box.children].filter(t => t.classList.contains('fs-tile') && t.getBoundingClientRect().width > 0), lines = new Map();
            for (const t of tiles) {
              const r = t.getBoundingClientRect(), im = t.querySelector('img');
              out.tiles++;
              if (im && im.naturalWidth && (r.width > im.naturalWidth + 1 || r.height > im.naturalHeight + 1)) out.enlarged.push([t.dataset.recordId, Math.round(r.width), Math.round(r.height), im.naturalWidth, im.naturalHeight]);
              const k = Math.round(r.top); lines.set(k, [...(lines.get(k) || []), t]);
            }
            for (const line of lines.values()) if (line.length === 1) {
              const t = line[0], im = t.querySelector('img'), r = t.getBoundingClientRect();
              const column = (box.closest('.fs-days') || box).clientWidth;
              if (r.width >= 0.9 * column && !(im && im.naturalWidth / im.naturalHeight >= 3)) out.lone.push([t.dataset.recordId, Math.round(r.width), column]);
            }
          }
          return out;
        });
        if (rows.tiles) check(label + ' ' + what + ': no tile larger than its picture, and no photo narrower than 3:1 alone in a full-width row (' + rows.tiles + ' tiles)', !rows.enlarged.length && !rows.lone.length, rows);
        report.pictures = report.pictures || [];
        report.pictures.push({viewport: label, view: what, tiles: r.tiles, decoded: r.decoded, failed: r.failed + badPreviews.length});
        const file = path.join(out, 'pictures-' + (label.startsWith('390') ? 'phone' : 'desktop') + '-' + name + '.png');
        await v.screenshot({path: file, fullPage: !(await v.locator('dialog[open]').count())}); report.screenshots.push(path.basename(file));
      };
      for (const view of ['Photos', 'Favourites', 'Archive', 'Albums', 'Requests', 'Storage', 'Duplicates', 'Trash', 'Activity'])
        { await navIn(v, view); await pictures(view, view.toLowerCase(), {none: view === 'Activity'}); }
      await navIn(v, 'Sharing'); await pictures('Sharing (albums and members)', 'sharing');
      await v.getByRole('button', {name: 'Shared links', exact: true}).click(); await v.locator('#app[aria-busy=false]').waitFor();
      await pictures('Shared links', 'shared-links', {none: true});
      await v.getByRole('button', {name: 'Albums and members', exact: true}).click(); await v.locator('#app[aria-busy=false]').waitFor();
      // Search results.
      const box = v.locator('.toolbar input[type=search]');
      await navIn(v, 'Photos'); await box.fill('river'); await v.waitForTimeout(700); await v.locator('#app[aria-busy=false]').waitFor();
      await v.locator('#records .fs-tile').first().waitFor(); await pictures('Search results', 'search');
      await box.fill(''); await v.waitForTimeout(700); await v.locator('#app[aria-busy=false]').waitFor();
      // The viewer: an item without an image file shows its preview at its natural size, never enlarged.
      await v.locator('#records [data-record-id="' + noFile.id + '"]').first().click(); await viewerOpen(v).waitFor(); await v.locator('#app[aria-busy=false]').waitFor();
      await pictures('Viewer (item without an image file)', 'viewer-preview');
      const stageImg = await viewerOpen(v).locator('.fs-stage img').evaluate(n => ({src: n.getAttribute('src'), nw: n.naturalWidth, nh: n.naturalHeight, w: n.getBoundingClientRect().width, h: n.getBoundingClientRect().height}));
      check(label + ' Viewer: an item without an image file shows its preview, at no more than its natural size', stageImg.src === '/previews/' + noFile.id + '.jpg' && stageImg.w <= stageImg.nw + 0.5 && stageImg.h <= stageImg.nh + 0.5, stageImg);
      await closeViewer(v);
      // A stack's strip of versions.
      await v.locator('#records [data-record-id="' + stackCover.id + '"]').first().click(); await viewerOpen(v).waitFor(); await v.locator('#app[aria-busy=false]').waitFor();
      await viewerOpen(v).locator('.fs-strip .fs-strip-thumb').first().waitFor({state: 'attached'});
      await pictures('Viewer with the stack strip', 'viewer-stack');
      await closeViewer(v);
      // A video: its cover still, and the duration and play mark on its tile.
      await navIn(v, 'Photos');
      const vt = v.locator('#records [data-record-id="' + video.id + '"]').first();
      // items.search rows carry no duration, so the tile has the play mark; the viewer's details give the duration.
      if (await vt.count()) check(label + ' a video tile shows its cover picture with the play icon', await vt.locator('img').count() === 1 && await vt.locator('.fs-corner .fs-badge.video svg').count() === 1, await vt.locator('.fs-corner').innerHTML());
      // Add to album from a selection: the chooser with album covers.
      if (label === '1280 px') {
        const t0 = v.locator('#records .fs-tile').first();
        await t0.hover(); await t0.locator('.fs-check').click(); await v.locator('.fs-bulk').getByRole('button', {name: 'Add to album', exact: true}).click(); await vdialog.waitFor();
        await pictures('Add to album chooser (dialog)', 'add-to-album');
        await v.keyboard.press('Escape'); await vdialog.waitFor({state: 'hidden'});
        await v.reload(); await v.locator('#app[aria-busy=false]').waitFor();
      }
      // An album page with members' contributions, its Add items picker and a contribution's dialog.
      await navIn(v, 'Albums'); await v.locator('[data-album-id="al-reunion-2026"]').click(); await v.locator('#app[aria-busy=false]').waitFor();
      await v.locator('.fs-album-meta[data-album-title="Reunion 2026"]').waitFor(); await pictures('Album page (Reunion 2026, with contributions)', 'album');
      await v.getByRole('button', {name: 'Add items', exact: true}).click(); await vdialog.waitFor(); await vdialog.locator('[data-pick-id]').first().waitFor();
      await pictures('Add items picker (dialog)', 'add-items');
      await v.keyboard.press('Escape'); await vdialog.waitFor({state: 'hidden'});
      await v.locator('[data-contribution-id]').first().click(); await vdialog.waitFor();
      await pictures('Contribution (dialog)', 'contribution');
      await v.keyboard.press('Escape'); await vdialog.waitFor({state: 'hidden'});
      await share(v); await pictures('Share dialog over the album page', 'share', {none: true});
      await pc.close();
    }

    // Restricted profile on a fresh run: no write controls, reads and images still work.
    const restricted = await start({app: 'fernshelf', registry, run: 'browser-restricted', stateDir, profile: 'scenario'}); hosts.push(restricted);
    const rc = await browser.newContext({viewport: {width: 1280, height: 900}}), r = await rc.newPage(); r.setDefaultTimeout(45000);
    r.on('pageerror', e => errors.push('restricted pageerror: ' + e.message));
    await r.goto(restricted.accessUrl); await r.locator('#app[aria-busy=false]').waitFor(); await r.locator('.detail[data-selected-id]').waitFor({state: 'attached'});
    await until('restricted thumbnails', () => r.locator('#records .fs-tile img').count());
    const rId = await r.locator('#records .fs-tile img').first().evaluate(n => n.closest('.fs-tile').dataset.recordId);
    await r.locator('#records [data-record-id="' + rId + '"]').first().click(); await viewerOpen(r).waitFor(); await r.locator('.detail[data-selected-id="' + rId + '"] .fs-photo h3').first().waitFor(); await r.locator('#app[aria-busy=false]').waitFor();
    const writes = ['New album', 'Edit details', 'Add to album', 'Move to trash', 'Archive', 'Favourite', 'More actions', 'Select', 'Make cover'];
    const present = []; for (const name of writes) if (await r.getByRole('button', {name, exact: true}).count()) present.push(name);
    check('Restricted profile: no write controls in the viewer and its info panel', present.length === 0 && await r.locator('.detail .fs-photo').isVisible(), present);
    check('Restricted profile: no people editor', await r.locator('.detail select[aria-label="Add a person"]').count() === 0);
    await closeViewer(r);
    await r.locator('nav button').filter({hasText: 'Requests'}).first().click(); await r.locator('#app[aria-busy=false]').waitFor();
    check('Restricted profile: requests are readable but cannot be answered', await r.locator('[data-request-id]').count() > 0 && await r.getByRole('button', {name: 'Honour…'}).count() === 0);
    await r.locator('nav button').filter({hasText: 'Albums'}).first().click(); await r.locator('[data-album-id="al-reunion-2026"]').click(); await r.locator('#app[aria-busy=false]').waitFor();
    await r.locator('.fs-album-meta[data-album-title="Reunion 2026"]').waitFor(); await share(r); await r.locator('.fs-sharing .fs-person').first().waitFor();
    check('Restricted profile: album page without Invite, Create link, Revoke or Delete', await r.getByRole('button', {name: /^(Invite|Create link|Revoke|Delete album|Add items|Rename|Change role|Remove)$/}).count() === 0);
    await r.waitForTimeout(1500); await r.screenshot({path: path.join(out, 'restricted-album.png')}); report.screenshots.push('restricted-album.png');
    const denied = await r.evaluate(async () => { const s = await (await fetch('/session')).json(); const res = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': s.csrf}, body: JSON.stringify({name: 'fernshelf.albums.create', arguments: {title: 'x', expected_version: {epoch: 1, revision: 0}, request_id: 'forced-1'}})}); return res.status; });
    check('Restricted profile: a forced write from the page is refused by the Host', denied === 403);
    // Every view has its own address: reload, back, forward and a direct visit return the same view.
    await r.keyboard.press('Escape'); await r.locator('dialog.fs-dialog[open]').waitFor({state: 'detached'}).catch(() => {});
    const hash = () => r.evaluate(() => location.hash), section = () => r.evaluate(() => document.body.dataset.section);
    check('Routes: an album page has its own address', await hash() === '#/albums/al-reunion-2026');
    await r.reload(); await r.locator('#app[aria-busy=false]').waitFor(); await r.locator('.fs-album-meta[data-album-title="Reunion 2026"]').waitFor();
    check('Routes: reload returns the same album page', await hash() === '#/albums/al-reunion-2026');
    await r.goBack(); await r.locator('#app[aria-busy=false]').waitFor(); await until('back to Albums', async () => await section() === 'albums');
    check('Routes: back returns to Albums', await hash() === '#/albums');
    await r.goForward(); await r.locator('.fs-album-meta[data-album-title="Reunion 2026"]').waitFor();
    check('Routes: forward returns to the album page', await hash() === '#/albums/al-reunion-2026');
    await r.goto(restricted.accessUrl.split('#')[0] + '#/trash'); await r.locator('#app[aria-busy=false]').waitFor(); await until('trash view', async () => await section() === 'trash');
    check('Routes: a direct visit opens that view', await r.locator('nav button[aria-current=page]').filter({hasText: 'Trash'}).count() === 1);
    await r.goto(restricted.accessUrl.split('#')[0] + '#/photos'); await r.locator('#app[aria-busy=false]').waitFor(); await r.locator('#records .fs-tile').first().waitFor();
    const routeId = await r.locator('#records .fs-tile').first().getAttribute('data-record-id');
    await r.locator('#records .fs-tile').first().click(); await viewerOpen(r).waitFor();
    check('Routes: an open photo has its own address', await hash() === '#/photos/' + routeId);
    await r.goBack(); await viewerOpen(r).waitFor({state: 'detached'});
    check('Routes: back closes the viewer', await hash() === '#/photos');
    await r.goto(restricted.accessUrl.split('#')[0] + '#/photos/' + routeId); await viewerOpen(r).waitFor(); await r.locator('.detail[data-selected-id="' + routeId + '"]').waitFor({state: 'attached'});
    check('Routes: a direct visit to a photo opens it in the viewer', true);
    await rc.close();
    check('No JavaScript errors anywhere', errors.length === 0, errors);
    report.passed = true;
  } finally {
    fs.writeFileSync(path.join(out, 'web-browser-report.json'), JSON.stringify(report, null, 2) + '\n');
    for (const c of clients) await c.close().catch(() => {});
    await browser.close();
    for (const h of hosts) await h.close().catch(() => {});
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
  console.log(report.checks.length + ' checks passed; report and ' + report.screenshots.length + ' screenshots in ' + out);
})().catch(e => { console.error(e); process.exitCode = 1; });
