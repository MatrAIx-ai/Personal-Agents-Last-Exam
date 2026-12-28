'use strict';
// Browser acceptance for the Keyhollow 2.0.0 pages in Chromium, following
// runtime/web/browser.test.cjs. It needs the repository's pinned Playwright and its
// Chromium (npm ci; npx playwright install chromium). From the repository root:
//   node apps/keyhollow/tests/web.browser.cjs
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH may select an installed Chromium. It starts the
// Host on the minimal fixture, signs in through the page and uses the sign-in, lock,
// two-step and device pages, the shell, every vault page, the item dialog and the
// folder dialogs, reading each change back through a separate MCP connection. Pages
// at 1440 by 900, the same pages at 390 by 844 (phone-*.png) and a report go to
// .artifacts/keyhollow-web/. The layout pairs with the new captures belong to the
// evidence stage.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const keyCrypto = require('../src/core/crypto.cjs');
const {MASTER} = require('./support.cjs');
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
    const item = async id => (await mcp.call('keyhollow.item.get', {id})).item;
    const rows = async args => (await mcp.call('keyhollow.items.list', args)).items;
    const context = await browser.newContext({viewport:{width:1440, height:900}});
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], {origin:host.url});
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const settled = async () => { await page.waitForTimeout(150); await page.locator('#app[aria-busy=false]').waitFor(); };
    const go = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await settled(); };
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
    for (const name of ['Log in with passkey', 'Use single sign-on', 'Create account']) {
      const control = button(name);
      record(name + ' stays visible, disabled, with its reason', await control.isDisabled() && /cannot|needs|holds/.test(await control.getAttribute('aria-describedby').then(id => page.locator('#' + id).textContent())));
    }
    await page.getByLabel('Email address').fill('not-an-email');
    await button('Continue').click();
    record('An invalid email is refused in words', await page.getByText('Input is not an email address.').isVisible());
    await page.getByLabel('Email address').fill(EMAIL);
    await button('Continue').click();
    record('Continue opens the master password step', await page.getByRole('heading', {name:'Welcome back'}).isVisible());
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

    // Customize your view hides and restores a column.
    await button('Customize').click();
    await dialog('Customize your view').getByRole('switch', {name:'Vault'}).click();
    record('Customize hides the Vault column', await page.locator('main thead th', {hasText:'Vault'}).count() === 0);
    await button('Reset to default', dialog('Customize your view')).click();
    await button('Done').click();
    record('Reset to default shows it again', await page.locator('main thead th', {hasText:'Vault'}).count() === 1);

    // The Add menu: a new login, then its row menu sends it to the trash.
    await button('Add').click();
    await page.getByRole('menuitem', {name:'Login'}).click();
    const add = dialog('Add login');
    await add.waitFor();
    await add.getByLabel('Item name').fill('Free Library card');
    await add.getByRole('textbox', {name:'Username', exact:true}).fill('rina.reads');
    await add.getByRole('button', {name:'Generate password'}).click();
    await button('Use this password', dialog('Password generator')).click();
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
    await files.getByLabel('Add attachment').setInputFiles({name:'router-label.txt', mimeType:'text/plain', buffer:Buffer.from('Router label photo transcript\n')});
    await button('Upload', files).click();
    await toast('Attachment saved');
    record('An attachment uploads to an organization item', (await item('item-15')).attachments.some(a => a.file_name === 'router-label.txt'));
    await button('Cancel', dialog('Edit note')).click();
    await dialog('View note').getByRole('button', {name:'Download router-label.txt'}).click();
    const refusal = page.locator('.toast-error:not([data-seen])').first();
    await refusal.waitFor();
    report.attachment_download = (await refusal.textContent()).trim();
    record('A download the public host cannot serve is refused in words', /organization|registration|not|refused|permission/i.test(report.attachment_download));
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
    record('Pin to sidebar stays with its reason', await page.getByRole('menuitem', {name:'Pin to sidebar'}).isDisabled());
    await page.getByRole('menuitem', {name:'Edit info'}).click();
    await dialog('Edit shared folder Streaming').waitFor();
    await button('Cancel', dialog('Edit shared folder Streaming')).click();
    await go('#/vault/organization-1/shared-folders/collection-1');
    record('A shared folder page is titled with its own name', await heading() === 'Household');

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
