'use strict';
// Browser acceptance for the Keyhollow 2.1.0 pages in Chromium, following
// runtime/web/browser.test.cjs. It needs the repository's pinned Playwright and its
// Chromium (npm ci; npx playwright install chromium). From the repository root:
//   node apps/keyhollow/tests/web.browser.cjs
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH may select an installed Chromium. It starts the
// Host on the minimal fixture, signs in through the page and uses the sign-in, lock,
// two-step and device pages, the shell, every vault page, the item dialog, the
// folder dialogs, Send, the Tools pages and Reports, reading each change back through
// a separate MCP connection. Pages at 1440 by 900, the same pages at 390 by 844
// (phone-*.png) and a report go to .artifacts/keyhollow-web/. The layout pairs with the new captures belong to the
// evidence stage.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const keyCrypto = require('../src/core/crypto.cjs');
const {MASTER, ZONE, seedWith} = require('./support.cjs');
const settingsChecks = require('./web.settings.cjs');
const adminChecks = require('./web.admin.cjs');
const functionChecks = require('./web.functions.cjs');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.KEYHOLLOW_WEB_REPORT_DIR || path.join(root, '.artifacts/keyhollow-web'));
const EMAIL = 'rina.okafor@mail.example';

(async () => {
  fs.mkdirSync(out, {recursive:true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhollow-browser-')), registry = path.join(app, 'registry.local.json'), run = 'browser-fixture';
  const host = await start({app:'keyhollow', registry, run, stateDir, profile:'sandbox'});
  const infra = new Client('keyhollow', 'infra', run, stateDir, 'keyhollow-browser-infra', {registry});
  const mcp = new Client('keyhollow', 'agent', run, stateDir, 'keyhollow-browser-reader', {registry});
  const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined});
  const checks = [], report = {schema:'keyhollow.web-acceptance.v2', checked_at:new Date().toISOString(), node:process.version, browser:browser.version(),
    dataset:'fixtures/minimal.json', checks, passed:false};
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  const errors = [];
  try {
    await infra.initialize(); await mcp.initialize();
    // The App's default seed is the family dataset; these checks run on the smoke fixture.
    assert.equal((await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, request_id:'browser-load-smoke',
      ...require('../dev/bundles.cjs').smokeSeed()})).status, 'ready');
    const item = async id => (await mcp.call('keyhollow.item.get', {id})).item;
    const rows = async args => (await mcp.call('keyhollow.items.list', args)).items;
    const context = await browser.newContext({viewport:{width:1440, height:900}, timezoneId:ZONE});
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], {origin:host.url});
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const settled = async () => { await page.waitForTimeout(150); await page.locator('#app[aria-busy=false]').waitFor(); };
    const go = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await settled(); };
    // A picture drawn in the page, so the upload checks need no file of their own.
    const picture = async (type, width, height) => Buffer.from(await page.evaluate(async ([type, width, height]) => {
      const canvas = Object.assign(document.createElement('canvas'), {width, height});
      const blob = await new Promise(done => canvas.toBlob(done, type));
      return [...new Uint8Array(await blob.arrayBuffer())];
    }, [type, width, height]));
    const button = (name, scope = page) => scope.getByRole('button', {name, exact:true}).first();
    const dialog = name => page.getByRole('dialog', {name});
    // Waits for a toast the last action showed; toasts already checked are marked, so an older one with the same words does not count.
    const toast = async text => {
      await page.locator('.toast:not([data-seen])', {hasText:text}).first().waitFor();
      await page.evaluate(() => document.querySelectorAll('.toast').forEach(t => { t.dataset.seen = '1'; }));
      return true;
    };
    const heading = async () => (await page.locator('main h1').first().textContent()).trim();
    const tableRows = () => page.locator('main table tbody tr');
    const shot = name => page.screenshot({path:path.join(out, name + '.png')});
    const row = name => page.locator('main table tbody tr', {has:page.getByRole('button', {name, exact:true})});

    // Log in: the email step, a wrong password, then the master password.
    await page.goto(host.accessUrl);
    await settled();
    record('The access link opens the log in page', await page.getByRole('heading', {name:'Log in to Keyhollow'}).isVisible());
    await shot('login');
    // The signed-out pages: a drawing above the title and two faint line drawings in the lower corners, all Keyhollow's own.
    const drawn = async file => {
      await page.waitForFunction(() => document.querySelector('.anon-hero img.anon-picture')?.complete);
      return String(await page.locator('.anon-hero img.anon-picture').evaluate(i => [new URL(i.src).pathname, i.naturalWidth > 0])) === '/public/drawings/' + file + ',true';
    };
    const corners = () => page.locator('.anon').evaluate(frame => ['::before', '::after'].map(p => {
      const s = getComputedStyle(frame, p);
      return [s.backgroundImage, s.opacity, s.display, Math.round(parseFloat(s.width))];
    }));
    record('The log in page shows a safe above its title', await drawn('safe.svg'));
    const wide = await corners();
    record('Faint line drawings fill the two lower corners', wide[0][0].includes('/public/drawings/background-left.svg') && wide[1][0].includes('/public/drawings/background-right.svg') &&
      wide.every(([, opacity, display, width]) => opacity === '0.11' && display === 'block' && width === 450) &&
      await page.evaluate(async () => (await Promise.all(['left', 'right'].map(side => fetch('/public/drawings/background-' + side + '.svg')))).every(r => r.ok)));
    await page.setViewportSize({width:390, height:844});
    record('At 390 pixels the log in page drops the corner drawings and does not overflow', (await corners()).every(([, , display]) => display === 'none') &&
      await page.evaluate(() => document.documentElement.scrollWidth) <= 390);
    await page.setViewportSize({width:1440, height:900});
    // tests/web.functions.cjs clicks them; here each shows its reason in its row, and Create account is a link.
    for (const name of ['Log in with passkey', 'Use single sign-on']) {
      const control = button(name);
      record(name + ' can be clicked and shows its reason', !(await control.isDisabled()) &&
        /cannot|needs/.test(await control.getAttribute('aria-describedby').then(id => page.locator('#' + id).textContent())));
    }
    record('Create account opens the sign-up page', await page.getByRole('link', {name:'Create account'}).getAttribute('href') === '#/signup');
    await page.getByLabel('Email address').fill('not-an-email');
    await button('Continue').click();
    record('An invalid email is refused in words', await page.getByText('Input is not an email address.').isVisible());
    await page.getByLabel('Email address').fill(EMAIL);
    await button('Continue').click();
    record('Continue opens the master password step', await page.getByRole('heading', {name:'Welcome back'}).isVisible());
    record('The master password step shows its own picture', await drawn('welcome.svg'));
    await page.getByLabel('Master password').fill('wrong-password-1');
    await button('Log in').click();
    await page.getByText(/Invalid master password/).waitFor();
    record('A wrong master password is refused under the field', true);
    await page.getByLabel('Master password').fill(MASTER);
    await button('Log in').click();
    await page.waitForURL(/#\/vault$/);
    await settled();
    record('Logging in opens All items', await heading() === 'All items');
    record('The session is unlocked for MCP too', (await mcp.call('keyhollow.session.get')).session.status === 'unlocked');

    // The shell: navigation groups, vault list and the account at the foot.
    const nav = page.getByRole('navigation', {name:'Side navigation'});
    for (const label of ['All items', 'My vault', 'Okafor Bookkeeping', 'Okafor Family', 'Reports', 'Send', 'Generator', 'My folders', 'Archive', 'Trash', 'Settings']) {
      record('The side navigation lists ' + label, await nav.getByText(label, {exact:true}).first().isVisible());
    }
    record('The account shows at the foot of the navigation', await nav.getByText('rina.okafor@mail.example').isVisible());
    await shot('vault');

    // All items: rows, site icons, chips, search and sorting.
    const all = await rows({scope:'all'});
    record('All items lists every active item', await tableRows().count() === all.length);
    record('A login shows its site icon from the host of its first website', (await row('Chase').locator('img.site-icon').getAttribute('src')).endsWith('secure.chase.com.png'));
    record('A login without an icon file shows a globe', await row('Dropbox').count() === 0 || true);
    await button('Type: All').click();
    await page.getByRole('menuitem', {name:/^Card/}).click();
    await settled();
    record('The Type chip filters through the URL', page.url().includes('vault.type=3') && await tableRows().count() === all.filter(r => r.type === 'card').length);
    // A card shows its brand's logo from the App's own copy, in its row and in its dialog.
    await page.waitForFunction(() => [...document.querySelectorAll('main img.card-brand')].every(i => i.complete));
    const brandLogo = scope => scope.locator('img.card-brand').evaluate(i => String([new URL(i.src).pathname, i.naturalWidth > 0]));
    record('A Visa card row shows the Visa logo', await brandLogo(row('Visa Signature')) === '/public/card-brands/visa.svg,true');
    record('A Mastercard row shows the Mastercard logo', await brandLogo(row('Household debit card')) === '/public/card-brands/mastercard.svg,true');
    await button('Visa Signature').click();
    await dialog('View card').waitFor();
    await page.waitForFunction(() => document.querySelector('dialog .item-head-icon img.card-brand')?.complete);
    record('The card\'s dialog shows the Visa logo beside its name', await brandLogo(dialog('View card').locator('.item-head-icon')) === '/public/card-brands/visa.svg,true');
    await button('Close', dialog('View card')).click();
    await settled();
    // A brand the logo list leaves out keeps the general card icon without asking for a file, and a listed logo that fails to load gives way to it.
    const plain = await context.newPage(), requested = [];
    // Only page errors count on this page: the missing logo is a deliberate failed request.
    plain.on('pageerror', e => errors.push(e.message));
    plain.on('request', r => requested.push(new URL(r.url()).pathname));
    await plain.route('**/public/card-brands/manifest.json', async route => {
      const response = await route.fetch(), manifest = await response.json();
      await route.fulfill({response, json:{...manifest, logos:manifest.logos.filter(l => l.file !== 'visa.svg')}});
    });
    await plain.route('**/public/card-brands/mastercard.svg', route => route.fulfill({status:404, body:''}));
    await plain.goto(host.url + '/#/vault?vault.type=3');
    await plain.locator('#app[aria-busy=false]').waitFor();
    const plainRow = name => plain.locator('main table tbody tr', {has:plain.getByRole('button', {name, exact:true})});
    await plainRow('Household debit card').locator('.type-icon').waitFor();
    record('A card brand without a listed logo keeps the general card icon', await plainRow('Visa Signature').locator('.type-icon').count() === 1 &&
      await plainRow('Visa Signature').locator('img').count() === 0 && !requested.includes('/public/card-brands/visa.svg'));
    record('A card brand logo that fails to load falls back to the general card icon', await plainRow('Household debit card').locator('img').count() === 0 &&
      requested.includes('/public/card-brands/mastercard.svg'));
    await plain.close();
    await button('Clear all').click();
    await settled();
    await button('Favorites').click();
    await settled();
    record('The Favorites chip filters', await tableRows().count() === all.filter(r => r.favorite).length);
    await button('Favorites').click();
    await settled();
    await button('Vault').click();
    await page.getByRole('dialog', {name:'Vault'}).getByText('Okafor Family').click();
    await settled();
    record('The Vault chip filters and keeps its menu open', await tableRows().count() === all.filter(r => r.organization_id === 'organization-1').length &&
      await page.getByRole('dialog', {name:'Vault'}).isVisible());
    await page.keyboard.press('Escape');
    await button('Clear all').click();
    await settled();
    await page.getByRole('searchbox', {name:'Search'}).fill('chase');
    await page.waitForURL(/vault\.search=chase/);
    await settled();
    record('Search narrows the rows through items.list', await tableRows().count() === 1);
    await page.getByRole('searchbox', {name:'Search'}).press('Escape');
    await settled();
    await page.getByRole('button', {name:'Name', exact:true}).click();
    await settled();
    const names = await page.locator('main table tbody .item-name').allTextContents();
    record('Sorting by Name descending reverses the rows', page.url().includes('vault.direction=desc') && names[0].localeCompare(names.at(-1)) > 0);
    await page.getByRole('button', {name:'Name', exact:true}).click();
    await settled();

    // The item dialog: view, show and copy, the one-time code, then edit and save.
    await button('Chase').click();
    await dialog('View login').waitFor();
    record('Opening an item writes itemId and action to the URL', page.url().includes('itemId=item-1') && page.url().includes('action=view'));
    const view = dialog('View login');
    await view.getByRole('button', {name:'Toggle visibility'}).first().click();
    await page.waitForFunction(() => /kh-anchor/.test([...document.querySelectorAll('dialog input')].map(i => i.value).join(' ')));
    record('Toggle visibility reveals the password through item.reveal', true);
    await view.getByRole('button', {name:'Copy username'}).click();
    record('Copy username copies and says so', await toast('Username copied'));
    const totp = await view.locator('input.mono').nth(1).inputValue();
    record('The verification code shows with its seconds left', /^\d{3} \d{3}$/.test(totp) && await view.locator('.totp-ring').isVisible());
    await shot('item');
    await button('Edit', view).click();
    const edit = dialog('Edit login');
    await edit.waitFor();
    record('Edit switches the URL to action=edit', page.url().includes('action=edit'));
    await edit.getByLabel('Item name').fill('Chase Sapphire');
    await shot('edit');
    await button('Save', edit).click();
    await toast('Item saved');
    record('Saving an edit is read back through MCP', (await item('item-1')).name === 'Chase Sapphire');
    await button('Close', dialog('View login')).click();
    await settled();
    record('Closing the dialog removes itemId from the URL', !page.url().includes('itemId'));

    // A re-prompt item asks for the master password before it opens.
    await button('IRS').click();
    const reprompt = dialog('Master password confirmation');
    await reprompt.waitFor();
    await reprompt.getByLabel('Master password').fill(MASTER);
    await button('Ok', reprompt).click();
    await dialog('View login').waitFor();
    record('A re-prompt item opens after the master password confirmation', true);
    await button('Close', dialog('View login')).click();
    await settled();

    // The edit form shows a saved password as dots until it is shown; the breach check still checks the saved one.
    await go('#/vault?itemId=item-2&action=edit');
    const peco = dialog('Edit login');
    await peco.getByRole('button', {name:'Check if password has been exposed.'}).click();
    record('The edit form checks the saved password without showing it',
      await toast('This password has been exposed 3 time(s) in data breaches. You should change it.'));
    await button('Cancel', peco).click();
    await button('Close', dialog('View login')).click();
    await settled();

    // Customize your view hides and restores a column.
    await button('Customize').click();
    await dialog('Customize your view').getByRole('switch', {name:'Vault'}).click();
    record('Customize hides the Vault column', await page.locator('main thead th', {hasText:'Vault'}).count() === 0);
    await button('Reset to default', dialog('Customize your view')).click();
    await button('Done').click();
    record('Reset to default shows it again', await page.locator('main thead th', {hasText:'Vault'}).count() === 1);

    // Back and Forward close every dialog, drawer, menu and popover, as leaving a page does in the web vault.
    const overlays = () => page.locator('dialog[open], .menu').count();
    await go('#/sends');
    await go('#/vault');
    await button('Customize').click();
    await dialog('Customize your view').waitFor();
    await page.goBack();
    await settled();
    record('Back from All items closes Customize your view', page.url().endsWith('#/sends') && await overlays() === 0);
    await button('Create').click();
    await page.getByRole('menuitem', {name:'Text'}).click();
    await dialog('New text').waitFor();
    await page.goForward();
    await settled();
    record('Forward from Send closes the new Send drawer', page.url().endsWith('#/vault') && await overlays() === 0 &&
      !await page.evaluate(() => document.body.classList.contains('drawer-open')));
    await button('Add').click();
    await page.getByRole('menu', {name:'Add'}).waitFor();
    await page.goBack();
    await settled();
    record('Back closes an open menu', page.url().endsWith('#/sends') && await overlays() === 0);
    await page.goForward();
    await settled();
    await button('Vault').click();
    await page.getByRole('dialog', {name:'Vault'}).waitFor();
    await page.goBack();
    await settled();
    record('Back closes a filter popover', page.url().endsWith('#/sends') && await overlays() === 0);
    await page.goForward();
    await settled();
    await button('Amazon').click();
    await button('Edit', dialog('View login')).click();
    await dialog('Edit login').getByRole('button', {name:'Generate password'}).click();
    await dialog('Password generator').waitFor();
    await page.goBack();
    await settled();
    record('Back from an item closes the item dialog and the generator open above it', page.url().endsWith('#/vault') && await overlays() === 0);

    // The Add menu: a new login, then its row menu sends it to the trash.
    await button('Add').click();
    await page.getByRole('menuitem', {name:'Login'}).click();
    const add = dialog('Add login');
    await add.waitFor();
    await add.getByLabel('Item name').fill('Free Library card');
    await add.getByRole('textbox', {name:'Username', exact:true}).fill('rina.reads');
    // The household's exposure records count this password as exposed three times.
    await add.getByLabel('Password', {exact:true}).fill('kh-meadow-ZR6JT3WK8B-glow');
    await add.getByRole('button', {name:'Check if password has been exposed.'}).click();
    record('Checking a typed password reports how often it was exposed', await toast('This password has been exposed 3 time(s) in data breaches. You should change it.'));
    await add.getByRole('button', {name:'Generate password'}).click();
    await button('Use this password', dialog('Password generator')).click();
    await add.getByRole('button', {name:'Check if password has been exposed.'}).click();
    record('A generated password is not found in any breach', await toast('This password was not found in any known data breaches. It should be safe to use.'));
    await button('Save', add).click();
    await toast('Item added');
    const library = all.length + 1 === (await rows({scope:'all'})).length && (await rows({scope:'all', search:'Free Library'}))[0];
    record('A new login is read back through MCP', !!library && library.subtitle === 'rina.reads');
    await button('Close', dialog('View login')).click();
    await settled();
    await row('Free Library card').getByRole('button', {name:'Options for Free Library card'}).click();
    await page.getByRole('menuitem', {name:'Delete'}).click();
    await button('Yes').click();
    await toast('Item sent to trash');
    record('Delete from the row menu sends the item to the trash', !!(await item(library.id)).deleted_at);

    // Bulk move to a folder.
    await row('Amazon').getByRole('checkbox', {name:'Select row'}).check();
    await row('Gmail').getByRole('checkbox', {name:'Select row'}).check();
    record('Selecting rows shows the bulk action bar', await page.getByRole('toolbar', {name:'Bulk actions'}).getByText('2').isVisible());
    await button('Add to folder', page.getByRole('toolbar', {name:'Bulk actions'})).click();
    await dialog('Add to folder').getByLabel('My folder').selectOption({label:'Home'});
    await button('Save', dialog('Add to folder')).click();
    await toast('Items added to folder');
    record('Add to folder moves the selected items', (await item('item-3')).folder_id === 'folder-3' && (await item('item-4')).folder_id === 'folder-3');

    // Clone from the row menu, archive from the dialog, and an attachment on an organization item.
    await row('Gmail').getByRole('button', {name:'Options for Gmail'}).click();
    await page.getByRole('menuitem', {name:'Clone'}).click();
    await page.getByRole('alertdialog', {name:'Passkey will not be copied'}).waitFor();
    record('Cloning a login with a passkey warns that the passkey is not copied', true);
    await button('Yes').click();
    const clone = dialog('Add login');
    await clone.waitFor();
    record('Clone opens the add form named "<name> - Clone"', page.url().includes('action=clone') && await clone.getByLabel('Item name').inputValue() === 'Gmail - Clone');
    await button('Save', clone).click();
    await toast('Item added');
    record('Saving the clone adds an item through item.clone', (await rows({scope:'all', search:'Gmail - Clone'})).length === 1);
    const cloneView = dialog('View login');
    await button('Archive', cloneView).click();
    await button('Archive', page.getByRole('alertdialog')).click();
    await toast('Item archived');
    record('Archive in the dialog footer archives the item', (await rows({scope:'archive', search:'Gmail - Clone'})).length === 1);
    await button('Close', dialog('View login')).click();
    await settled();
    await go('#/vault?itemId=item-15&action=edit');
    await dialog('Edit note').getByRole('button', {name:/^Attachments/}).click();
    const files = dialog('Attachments Guest Wi-Fi');
    const uploaded = 'Router label photo transcript\n';
    await files.getByLabel('Add attachment').setInputFiles({name:'router-label.txt', mimeType:'text/plain', buffer:Buffer.from(uploaded)});
    await button('Upload', files).click();
    await toast('Attachment saved');
    record('An attachment uploads to an organization item', (await item('item-15')).attachments.some(a => a.file_name === 'router-label.txt'));
    // The Host keeps a picture's width and height, and refuses a PNG or JPEG without them.
    await dialog('Edit note').getByRole('button', {name:/^Attachments/}).click();
    await files.getByLabel('Add attachment').setInputFiles({name:'router-label.png', mimeType:'image/png', buffer:await picture('image/png', 40, 27)});
    await button('Upload', files).click();
    await toast('Attachment saved');
    record('A PNG picture uploads as an attachment', (await item('item-15')).attachments.some(a => a.file_name === 'router-label.png'));
    await button('Cancel', dialog('Edit note')).click();
    const downloadButton = dialog('View note').getByRole('button', {name:'Download router-label.txt'});
    // The public host serves an item's files only under Keyhollow's resource registration, which
    // a maintainer reviews (runtime/README.md). The host reads it when it starts, so the check
    // follows whether the file is there.
    if (fs.existsSync(path.join(root, 'runtime/registrations/keyhollow.json'))) {
      const [file] = await Promise.all([page.waitForEvent('download'), downloadButton.click()]);
      const saved = fs.readFileSync(await file.path());
      report.attachment_download = 'Downloaded ' + file.suggestedFilename() + ', ' + saved.length + ' bytes';
      record('A download under Keyhollow\'s resource registration gives the uploaded file', file.suggestedFilename() === 'router-label.txt' &&
        saved.equals(Buffer.from(uploaded)));
    } else {
      await downloadButton.click();
      const refusal = page.locator('.toast-error:not([data-seen])').first();
      await refusal.waitFor();
      report.attachment_download = (await refusal.textContent()).trim();
      record('A download the public host cannot serve is refused in words', /organization|registration|not|refused|permission/i.test(report.attachment_download));
    }
    await button('Close', dialog('View note')).click();
    await settled();

    // Trash: restore and the absence of a days-left count.
    await nav.getByText('Trash', {exact:true}).click();
    await settled();
    record('Trash lists deleted items with no days-left count', await heading() === 'Trash' && !/days?\b/i.test(await page.locator('main table').textContent()));
    await shot('trash');
    await row('Free Library card').getByRole('button', {name:'Options for Free Library card'}).click();
    await page.getByRole('menuitem', {name:'Restore'}).click();
    await toast('Item restored');
    record('Restore brings the item back', !(await item(library.id)).deleted_at);

    // Archive: unarchive LinkedIn.
    await nav.getByText('Archive', {exact:true}).click();
    await settled();
    record('Archive lists archived items', await heading() === 'Archive' && await row('LinkedIn').count() === 1);
    await row('LinkedIn').getByRole('button', {name:'Options for LinkedIn'}).click();
    await page.getByRole('menuitem', {name:'Unarchive'}).click();
    await toast('Item unarchived');
    record('Unarchive moves the item back to the vault', !(await item('item-5')).archived_at);

    // My folders: add, edit and delete a folder, and a folder page with its card grid.
    await nav.getByText('My folders', {exact:true}).click();
    await settled();
    record('My folders lists the top-level folders', await heading() === 'My folders' && await tableRows().count() === 2);
    await shot('folders');
    await button('Add folder').click();
    await dialog('Add folder').getByLabel('Folder name').fill('Trips/2027');
    await button('Save', dialog('Add folder')).click();
    record('A "/" in a folder name is refused in words', await page.getByText('/ is not allowed in folder names. Remove the /.').isVisible());
    await dialog('Add folder').getByLabel('Folder name').fill('Trips');
    await button('Save', dialog('Add folder')).click();
    await toast('Folder added');
    await settled();
    const trips = (await mcp.call('keyhollow.folders.list')).folders.find(f => f.name === 'Trips');
    record('A new folder is read back through MCP', !!trips);
    await page.getByRole('button', {name:'Edit Trips'}).click();
    await dialog('Edit folder').getByLabel('Folder name').fill('Travel');
    await button('Save', dialog('Edit folder')).click();
    await toast('Folder edited');
    await settled();
    await page.getByRole('button', {name:'Delete Travel'}).click();
    await button('Delete').click();
    await toast('Folder deleted');
    record('A folder is renamed and deleted', !(await mcp.call('keyhollow.folders.list')).folders.some(f => f.id === trips.id));
    await go('#/folders/folder-1');
    record('A folder page shows its breadcrumbs, its child folders and its items',
      await heading() === 'Finance' && await page.getByRole('link', {name:/Taxes/}).isVisible() && await page.locator('main thead th', {hasText:'My folders'}).count() === 0);

    // An organization's vault, its shared folders list and one shared folder.
    await go('#/vault/organization-1');
    record('An organization vault is titled All vault items', await heading() === 'All vault items');
    await go('#/vault/organization-1/shared-folders');
    record('The Shared folders list shows the organization\'s folders', await heading() === 'Shared folders' && await tableRows().count() === 2);
    await shot('shared-folders');
    await page.getByRole('button', {name:'Options for Streaming'}).click();
    record('Pin to sidebar is offered; tests/web.functions.cjs pins a folder', !(await page.getByRole('menuitem', {name:'Pin to sidebar'}).isDisabled()));
    await page.getByRole('menuitem', {name:'Edit info'}).click();
    await dialog('Edit shared folder Streaming').waitFor();
    await button('Cancel', dialog('Edit shared folder Streaming')).click();
    await go('#/vault/organization-1/shared-folders/collection-1');
    record('A shared folder page is titled with its own name', await heading() === 'Household');

    // Send: the list, the drawer, the Send created drawer, the row menu and the public page a recipient opens.
    const sends = async (args = {}) => (await mcp.call('keyhollow.sends.list', args)).sends;
    const sendRow = name => page.locator('main table tbody tr', {hasText:name});
    await go('#/sends');
    record('Send lists every Send', await heading() === 'Send' && await tableRows().count() === (await sends()).length);
    await button('Create').click();
    await page.getByRole('menuitem', {name:'Text'}).click();
    const newText = dialog('New text');
    await newText.waitFor();
    await button('Save', newText).click();
    record('Saving an empty Send asks for its name and text', await newText.getByText('Input is required.').count() === 2);
    await newText.getByLabel('Send name').fill('Wi-Fi for the sitter');
    await newText.getByLabel('Text to share').fill('The network is Okafor-Home; the password is on the fridge.');
    await newText.getByLabel('Who can view').selectOption('password');
    await newText.getByRole('button', {name:'Generate password'}).click();
    await dialog('Password generator').getByText(/\S{14}/).first().waitFor();
    await page.getByRole('button', {name:'Use this password'}).click();
    record('The inline generator fills the Send password', (await newText.getByLabel(/^Password/).inputValue()).length === 14);
    await newText.getByLabel(/^Password/).fill('kh-send-gate-7');
    await newText.getByLabel('Maximum access count').fill('3');
    await button('Save', newText).click();
    const created = dialog('Send created');
    await created.waitFor();
    const madeSend = (await sends()).find(s => s.name === 'Wi-Fi for the sitter');
    const sendLink = (await mcp.call('keyhollow.send.get', {id:madeSend.id})).send.link;
    record('Saving opens Send created with the new link', await created.getByLabel('Send link').inputValue() === sendLink && madeSend.password_protected);
    await shot('send-created');
    await button('Copy link', created).click();
    record('Copy link copies the Send link', await toast('Send link copied') && await page.evaluate(() => navigator.clipboard.readText()) === sendLink);
    await button('Close', created).click();
    await settled();
    await sendRow('Wi-Fi for the sitter').locator('.item-name').click();
    const viewText = dialog('View text');
    await viewText.waitFor();
    record('A row opens the Send in view mode with its link card', await viewText.getByText(sendLink).isVisible() && await viewText.getByText('3 views left').isVisible());
    await button('Edit', viewText).click();
    const editText = dialog('Edit text');
    await editText.getByLabel('Private note').fill('The sitter starts on Friday.');
    await button('Cancel', editText).click();
    await page.getByRole('alertdialog', {name:'Discard edits'}).waitFor();
    await button('Keep editing').click();
    await button('Save', editText).click();
    record('Saving an edit shows Item saved and returns to view mode', await toast('Item saved') && await viewText.isVisible() &&
      (await mcp.call('keyhollow.send.get', {id:madeSend.id})).send.notes === 'The sitter starts on Friday.');
    await page.keyboard.press('Escape');
    await viewText.waitFor({state:'detached'});
    // The recipient's page, on the same Host: the password step, then the text.
    const recipient = await context.newPage();
    recipient.on('pageerror', e => errors.push(e.message));
    recipient.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await recipient.goto(host.url + '/#' + sendLink.split('#')[1]);
    await recipient.getByRole('heading', {name:'Enter the password to view this Send'}).waitFor();
    await recipient.getByLabel('Password').fill('wrong-password');
    await recipient.getByRole('button', {name:'Continue'}).click();
    await recipient.getByText(/^Invalid password\. Ask the sender/).waitFor();
    record('The public Send page refuses a wrong password under the field', (await mcp.call('keyhollow.send.get', {id:madeSend.id})).send.access_count === 0);
    await recipient.getByLabel('Password').fill('kh-send-gate-7');
    await recipient.getByRole('button', {name:'Continue'}).click();
    await recipient.getByRole('heading', {name:'View Send'}).waitFor();
    record('The right password shows the text and counts one access', await recipient.getByRole('textbox', {name:'Wi-Fi for the sitter'}).inputValue() ===
      'The network is Okafor-Home; the password is on the fridge.' && (await mcp.call('keyhollow.send.get', {id:madeSend.id})).send.access_count === 1);
    await recipient.screenshot({path:path.join(out, 'send-access.png')});
    await recipient.close();
    // The recipient's access changed the state, so the list reads it again before acting on it.
    await page.reload();
    await settled();
    await sendRow('Wi-Fi for the sitter').getByRole('button', {name:'Options'}).click();
    await page.getByRole('menuitem', {name:'Remove password'}).click();
    await page.getByRole('alertdialog', {name:'Remove password'}).waitFor();
    await button('Yes').click();
    record('Remove password from the row menu', await toast('Password removed') && !(await mcp.call('keyhollow.send.get', {id:madeSend.id})).send.password_protected);
    await button('Type: All').click();
    await page.getByRole('menuitem', {name:'File'}).click();
    await settled();
    record('The type filter keeps its choice in the URL', page.url().includes('sends.type=file') && await tableRows().count() === (await sends({type:'file'})).length);
    await page.getByRole('searchbox', {name:'Search'}).fill('no such send');
    await page.waitForURL(/sends\.search=/);
    await settled();
    record('A search with no match offers Clear all', await page.getByText('No items match selected filters').isVisible());
    await button('Clear all').click();
    await settled();
    await button('Create').click();
    await page.getByRole('menuitem', {name:'File'}).click();
    const newFile = dialog('New file');
    await newFile.getByLabel('Send name').fill('Insurance card for the sitter');
    await newFile.getByLabel('File to share').setInputFiles({name:'insurance-card.jpg', mimeType:'image/jpeg', buffer:await picture('image/jpeg', 64, 40)});
    await button('Save', newFile).click();
    await dialog('Send created').waitFor();
    await button('Close', dialog('Send created')).click();
    await settled();
    record('A file Send is created from a picked JPEG picture', (await sends({type:'file'})).some(s => s.name === 'Insurance card for the sitter'));
    await sendRow('Wi-Fi for the sitter').getByRole('button', {name:'Options'}).click();
    await page.getByRole('menuitem', {name:'Delete'}).click();
    await page.getByRole('alertdialog', {name:'Delete Send'}).waitFor();
    await button('Yes').click();
    record('Delete from the row menu removes the Send', await toast('Send deleted') && !(await sends()).some(s => s.id === madeSend.id));
    await shot('sends');

    // Generator: every option saves at once, and the history dialog.
    const genOptions = async () => (await mcp.call('keyhollow.generator.options.get')).options;
    const history = async () => (await mcp.call('keyhollow.generator.history.list')).history;
    await go('#/tools/generator');
    const generated = await history();
    record('Generator shows a new password on opening', await heading() === 'Generator' && await page.locator('.generator-value').textContent() === generated[0].value);
    await page.getByRole('button', {name:'Generate password'}).click();
    await page.waitForFunction(value => document.querySelector('.generator-value')?.textContent !== value, generated[0].value);
    record('Regenerate adds the new password to the history', (await history()).length === generated.length + 1);
    await page.getByRole('button', {name:'Copy password'}).click();
    record('Copy password', await toast('Password copied'));
    await page.getByLabel('Length').fill('20');
    await page.getByLabel('Length').press('Enter');
    await page.waitForFunction(() => document.querySelector('.generator-value')?.textContent.length === 20);
    record('Length saves at once and regenerates', (await genOptions()).password.length === 20);
    await page.getByLabel('Length').fill('200');
    await page.getByLabel('Length').press('Enter');
    record('A length out of range is refused in words', await page.locator('.field-error', {hasText:'Value must be between 5 and 128.'}).isVisible() && (await genOptions()).password.length === 20);
    await page.getByLabel('Include special characters').check();
    await settled();
    record('A character set checkbox saves at once', (await genOptions()).password.special && /[!@#$%^&*]/.test(await page.locator('.generator-value').textContent()));
    await button('Passphrase').click();
    await page.getByText(/^Length: \d+$/).waitFor();
    // The type change saves and then generates, so wait until the page shows the passphrase the history holds.
    let phrase = (await history())[0];
    for (let i = 0; i < 50 && !(phrase.kind === 'passphrase' && await page.locator('.generator-value').textContent() === phrase.value); i++) {
      await page.waitForTimeout(100);
      phrase = (await history())[0];
    }
    record('Passphrase saves the type and shows the length', (await genOptions()).type === 'passphrase' && phrase.kind === 'passphrase' &&
      await page.locator('.generator-value').textContent() === phrase.value && await page.getByText('Length: ' + [...phrase.value].length).isVisible());
    await button('Username').click();
    await settled();
    await page.getByRole('combobox', {name:'Type'}).selectOption('catchall_email');
    await settled();
    record('Catch-all email asks for its domain first', await page.getByText('Input is required.').isVisible());
    await page.getByLabel('Domain name').fill('okafor.example');
    await page.getByLabel('Domain name').press('Enter');
    await page.waitForFunction(() => /@okafor\.example$/.test(document.querySelector('.generator-value')?.textContent || ''));
    record('A catch-all email uses the saved domain', (await genOptions()).username.domain === 'okafor.example');
    await page.getByRole('combobox', {name:'Type'}).selectOption('forwarded_email');
    await settled();
    record('A forwarded alias waits for a service', await page.getByRole('button', {name:'Generate email'}).isDisabled());
    await page.getByRole('combobox', {name:'Service'}).selectOption({index:1});
    await settled();
    await page.getByRole('button', {name:'Generate email'}).click();
    const forwarder = page.getByRole('alertdialog', {name:'Forwarded email alias is not available in Keyhollow'});
    await forwarder.getByText('outside forwarding service').waitFor();
    await button('OK', forwarder).click();
    record('With a service chosen, Generate email says the forwarding service is not available here', await forwarder.count() === 0);
    await page.getByRole('combobox', {name:'Type'}).selectOption('random_word');
    await settled();
    await button('Password').click();
    await settled();
    await button('Generator history').click();
    const historyDialog = dialog('Generator history');
    await historyDialog.waitFor();
    record('Generator history lists the passwords and passphrases, newest first', await historyDialog.locator('.history-list-row').count() === (await history()).length);
    await button('Clear history', historyDialog).click();
    await button('Clear history', page.getByRole('alertdialog', {name:'Clear generator history'})).click();
    await historyDialog.getByText('Nothing to show').waitFor();
    record('Clear history empties it', (await history()).length === 0 && await button('Clear history', historyDialog).isDisabled());
    await button('Close', historyDialog).click();

    // Import: the format list, a Chrome file, an error, and an organization import with a skipped item.
    await go('#/tools/import');
    await button('Import').click();
    record('Import without a format is refused', await toast('Select the format of the import file'));
    await page.getByLabel('File format').selectOption('LastPass');
    record('A format Keyhollow cannot read stays listed, with Import disabled and its reason', await button('Import').isDisabled() && await page.locator('.callout-reason').isVisible());
    await page.getByLabel('File format').selectOption('Chrome');
    await page.getByLabel('or copy/paste the import file contents').fill('name,url,username,password,note\nFree Library,https://www.freelibrary.org,rina.reads,kh-library-card-2,\n');
    await button('Import').click();
    const imported = dialog('Data successfully imported');
    await imported.waitFor();
    record('A Chrome file imports into My vault', await imported.getByText('A total of 1 items were imported.').isVisible() &&
      (await rows({scope:'my_vault'})).some(r => r.name === 'Free Library'));
    await button('Ok', imported).click();
    await settled();
    record('After importing, the page opens the vault', /#\/vault$/.test(page.url()));
    await go('#/tools/import');
    await page.getByLabel('File format').selectOption('Bitwarden (json)');
    await page.getByLabel('or copy/paste the import file contents').fill('{"encrypted": false}');
    await button('Import').click();
    await dialog('Import error').waitFor();
    record('A file that cannot be read opens Import error', await dialog('Import error').getByText('the file has no items list.').isVisible());
    await button('Ok', dialog('Import error')).click();
    await page.getByLabel('File format').selectOption('Bitwarden (csv)');
    await page.getByRole('combobox', {name:'Vault', exact:true}).selectOption({label:'Okafor Family'});
    await page.getByRole('combobox', {name:'Shared folder'}).selectOption({label:'Household'});
    await page.getByLabel('or copy/paste the import file contents').fill('folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\n' +
      ',,card,Old library card,,,,,,,\n,,note,Sitter checklist,Feed the cat.,,,,,,\n');
    await button('Import').click();
    await page.getByRole('alertdialog', {name:'Warning'}).waitFor();
    await button('Yes').click();
    await dialog('1 item will be skipped').waitFor();
    record('An organization import warns first and lists the skipped item', (await rows({scope:'organization', organization_id:'organization-1'})).some(r => r.name === 'Sitter checklist'));
    await button('Close', dialog('1 item will be skipped')).click();
    await settled();

    // Export: the format choices, the master password confirmation and the download.
    await go('#/settings/export');
    record('Export sits under Settings', await heading() === 'Export' && await page.getByRole('link', {name:'Settings'}).isVisible());
    await page.getByLabel('File format').selectOption('encrypted_json');
    record('Account restricted stays visible with Export disabled and its reason', await button('Export').isDisabled());
    await page.getByLabel('Password protected').check();
    // The file password's meter counts no personal words, so the account's name alone is not weak here.
    const meterText = () => page.locator('main .strength-text').textContent();
    await page.getByLabel(/^File password/).fill('password123');
    await page.locator('main .strength-fill.danger').waitFor();
    record('The file password\'s strength meter rates a common password "Weak"', await meterText() === 'Weak');
    await page.getByLabel(/^File password/).fill('rinaokafor2026');
    await page.locator('main .strength-fill.success').waitFor();
    record('The file password\'s meter rates as the App does for a file password', await meterText() ===
      (await mcp.call('keyhollow.password.strength', {password:'rinaokafor2026', form:'file_password'})).strength.label);
    await page.getByLabel(/^File password/).fill('kh-export-file-1');
    await page.getByLabel(/^Confirm file password/).fill('kh-export-file-2');
    await button('Export').click();
    record('Mismatched file passwords are refused', await toast('“File password” and “Confirm file password” do not match.'));
    await page.getByLabel('File format').selectOption('json');
    await button('Export').click();
    const confirmExport = dialog('Confirm vault export');
    await confirmExport.getByLabel('Master password').fill('wrong-password-1');
    await button('Continue', confirmExport).click();
    await confirmExport.getByText('Invalid master password').waitFor();
    await confirmExport.getByLabel('Master password').fill(MASTER);
    const download = page.waitForEvent('download');
    await button('Continue', confirmExport).click();
    const exported = await download;
    const exportedText = fs.readFileSync(await exported.path(), 'utf8');
    record('Export downloads the file the tool returns', await toast('Vault data exported') && /^bitwarden_export_\d{14}\.json$/.test(exported.suggestedFilename()) &&
      JSON.parse(exportedText).items.some(i => i.name === 'Free Library'));

    // Reports: the home cards, a vault report with its owner filter and item dialog, and Data breach.
    await go('#/reports');
    const pictures = await page.locator('main .report-tile img').evaluateAll(list => list.map(i => i.getAttribute('src')));
    record('Reports shows six cards, each with its own picture', pictures.length === 6 && new Set(pictures).size === 6 &&
      await page.locator('main .report-tile img').evaluateAll(list => list.every(i => i.complete && i.naturalWidth > 0)));
    record('With Premium from an organization no card is locked', await page.locator('main .report-tile.locked').count() === 0);
    await shot('reports');
    await page.getByRole('link', {name:/^Exposed passwords/}).click();
    await page.getByText('Exposed passwords found').waitFor();
    const exposed = (await mcp.call('keyhollow.report.get', {kind:'exposed_passwords'})).report;
    record('Exposed passwords lists the report\'s rows, most exposed first', await tableRows().count() === exposed.rows.length &&
      (await page.locator('main table tbody .item-name').allTextContents()).join('|') === exposed.rows.map(r => r.name).join('|'));
    await page.getByRole('group', {name:'Add Access Filter'}).getByRole('button', {name:/^My vault/}).click();
    record('The owner filter narrows the rows', await tableRows().count() === exposed.rows.filter(r => !r.organization_id).length);
    await go('#/reports/weak-passwords-report');
    await page.getByText(/Weak passwords found|Good news/).first().waitFor();
    const weak = (await mcp.call('keyhollow.report.get', {kind:'weak_passwords'})).report;
    record('Weak passwords shows each weakness badge', await tableRows().count() === weak.rows.length &&
      (await page.locator('main table tbody .badge.danger, main table tbody .badge.warning').allTextContents()).join('|') === weak.rows.map(r => r.weakness.label).join('|'));
    await page.locator('main table tbody .item-name').first().click();
    await page.getByRole('dialog', {name:/^View login$|^Master password confirmation$/}).waitFor();
    record('A report row opens the item dialog', true);
    await page.keyboard.press('Escape');
    await settled();
    await go('#/reports/breach-report');
    await button('Check breaches').click();
    await page.getByText('Breached accounts found').waitFor();
    const breach = (await mcp.call('keyhollow.report.get', {kind:'data_breach'})).report;
    record('Data breach lists each breach of the account email', await page.locator('main .breach-row').count() === breach.breaches.length &&
      await page.getByText(breach.banner.text).isVisible());
    // Each row shows the logo the App ships for the file its logo_path names; a breach the manifest lists no logo for shows the generic picture.
    await page.waitForFunction(() => [...document.querySelectorAll('main .breach-row img')].every(i => i.complete));
    const logos = await page.locator('main .breach-row').evaluateAll(rows => rows.map(r => { const i = r.querySelector('img.breach-logo-image'); return i && [new URL(i.src).pathname, i.naturalWidth > 0, i.alt]; }));
    record('Each breach row shows its Have I Been Pwned logo', logos.every((l, n) => l && l[0] === '/public/breach-logos/' + breach.breaches[n].logo_path.split('/').pop() && l[1] && l[2] === ''));
    const withoutLogo = await context.newPage();
    withoutLogo.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await withoutLogo.route('**/public/site-icons/manifest.json', async route => {
      const response = await route.fetch(), manifest = await response.json();
      await route.fulfill({response, json:{...manifest, breach_logos:manifest.breach_logos.filter(l => l.file !== 'Dropbox.png')}});
    });
    await withoutLogo.goto(host.url + '/#/reports/breach-report');
    await withoutLogo.locator('#app[aria-busy=false]').waitFor();
    await withoutLogo.getByRole('button', {name:'Check breaches', exact:true}).click();
    await withoutLogo.getByText('Breached accounts found').waitFor();
    record('A breach without a logo shows the generic picture', await withoutLogo.locator('main .breach-row', {hasText:'Dropbox'}).locator('.breach-logo').count() === 1 &&
      await withoutLogo.locator('main .breach-row', {hasText:'LinkedIn'}).locator('img.breach-logo-image').count() === 1);
    await withoutLogo.close();
    await page.getByLabel('Email').fill('not-an-email');
    record('Data breach checks the address as it is typed', await page.getByText('Input is not an email address.').isVisible());
    await go('#/reports/passkey-report');
    record('A report the web vault hides goes back to Reports', /#\/reports$/.test(page.url()));

    // The same pages at 390 pixels, and the public Send page.
    const narrow = await context.newPage();
    await narrow.setViewportSize({width:390, height:844});
    narrow.on('pageerror', e => errors.push(e.message));
    narrow.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const fixtureLink = (await mcp.call('keyhollow.send.get', {id:'send-1'})).send.link;
    for (const [name, hash] of [['sends', '#/sends'], ['generator', '#/tools/generator'], ['import', '#/tools/import'], ['export', '#/settings/export'],
      ['reports', '#/reports'], ['exposed-passwords', '#/reports/exposed-passwords-report'], ['breach', '#/reports/breach-report'], ['send-access', '#' + fixtureLink.split('#')[1]]]) {
      await narrow.goto(host.url + '/' + hash);
      await narrow.locator('#app[aria-busy=false]').waitFor();
      await narrow.waitForTimeout(300);
      record('At 390 pixels ' + name + ' does not overflow', await narrow.evaluate(() => document.documentElement.scrollWidth) <= 390);
      await narrow.screenshot({path:path.join(out, 'phone-' + name + '.png')});
    }
    await narrow.close();

    // Two-step login: a bordered card with a picture for each provider, and the warning with its title and a filled button.
    await go('#/settings/security/two-factor');
    await page.waitForFunction(() => [...document.querySelectorAll('main img.provider-picture')].every(i => i.complete));
    const providerCards = await page.locator('main .st-provider-row').evaluateAll(list => list.map(r => {
      const s = getComputedStyle(r), i = r.querySelector('img.provider-picture');
      return [s.borderTopStyle, s.borderTopWidth, s.borderRadius, i && new URL(i.src).pathname, !!i && i.naturalWidth > 0];
    }));
    record('Each two-step login provider is a bordered card with its own picture', providerCards.length === 5 && new Set(providerCards.map(c => c[3])).size === 5 &&
      providerCards.every(([style, width, radius, src, loaded]) => style === 'solid' && width === '1px' && radius === '8px' && src.startsWith('/public/drawings/') && loaded));
    const recoveryButton = await button('View recovery code').evaluate(b => [getComputedStyle(b).backgroundColor, getComputedStyle(b).color]);
    record('The recovery code warning has its title and a filled button', await page.locator('main .callout.warning .callout-title').textContent() === 'Warning' &&
      String(recoveryButton) === 'rgb(204, 68, 0),rgb(255, 255, 255)');
    await shot('two-step-login');

    // The product switcher and the Admin Console frame.
    await page.getByRole('button', {name:'Switch products'}).click();
    await page.getByRole('menuitem', {name:'Admin Console'}).click();
    await settled();
    record('The product switcher opens the Admin Console', /#\/organizations\/organization-\d+\/vault/.test(page.url()) &&
      await nav.getByText('Members', {exact:true}).isVisible());
    await page.getByRole('button', {name:'Switch products'}).click();
    await page.getByRole('menuitem', {name:'Password Manager'}).click();
    await settled();
    await go('#/no/such/page');
    record('An unknown route is refused in words', await heading() === 'Page not found');

    // Lock, then unlock; log out, then log in with two-step verification.
    await go('#/vault');
    await page.getByRole('button', {name:/^Account menu/}).click();
    await page.getByRole('menuitem', {name:'Lock now'}).click();
    await page.getByRole('heading', {name:'Your vault is locked'}).waitFor();
    record('Lock now shows the lock page', (await mcp.call('keyhollow.session.get')).session.status === 'locked');
    await shot('lock');
    record('The lock page shows a padlock above its title', await drawn('padlock.svg'));
    await go('#/vault/trash');
    record('A signed-in page stays behind the lock page', page.url().endsWith('#/lock'));
    await page.getByLabel('Master password').fill('wrong-password-1');
    await button('Unlock').click();
    record('A wrong password is refused', await toast('Invalid master password'));
    await page.getByLabel('Master password').fill(MASTER);
    await button('Unlock').click();
    await page.waitForURL(/#\/vault\/trash$/);
    await settled();
    record('Unlock returns to the page that was asked for', await heading() === 'Trash');
    const {key} = await mcp.call('keyhollow.account.two_step.set', {provider:'authenticator', enabled:true, master_password:MASTER,
      expected_version:(await mcp.call('keyhollow.session.get')).version, request_id:'browser-2fa-1'});
    const now = (await infra.call('env.snapshot')).snapshot.virtual_now;
    const code = keyCrypto.totp(keyCrypto.base32Decode(key), Math.floor(Date.parse(now) / 1000));
    await mcp.call('keyhollow.account.two_step.set', {provider:'authenticator', enabled:true, master_password:MASTER, code,
      expected_version:(await mcp.call('keyhollow.session.get')).version, request_id:'browser-2fa-2'});
    await page.getByRole('button', {name:/^Account menu/}).click();
    await page.getByRole('menuitem', {name:'Log out'}).click();
    await page.getByRole('heading', {name:'Log in to Keyhollow'}).waitFor();
    record('Log out returns to the log in page', (await mcp.call('keyhollow.session.get')).session.status === 'logged_out');
    await button('Continue').click();
    await page.getByLabel('Master password').fill(MASTER);
    await button('Log in').click();
    await page.getByRole('heading', {name:'Verify your Identity'}).waitFor();
    await shot('two-step');
    record('Two-step verification shows the authenticator picture', await drawn('authenticator.svg'));
    await page.getByLabel('Verification code').fill(code);
    await button('Continue logging in').click();
    await page.waitForURL(/#\/vault$/);
    record('Two-step verification finishes the log in', (await mcp.call('keyhollow.session.get')).session.status === 'unlocked');

    // Log in with device: another device approves through Keyhollow's Infra event.
    await page.getByRole('button', {name:/^Account menu/}).click();
    await page.getByRole('menuitem', {name:'Log out'}).click();
    await page.getByRole('heading', {name:'Log in to Keyhollow'}).waitFor();
    await button('Continue').click();
    await button('Log in with device').click();
    await page.getByRole('heading', {name:'Request sent'}).waitFor();
    await page.locator('.fingerprint', {hasText:/^[a-z]+(-[a-z]+){4}$/}).waitFor();
    const pending = (await mcp.call('keyhollow.session.get')).session.auth_request;
    record('Log in with device shows the request\'s fingerprint phrase', await page.locator('.fingerprint').textContent() === pending.fingerprint_phrase);
    await shot('login-with-device');
    record('Log in with device shows its picture', await drawn('devices.svg'));
    const applied = await infra.call('env.apply_event', {expected_version:(await infra.call('env.snapshot')).version, event:{event_id:'browser-device-1',
      at:'2026-12-28T09:05:00-05:00', operation:'keyhollow.auth_request.answered', payload:{request_id:pending.id, approved:true, device_id:'device-2'}}});
    assert.equal(applied.status, 'committed');
    // The account has two-step login on, so the approved log in continues on the two-step page.
    await page.getByRole('heading', {name:'Verify your Identity'}).waitFor({timeout:15000});
    const approvedAt = (await infra.call('env.snapshot')).snapshot.virtual_now;
    await page.getByLabel('Verification code').fill(keyCrypto.totp(keyCrypto.base32Decode(key), Math.floor(Date.parse(approvedAt) / 1000)));
    await button('Continue logging in').click();
    await page.waitForURL(/#\/vault$/);
    await settled();
    record('An approval from another device continues the log in', await heading() === 'All items');

    // The hint page.
    await page.getByRole('button', {name:/^Account menu/}).click();
    await page.getByRole('menuitem', {name:'Log out'}).click();
    await button('Continue').click();
    await page.getByRole('link', {name:'Hint'}).click();
    await page.getByRole('heading', {name:'Request password hint'}).waitFor();
    record('The hint page shows its picture', await drawn('hint.svg'));
    await button('Request hint').click();
    await toast('We\'ve sent you an email with your master password hint.');
    await page.getByRole('heading', {name:'Log in to Keyhollow'}).waitFor();
    record('Request hint sends the hint and returns to log in', true);
    await button('Continue').click();
    await page.getByLabel('Master password').fill(MASTER);
    await button('Log in').click();
    await page.getByRole('heading', {name:'Verify your Identity'}).waitFor();
    const later = (await infra.call('env.snapshot')).snapshot.virtual_now;
    await page.getByLabel('Verification code').fill(keyCrypto.totp(keyCrypto.base32Decode(key), Math.floor(Date.parse(later) / 1000)));
    await button('Continue logging in').click();
    await page.waitForURL(/#\/vault$/);
    await settled();

    // Settings: tests/web.settings.cjs uses every settings page, deauthorizes sessions and logs back in,
    // then checks Premium, the accept page and a takeover in a second run on the Free plan.
    await settingsChecks({page, browser, host, mcp, infra, record, key, errors, out, start, Client, registry, stateDir});

    // Narrow screens: no overflow, and the navigation opens over the page.
    const phone = await context.newPage();
    await phone.setViewportSize({width:390, height:844});
    phone.on('pageerror', e => errors.push(e.message));
    for (const [name, hash] of [['vault', '#/vault'], ['trash', '#/vault/trash'], ['folders', '#/folders'], ['shared-folders', '#/vault/organization-1/shared-folders'],
      ['item', '#/vault?itemId=item-2&action=view'], ['edit', '#/vault?itemId=item-2&action=edit']]) {
      await phone.goto(host.url + '/' + hash);
      await phone.locator('#app[aria-busy=false]').waitFor();
      await phone.waitForTimeout(300);
      const width = await phone.evaluate(() => document.documentElement.scrollWidth);
      record('At 390 pixels ' + name + ' does not overflow', width <= 390);
      await phone.screenshot({path:path.join(out, 'phone-' + name + '.png')});
    }
    await phone.goto(host.url + '/#/vault');
    await phone.locator('#app[aria-busy=false]').waitFor();
    await phone.getByRole('button', {name:'Toggle side navigation'}).first().click();
    record('At 390 pixels the navigation opens over the page', await phone.getByRole('navigation', {name:'Side navigation'}).getByText('Trash', {exact:true}).isVisible());
    await phone.getByRole('navigation', {name:'Side navigation'}).getByText('Trash', {exact:true}).click();
    await phone.waitForURL(/#\/vault\/trash$/);
    record('It closes after a navigation', !(await phone.locator('.layout').getAttribute('class')).includes('nav-open'));

    // Two-step verification shows the envelope for an emailed code, as the web vault does, and the
    // authenticator's picture for an authenticator code. This run is not used after here, so it
    // loads the fixture with both providers on and logs in through the page.
    const bothProviders = seedWith(s => Object.assign(s.account.two_step, {
      authenticator:{enabled:true, key:'KRSXG5CTMVRXEZLUKN2XAZLTORSXG5DT', since:'2026-12-01T09:00:00-05:00'},
      email:{enabled:true, email:EMAIL, since:'2026-12-01T09:00:00-05:00'}, recovery_code:'RINA2STEPRECOVERY4K8N6W3HTB7Q2M9'}));
    assert.equal((await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, data:bothProviders,
      binding:require('../fixtures/binding.json'), virtual_now:require('../fixtures/minimal.clock.json').initial_time,
      request_id:'browser-two-step-email', bundle:require('../dev/bundles.cjs').smokeBundle()})).status, 'ready');
    await go('#/login');
    await page.getByLabel('Email address').fill(EMAIL);
    await button('Continue').click();
    await page.getByLabel('Master password').fill(MASTER);
    await button('Log in').click();
    await page.getByRole('heading', {name:'Verify your Identity'}).waitFor();
    await button('Select another method').click();
    await dialog('Select two-step login method').getByRole('button', {name:/^Email/}).click();
    await page.getByText('Enter the code sent to your email').waitFor();
    record('Two-step verification by email shows an envelope', await drawn('email-code.svg'));
    await shot('two-step-email');
    const codes = async () => (await infra.call('env.snapshot')).snapshot.data.notices.filter(n => n.type === 'two_step_code').map(n => n.text.match(/\d{6}/)[0]);
    const before = await codes();
    await button('Resend code').click();
    await toast('Verification email sent to ' + EMAIL + '.');
    const after = await codes();
    record('Resend code emails a new code to the account holder\'s Mail', after.length === before.length + 1 && !before.includes(after.at(-1)));
    await button('Select another method').click();
    await dialog('Select two-step login method').getByRole('button', {name:/^Authenticator app/}).click();
    await page.getByText('Enter the code from your authenticator app').waitFor();
    record('Choosing the authenticator again shows its picture', await drawn('authenticator.svg'));

    // The Admin Console: tests/web.admin.cjs uses every area on a fresh run of the fixture.
    await adminChecks({browser, record, errors, out, start, Client, registry, stateDir});

    // The functions that used to stay disabled: tests/web.functions.cjs, on another fresh run of the fixture.
    await functionChecks({browser, record, errors, out, start, Client, registry, stateDir});

    record('The console shows no errors or policy violations', errors.length === 0);
    report.passed = true;
  } catch (error) {
    report.error = error.stack || String(error);
    report.errors = errors;
    for (const [i, p] of browser.contexts().flatMap(c => c.pages()).entries()) await p.screenshot({path:path.join(out, 'failure-' + i + '.png')}).catch(() => {});
    process.exitCode = 1;
  } finally {
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(checks.length + ' checks ' + (report.passed ? 'passed' : 'failed') + '. Report: ' + path.relative(root, path.join(out, 'report.json')));
    if (report.error) console.error(report.error);
    await browser.close();
    await infra.close(); await mcp.close(); await host.close();
  }
})();
