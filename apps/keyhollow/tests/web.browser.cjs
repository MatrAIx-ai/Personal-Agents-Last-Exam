'use strict';
// Browser acceptance for the Keyhollow GUI in Chromium, following
// runtime/web/browser.test.cjs. It needs the repository's pinned Playwright and
// its Chromium (npm ci; npx playwright install chromium). From the repository root:
//   node apps/keyhollow/tests/web.browser.cjs
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH may select an installed Chromium. Screenshots
// at 1440 by 900, named after the layout pairs, the same pages at 390 by 844 (phone-*.png)
// and a report go to .artifacts/keyhollow-web/.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.KEYHOLLOW_WEB_REPORT_DIR || path.join(root, '.artifacts/keyhollow-web'));
const read = file => JSON.parse(fs.readFileSync(path.join(app, file), 'utf8'));

(async () => {
  fs.mkdirSync(out, {recursive:true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keyhollow-browser-')), registry = path.join(app, 'registry.local.json'), run = 'browser-family';
  const host = await start({app:'keyhollow', registry, run, stateDir, profile:'sandbox'});
  const infra = new Client('keyhollow', 'infra', run, stateDir, 'keyhollow-browser-inspector', {registry});
  const agent = new Client('keyhollow', 'agent', run, stateDir, 'keyhollow-browser-reader', {registry});
  const browser = await chromium.launch({headless:true, executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined});
  const checks = [], report = {schema:'keyhollow.web-acceptance.v1', checked_at:new Date().toISOString(), node:process.version, browser:browser.version(), viewport:'1440x900', checks, passed:false};
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  try {
    await infra.initialize(); await agent.initialize();
    const folder = 'data/evaluation/family/';
    const loaded = await infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version, request_id:'browser-load',
      data:read(folder + 'seed.json'), binding:read(folder + 'binding.json'), virtual_now:read(folder + 'clock.json').initial_time});
    record('Family dataset loaded through Infra', loaded.status === 'ready');
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const context = await browser.newContext({viewport:{width:1440, height:900}});
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    const settled = () => page.locator('#app[aria-busy=false]').waitFor();
    const go = async hash => { await page.evaluate(h => { location.hash = h; }, hash); await settled(); };
    // The page is not busy yet when Save is clicked, so wait for the form to leave for the item page before reading back.
    const saved = async () => { await page.waitForURL(/#\/item\/[^/?]+$/); await settled(); };
    const dialog = page.locator('dialog[open]');
    const button = (name, scope = page) => scope.getByRole('button', {name, exact:true}).first();

    await page.goto(host.accessUrl);
    await settled();
    record('The access link opens the vault', page.url().endsWith('#/vault') && await page.locator('h1').textContent() === 'Vault');

    // One screenshot per layout pair, and no raw identifiers on any page. Stored user
    // names such as leo_brennan are data the owner typed, not status names, so they are
    // removed before the check.
    const usernames = new Set((await data()).items.flatMap(i => i.revisions.map(r => r.values.username)).filter(Boolean));
    const withoutUsernames = text => text.split(/\s+/).filter(w => !usernames.has(w)).join(' ');
    const pairs = {vault:'#/vault', item:'#/item/item-17', edit:'#/item/item-17/edit', links:'#/links', members:'#/organization/members', access:'#/organization/vaults',
      reports:'#/reports', emergency:'#/emergency', trash:'#/trash', activity:'#/activity'};
    for (const [name, hash] of Object.entries(pairs)) {
      await go(hash);
      record(name + ' page renders without an error panel', await page.locator('#content .problem').count() === 0);
      const text = withoutUsernames(await page.locator('#content').innerText());
      record(name + ' page shows no internal IDs or status names', !/\b(item|vault|mem|link|emr|rv|act)-\d+\b|\b[a-z]+_[a-z_]+\b/.test(text));
      await page.screenshot({path:path.join(out, name + '.png')});
    }

    // Reload, back, forward and a direct visit return the same page.
    await go('#/reports/weak-passwords');
    await page.reload(); await settled();
    record('Reload keeps the page and its report', page.url().endsWith('#/reports/weak-passwords') && await page.locator('.page-title').innerText().then(t => t.includes('Weak')));
    await page.goBack(); await settled();
    record('Back returns to the previous page', page.url().endsWith('#/activity'));
    await page.goForward(); await settled();
    record('Forward returns again', page.url().endsWith('#/reports/weak-passwords'));
    const direct = await context.newPage();
    await direct.goto(host.url + '/#/organization/members?show=former');
    await direct.locator('#app[aria-busy=false]').waitFor();
    record('A direct visit opens the same page', await direct.locator('h1').textContent() === 'Members' && await direct.locator('.tab.on').innerText().then(t => t.includes('Former')));
    await direct.close();

    // Filters and search.
    await go('#/vault');
    await page.getByRole('link', {name:'Cards', exact:true}).click(); await settled();
    record('Type filter', page.url().includes('type=card'));
    await page.getByRole('link', {name:'Favourites', exact:true}).click(); await settled();
    record('Favourite filter', page.url().includes('favourite=1'));
    await page.getByRole('link', {name:'Home', exact:true}).click(); await settled();
    record('Vault filter', page.url().includes('vault=vault-4'));
    await go('#/vault');
    await page.getByRole('searchbox').fill('stream');
    await page.waitForURL(/q=stream/); await settled();
    record('Search narrows the list and keeps focus', await page.locator('tbody tr').count() < 20 && await page.getByRole('searchbox').evaluate(e => e === document.activeElement));

    // Reveal asks for a purpose and is recorded like an MCP reveal.
    await go('#/item/item-17');
    await button('Reveal').click();
    await dialog.locator('textarea').fill('Reading the note for the sitter');
    await button('Reveal', dialog).click(); await settled();
    const reveal = (await data()).reveals.at(-1);
    record('GUI reveal is a recorded reveal with its purpose', reveal.item_id === 'item-17' && reveal.purpose === 'Reading the note for the sitter');
    record('Revealed value is shown', await page.locator('code.secret').count() === 1);

    // Edit with a stale version, then retry after reloading.
    await go('#/item/item-17/edit');
    await page.getByLabel('Name', {exact:true}).fill('Sitter instructions');
    await agent.call('keyhollow.item.reveal', {id:'item-17', field:'note', purpose:'Outside change', expected_version:(await agent.call('keyhollow.account.get')).version, request_id:'outside'});
    await button('Save').click();
    await page.getByText('changed after this page was loaded').waitFor();
    record('A stale form shows the conflict and saves nothing', !(await agent.call('keyhollow.item.get', {id:'item-17'})).item.title.includes('Sitter instructions'));
    await button('Reload the latest version').click(); await settled();
    await page.getByLabel('Name', {exact:true}).fill('Sitter instructions');
    await button('Save').click(); await saved();
    record('Edit reads back through MCP', (await agent.call('keyhollow.item.get', {id:'item-17'})).item.title === 'Sitter instructions');

    // New login with a generated password.
    await go('#/item/new?type=login');
    await page.getByLabel('Name', {exact:true}).fill('Harbor Credit Union');
    await page.getByLabel('Website').first().fill('https://www.harborcu.example/login');
    await button('Save').click(); await saved();
    const created = (await data()).items.find(i => i.revisions[0].values.title === 'Harbor Credit Union');
    record('New login saved with a generated password', created && created.revisions[0].origin === 'generated' && page.url().endsWith('#/item/' + created.id));

    // Share, revoke, move, trash, restore and restore a revision.
    await button('Share').click();
    await button('Create link', dialog).click();
    await dialog.getByText('share.keyhollow.example').waitFor();
    await button('Done', dialog).click();
    await go('#/links');
    await button('Revoke').click(); await button('Revoke', dialog).click(); await settled();
    record('Link revoked', (await data()).links.filter(l => l.status === 'revoked').length >= 3);
    await go('#/item/' + created.id);
    await button('Move').click(); await button('Move', dialog).click(); await settled();
    record('Item moved', (await data()).items.find(i => i.id === created.id).vault_id !== 'vault-1');
    await button('Delete').click(); await button('Move to the trash', dialog).click(); await settled();
    record('Item trashed', page.url().endsWith('#/trash') && (await data()).items.find(i => i.id === created.id).status === 'trashed');
    await button('Restore').click(); await button('Restore', dialog).click(); await settled();
    record('Item restored', (await data()).items.find(i => i.id === created.id).status === 'active');
    await go('#/item/item-17');
    await page.getByRole('button', {name:'Restore', exact:true}).last().click(); await button('Restore this revision', dialog).click(); await settled();
    record('Earlier revision restored', (await agent.call('keyhollow.item.get', {id:'item-17'})).item.revisions.at(-1).restored_from !== null);

    // Members, vault access and emergency access.
    await go('#/organization/members');
    await button('Invite member').click();
    await dialog.getByLabel('Person').selectOption('other');
    await dialog.getByLabel('Contact reference').fill('person-ivy');
    await dialog.getByLabel('Access to Home').selectOption('view');
    await button('Send invitation', dialog).click(); await settled();
    record('Member invited', (await data()).members.some(m => m.person_id === 'person-ivy' && m.status === 'invited'));
    await page.getByRole('row', {name:/Ivy Brennan/}).getByRole('button', {name:'Remove'}).click(); await button('Remove member', dialog).click(); await settled();
    record('Invitation withdrawn', (await data()).members.find(m => m.person_id === 'person-ivy').status === 'removed');
    await go('#/organization/vaults');
    await button('New vault').click();
    await dialog.getByLabel('Name').fill('Holiday house');
    await dialog.getByLabel('Access for Leo Brennan').selectOption('view');
    await button('Create vault', dialog).click(); await settled();
    await page.getByRole('row', {name:/Holiday house/}).getByRole('button', {name:'Change access'}).click();
    await dialog.getByLabel('Member').selectOption({label:'Nadia Brennan'});
    await dialog.getByLabel('Access').selectOption('none');
    await button('Save access', dialog).click();
    await dialog.getByText('at least one active member who can manage').waitFor();
    record('The last manager guard is shown', true);
    await button('Cancel', dialog).click();
    await go('#/emergency');
    await button('Decline').click(); await button('Decline', dialog).click(); await settled();
    record('Emergency request declined', (await data()).emergency.flatMap(a => a.requests).find(r => r.id === 'emr-4').status === 'declined');
    await go('#/activity');
    await page.getByLabel('Month').selectOption('2025-06'); await settled();
    record('Activity month picker', page.url().endsWith('#/activity?month=2025-06'));

    // A denied vault and a request for an Infra operation from the page.
    await go('#/item/item-1');
    record('A denied vault shows the App error', await page.getByText('You cannot open this vault').count() === 1);
    const refused = await page.evaluate(async () => (await fetch('/api/call', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name:'env.snapshot', arguments:{}})})).status);
    record('The page cannot call an Infra operation', refused === 403);

    // The same pages on a phone: nothing wider than the screen, and the page's own content
    // starts on the first screen rather than below the navigation and filters.
    const phone = await (await browser.newContext({viewport:{width:390, height:844}, isMobile:true, hasTouch:true})).newPage();
    phone.setDefaultTimeout(8000);
    phone.on('pageerror', e => errors.push(e.message));
    const phoneSettled = () => phone.locator('#app[aria-busy=false]').waitFor();
    await phone.goto(host.accessUrl); await phoneSettled();
    for (const [name, hash] of Object.entries(pairs)) {
      await phone.evaluate(h => { location.hash = h; }, hash); await phoneSettled();
      const fit = await phone.evaluate(() => {
        const first = document.querySelector('#content').querySelector('.list-pane, .detail-pane, .card, .page > *, .report-grid, .empty');
        return {width:document.documentElement.scrollWidth, view:innerWidth, top:first ? first.getBoundingClientRect().top : Infinity};
      });
      record(name + ' page fits a 390-pixel phone screen', fit.view === 390 && fit.width <= 390);
      record(name + ' page content starts on the first phone screen', fit.top < 600);
      await phone.screenshot({path:path.join(out, 'phone-' + name + '.png')});
    }
    await phone.getByRole('link', {name:'Reports', exact:true}).tap(); await phoneSettled();
    record('The phone navigation strip opens a page', phone.url().endsWith('#/reports'));
    await phone.evaluate(() => { location.hash = '#/item/item-17'; }); await phoneSettled();
    await phone.getByRole('button', {name:'Reveal', exact:true}).first().tap();
    const box = await phone.locator('dialog[open]').boundingBox();
    record('A dialog fits the phone screen', box && box.x >= 0 && box.x + box.width <= 390);
    await phone.locator('dialog[open]').getByRole('button', {name:'Cancel', exact:true}).tap();
    record('No unhandled script errors', errors.length === 0);
    report.passed = true;
  } finally {
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    await browser.close(); await agent.close(); await infra.close(); await host.close();
  }
  console.log(checks.length + ' browser checks passed. Screenshots and report in ' + out);
})().catch(error => { console.error(error); process.exitCode = 1; });
