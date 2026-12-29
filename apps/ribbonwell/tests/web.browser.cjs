#!/usr/bin/env node
'use strict';
// Browser acceptance for Ribbonwell's page on the shared Web Host: real clicks in Chromium, and every
// write read back through a separate Infra MCP connection. Needs the PALE checkout and its Playwright.
// With --evidence the screenshots of each step are written to evidence/screens/ (see evidence/README.md).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
let root = __dirname;
while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) { const parent = path.dirname(root); if (parent === root) throw Error('Run inside the public PALE checkout.'); root = parent; }
const {chromium} = require('playwright');
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const registry = path.resolve(__dirname, '../registry.json'), APP = 'ribbonwell';
const evidence = process.argv.includes('--evidence');
const out = evidence ? path.resolve(__dirname, '../evidence/screens') : path.resolve(process.env.RIBBONWELL_WEB_REPORT_DIR || path.join(root, '.artifacts/ribbonwell-web'));
const checks = [], shots = [];
const check = (name, ok = true) => { assert.ok(ok, name); checks.push(name); };

(async () => {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ribbonwell-web-'));
  const browser = await chromium.launch({headless: true});
  let host, readOnly, empty, infra;
  try {
    host = await start({app: APP, registry, stateDir, run: 'browser'});
    infra = new Client(APP, 'infra', host.run, stateDir, 'ribbonwell-web-inspector', {registry}); await infra.initialize();
    const snapshot = async () => infra.call('env.snapshot'), data = async () => (await snapshot()).snapshot.data;
    const context = await browser.newContext({viewport: {width: 1280, height: 900}}), page = await context.newPage(); page.setDefaultTimeout(10000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const consoleErrors = []; page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    const settle = async (p = page) => { await p.waitForFunction(() => /Signed in|Saved/.test(document.querySelector('#status').textContent)); };
    const view = async id => { await page.click('[data-view=' + id + ']'); await settle(); await page.waitForTimeout(150); };
    const openRecord = async id => { await page.click('[data-record-id="' + id + '"]'); await settle(); await page.waitForTimeout(150); };
    const itemCard = id => page.locator('article', {has: page.locator('[data-item-id="' + id + '"]')});
    const claimCard = id => page.locator('article', {has: page.locator('h3[data-claim-id="' + id + '"]')});
    const save = async () => { await page.click('dialog button[type=submit]'); await page.waitForFunction(() => !document.querySelector('dialog').open); await settle(); };
    const formOpen = () => page.waitForSelector('dialog[open] form');
    const shot = async (name, what, full = false) => { const dialogOpen = await page.evaluate(() => document.querySelector('dialog').open); await page.screenshot({path: path.join(out, name + '.png'), fullPage: full && !dialogOpen}); shots.push({file: name + '.png', what, revision: (await snapshot()).version.revision}); };

    await page.goto(host.accessUrl); await settle();
    check('The page opens on Home and names the signed-in member and the App time in the household zone', /Priya Raman/.test(await page.textContent('#status')) && /Nov 18, 2026, 12:00 PM Eastern Time/.test(await page.textContent('#status')) && !/America\/New_York/.test(await page.textContent('#status')));
    check('The access token is removed from the address bar', !page.url().includes('access='));
    check('Home is organised by group and shows what is coming up', /Raman family/.test(await page.textContent('.detail')) && /Tuesday supper club/.test(await page.textContent('.detail')) && /December 19, 2026/.test(await page.textContent('.detail')) &&
      /Tomas Varga: Birthday/.test(await page.textContent('.detail')) && await page.locator('[data-home-list]').count() === 15);
    await shot('w1-01-home', 'W1: Home, by group, with the coming occasions and exchanges', true);

    // W2: the member's own list. Claims on it are never shown.
    await view('lists');
    check('The lists are grouped by group and the own list opens first', /Priya Raman’s list/.test(await page.textContent('.detail h2')) && await page.locator('.collection [data-record-id]').count() === 15);
    check('The own list says claims are hidden and shows no claim line and no Reserve button', await page.locator('[data-own-notice]').count() === 1 && await page.locator('.detail p[data-claim-id]').count() === 0 &&
      await page.locator('.detail [data-action="claims.reserve"]').count() === 0 && await page.locator('.detail [data-badge=hidden]').count() > 0);
    await shot('w2-01-own-list', 'W2: the member\'s own list; every card says claims are hidden', true);
    const hostile = '<img src=x onerror="window.injected=true">';
    await page.click('[data-action="items.add"]'); await formOpen(); await page.click('dialog button[type=submit]');
    const alert = () => page.textContent('dialog [role=alert]');
    check('An empty required field is refused by the form itself, in plain words', await alert() === 'Enter a name.' && await page.getAttribute('dialog [name=name]', 'aria-invalid') === 'true');
    await page.fill('dialog [name=name]', 'x'); await page.fill('dialog [name=quantity]', '40'); await page.click('dialog button[type=submit]');
    check('A quantity out of range is refused by the form', await alert() === 'Enter how many, from 1 to 20.');
    await page.fill('dialog [name=quantity]', '1');
    check('A field error goes away as soon as the value is right again', await alert() === '' && await page.getAttribute('dialog [name=quantity]', 'aria-invalid') === 'false');
    check('The item form asks for the shop by name and has no field for a link', await page.locator('dialog [name=store]').count() === 1 && await page.locator('dialog [name=url]').count() === 0 && !(await data()).items.some(i => i.name === 'x'));
    await page.fill('dialog [name=name]', hostile); await page.fill('dialog [name=price]', '21.50');
    await shot('w2-02-add-item-form', 'W2: the Add item form (price in dollars)');
    await save();
    let added = (await data()).items.find(i => i.name === hostile);
    check('Add item stores the item the form described, with the price in cents', added && added.list_id === 'lst-priya-family' && added.price_cents === 2150 && added.status === 'listed' && added.url === null);
    check('Text that looks like HTML is shown as text and never runs', (await page.locator('[data-item-id="' + added.item_id + '"]').textContent()).startsWith(hostile) && await page.evaluate(() => window.injected === undefined) && await page.locator('.detail img').count() === 0);
    await itemCard(added.item_id).locator('[data-action="items.update"]').click(); await formOpen(); await page.fill('dialog [name=name]', 'Trail running vest'); await page.fill('dialog [name=variant]', 'size M'); await save();
    added = (await data()).items.find(i => i.item_id === added.item_id);
    check('Edit changes the same item', added.name === 'Trail running vest' && added.variant === 'size M' && added.price_cents === 2150);
    await itemCard(added.item_id).locator('[data-action="items.remove"]').click(); await formOpen(); await save();
    check('Remove marks the item removed and hides it', (await data()).items.find(i => i.item_id === added.item_id).status === 'removed' && await page.locator('[data-item-id="' + added.item_id + '"]').count() === 0);
    await page.check('#show-removed'); await settle(); await page.waitForSelector('[data-item-id="' + added.item_id + '"]');
    await itemCard(added.item_id).locator('[data-action="items.restore"]').click(); await formOpen(); await save();
    check('Put back lists it again', (await data()).items.find(i => i.item_id === added.item_id).status === 'listed');
    await page.click('[data-action="items.add"]'); await formOpen(); await page.fill('dialog [name=name]', ' trail RUNNING vest '); await page.click('dialog button[type=submit]');
    await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.includes('already has that name'));
    await shot('w2-03-refused-name', 'W2, refused: a second item with the same name stays in the form, said in words');
    check('A refusal shows no code', !/[\[\]_]/.test(await alert()));
    check('A refused write stays visible in the form and changes nothing', (await data()).items.filter(i => /trail running vest/i.test(i.name)).length === 1);
    await page.click('dialog button[type=button]');

    // W3: someone else's list. Reserve, buy, release.
    await openRecord('lst-tomas-family');
    const skillet = (await data()).items.find(i => i.name === 'No.8 Cast Iron Skillet');
    check('A fully claimed item shows a Reserved badge and who holds it, and offers no Reserve button', await itemCard(skillet.item_id).locator('[data-badge=taken]').textContent() === 'Reserved' &&
      /Kamala Raman reserved it, held until November 29, 2026\./.test(await itemCard(skillet.item_id).textContent()) && await itemCard(skillet.item_id).locator('[data-action="claims.reserve"]').count() === 0);
    await shot('w3-01-others-list', 'W3: Tomas\'s list as gift cards, with Reserved and Purchased badges and who is giving', true);
    const now = await data(), free = now.items.find(i => i.list_id === 'lst-tomas-family' && i.status === 'listed' && i.quantity_wanted === 1 && !now.claims.some(c => c.item_id === i.item_id && c.status !== 'released'));
    await itemCard(free.item_id).locator('[data-action="claims.reserve"]').click(); await formOpen(); await page.fill('dialog [name=note]', 'Check the color first.');
    await shot('w3-02-reserve-form', 'W3: the Reserve form');
    await save();
    let claim = (await data()).claims.find(c => c.item_id === free.item_id && c.member_id === 'mem-priya');
    check('Reserve creates the claim with a 14-day hold and the private note', claim && claim.status === 'reserved' && claim.note === 'Check the color first.' && Date.parse(claim.reserved_until) - Date.parse(claim.created_at) === 14 * 86400000);
    check('After reserving, the card shows Reserved and no second Reserve button', await itemCard(free.item_id).locator('[data-badge=taken]').count() === 1 && await itemCard(free.item_id).locator('[data-action="claims.reserve"]').count() === 0);
    await view('claims');
    check('My shopping shows who the gift is for, its price and shop, grouped by state', /For\s*Tomas Varga/.test(await claimCard(claim.claim_id).textContent()) && /Price\s*(\$|no price)/.test(await claimCard(claim.claim_id).textContent()) &&
      /To buy \(\d+\)/.test(await page.textContent('.detail')) && /Lapsed holds \(\d+\)/.test(await page.textContent('.detail')));
    check('Changes by the owner and exchange gifts are worded for a person', /Gift for\s*Family draw 2025/.test(await page.textContent('.detail')) && !/exc-family-2025|price_cents/.test(await page.textContent('.detail')));
    await shot('w3-03-my-shopping', 'W3: My shopping, with the recipient, price, shop and hold date of each claim', true);
    await claimCard(claim.claim_id).locator('button', {hasText: 'Mark purchased'}).click(); await formOpen(); await save();
    check('Mark purchased is stored', (await data()).claims.find(c => c.claim_id === claim.claim_id).status === 'purchased');
    await claimCard(claim.claim_id).locator('[data-action="claims.release"]').click(); await formOpen();
    await shot('w3-04-release-confirm', 'W3, confirmation: releasing a claim');
    await save();
    check('Release is stored', (await data()).claims.find(c => c.claim_id === claim.claim_id).status === 'released');

    // W4: join an exchange, create one, and try to draw too early.
    await view('exchanges'); await openRecord('exc-family-cookies');
    await page.click('.detail [data-action="exchanges.join"]'); await formOpen(); await save();
    check('Join is stored', (await data()).exchanges.find(x => x.exchange_id === 'exc-family-cookies').participant_ids.includes('mem-priya'));
    await page.locator('[data-action="exchanges.create"]', {hasText: 'New exchange in Raman family'}).click(); await page.waitForSelector('.detail form [name=name]');
    check('Starting an exchange has a page of its own with its own address and its own tab title', /#\/exchanges\/new\/grp-/.test(page.url()) && await page.title() === 'Start a gift exchange · Ribbonwell');
    // A join-by date already past (the App clock is 18 November 2026) is refused by the form, and nothing is created.
    await page.fill('.detail [name=name]', 'Raman family draw'); await page.fill('.detail [name=budget]', '40'); await page.fill('.detail [name=join_by]', '2026-11-01T12:00'); await page.fill('.detail [name=date]', '2026-12-15T12:00');
    await page.click('.detail form button[type=submit]'); await page.waitForFunction(() => /later than now/.test(document.querySelector('.detail [role=alert]').textContent));
    check('A join-by date in the past is refused by the form in words, and nothing is created', /^The join-by date must be later than now\. It is now /.test(await page.textContent('.detail [role=alert]')) && !(await data()).exchanges.some(x => x.name === 'Raman family draw'));
    await page.fill('.detail [name=join_by]', '2026-11-30T23:59'); await page.fill('.detail [name=date]', '2026-12-24T18:00');
    await page.selectOption('.detail [name=a0]', 'mem-priya'); await page.selectOption('.detail [name=b0]', 'mem-tomas');
    await shot('w4-01-new-exchange-form', 'W4: the New exchange form (dollars, date pickers, exclusions chosen by name)');
    await page.click('.detail form button[type=submit]'); await page.waitForSelector('.detail [data-exchange-id]'); await settle();
    const made = (await data()).exchanges.find(x => x.name === 'Raman family draw');
    check('New exchange is stored with dollars as cents, zone offsets on the dates and the exclusion chosen by name', made && made.organizer_member_id === 'mem-priya' && JSON.stringify(made.exclusions) === '[["mem-priya","mem-tomas"]]' && made.budget_cents === 4000 &&
      made.join_by === '2026-11-30T23:59:00-05:00' && made.exchange_date === '2026-12-24T18:00:00-05:00');
    check('The organizer sees in words why a draw is not ready', /Not ready to draw: at least three people must join\./.test(await page.textContent('.detail')) && /Must not draw each other\s*Priya Raman and Tomas Varga/.test(await page.textContent('.detail')));
    const drawButton = page.locator('.detail [data-action="exchanges.draw"]');
    check('While the draw cannot run, Draw names is off and points to the reason shown above it', await drawButton.isDisabled() && await drawButton.getAttribute('aria-describedby') === 'draw-why' && /at least three/.test(await page.textContent('#draw-why')));
    await drawButton.click({force: true}); await settle();
    check('Pressing the switched-off Draw names opens nothing and draws nothing', !(await page.evaluate(() => document.querySelector('dialog').open)) && (await data()).exchanges.find(x => x.exchange_id === made.exchange_id).drawn_at === null);
    await shot('w4-02-refused-draw', 'W4: Draw names is off while fewer than three people have joined, with the reason above it');
    await shot('w4-03-exchange', 'W4: the new exchange, with why it is not ready to draw', true);
    // Join, leave (with its confirmation), join again; two others join through Infra; then a draw that succeeds.
    const mine = async () => (await data()).exchanges.find(x => x.exchange_id === made.exchange_id);
    await page.click('.detail [data-action="exchanges.join"]'); await formOpen(); await save();
    await page.click('.detail [data-action="exchanges.leave"]'); await formOpen();
    check('Leave asks first and changes nothing until confirmed', /Leave “Raman family draw”\?/.test(await page.textContent('dialog h2')) && (await mine()).participant_ids.includes('mem-priya'));
    await shot('w4-05-leave-confirm', 'W4: Leave asks for confirmation');
    await save();
    check('Confirming Leave removes the member', !(await mine()).participant_ids.includes('mem-priya') && /have not joined/.test(await page.textContent('.detail')));
    await page.click('.detail [data-action="exchanges.join"]'); await formOpen(); await save();
    for (const [n, who] of ['mem-kamala', 'mem-dev'].entries()) await infra.call('env.apply_event', {expected_version: (await snapshot()).version, event: {event_id: 'web-join-' + n, at: '2026-11-20T10:0' + n + ':00-05:00', operation: 'ribbonwell.exchange.member_changed',
      payload: {actor_member_id: who, exchange_id: made.exchange_id, change: 'joined'}}});
    await page.click('#refresh'); await settle();
    check('With three people the page says the draw is ready', /Ready to draw\./.test(await page.textContent('.detail')));
    await page.click('.detail [data-action="exchanges.draw"]'); await formOpen(); await save();
    const drawn = await mine();
    check('A draw with three people succeeds: everyone gives once, nobody to themselves, and the member sees only her own giftee', drawn.drawn_at !== null && drawn.assignments.length === 3 && drawn.assignments.every(a => a.giver !== a.receiver) &&
      await page.locator('[data-giftee]').count() === 1 && await page.locator('.detail [data-action="exchanges.draw"]').count() === 0);
    const clear = () => page.evaluate(() => [...document.querySelectorAll('.rw-sheet .metadata-line')].every(l => { const a = l.children[0].getBoundingClientRect(), b = l.children[1].getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(l.children[0]);
      return [...r.getClientRects()].every(x => x.right <= b.left + 0.5 || x.bottom <= b.top + 0.5) && a.right <= b.left + 0.5; }));
    check('On an exchange page no label runs into its value', /Must not draw each other/.test(await page.textContent('.rw-sheet')) && await clear());
    await shot('w4-06-drawn', 'W4: after a successful draw, with the member\'s own giftee only', true);
    await openRecord('exc-friends-potluck');
    check('After a draw the member sees only her own giftee', await page.locator('[data-giftee]').count() === 1 && /Only you can see this\./.test(await page.textContent('.detail')));

    // Reload keeps committed state; an Infra event appears after Refresh.
    await page.reload(); await settle();
    check('A reload shows the same committed state', /Raman family draw/.test(await page.textContent('.collection')));
    check('Infra applies a scenario event', (await infra.call('env.apply_event', {expected_version: (await snapshot()).version, event: {...require('../examples/scenario.json')}})).status === 'committed');
    await view('notifications');
    check('The event\'s notification appears after a refresh, with a readable label', /Festival Stripe Wool Socks - Blue/.test(await page.locator('.detail article').first().textContent()) && /New item/.test(await page.locator('.detail article').first().textContent()) &&
      !/item\.added/.test(await page.textContent('.detail')));
    await shot('w1-02-notifications', 'W1: the notification log, newest first');

    // A stale form reports the conflict and changes nothing.
    await view('lists'); await openRecord('lst-priya-family');
    await itemCard(added.item_id).locator('[data-action="items.update"]').click(); await formOpen(); await page.fill('dialog [name=note]', 'written in a stale form');
    await infra.call('env.apply_event', {expected_version: (await snapshot()).version, event: {event_id: 'web-stale', at: '2026-11-24T20:00:00-05:00', operation: 'ribbonwell.item.changed', payload: {actor_member_id: 'mem-tomas', item_id: 'itm-tomas-031', patch: {note: 'Dishwasher safe.'}}}});
    const mid = JSON.stringify(await data());
    await page.click('dialog button[type=submit]');
    await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.includes('changed since the form opened'));
    await shot('w2-04-stale-form', 'W2, stale: a form opened before another change reports the conflict and saves nothing');
    check('A form opened before another change reports the conflict and saves nothing', JSON.stringify(await data()) === mid && await page.evaluate(() => document.querySelector('dialog').open));
    await page.click('dialog button[type=button]');

    // A retry after a lost response has exactly one effect.
    await page.click('#refresh'); await settle();
    await page.click('[data-action="items.add"]'); await formOpen(); await page.fill('dialog [name=name]', 'Lost-response candle');
    let dropped = 0;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (body.name === 'ribbonwell.items.add' && dropped === 0) { dropped = 1; await route.fetch(); return route.abort(); }   // the server commits; the browser never hears back
      return route.continue();
    });
    await page.click('dialog button[type=submit]');
    await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.length > 0);
    check('The write was committed although its response was lost', (await data()).items.filter(i => i.name === 'Lost-response candle').length === 1);
    await save();
    await page.unroute('**/api/call');
    check('The unchanged retry reuses its request ID: still exactly one item', (await data()).items.filter(i => i.name === 'Lost-response candle').length === 1 && /Lost-response candle/.test(await page.textContent('.detail')));

    // Management stays out of reach, even when requested directly from the page.
    const direct = await page.evaluate(async () => { const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'env.snapshot', arguments: {}})}); return {status: r.status, body: await r.json()}; });
    check('A direct env.snapshot request from the page is refused', direct.status === 403 && !('snapshot' in direct.body));
    check('The page offers no management control', await page.locator('text=/snapshot|load seed|reset|apply event/i').count() === 0);

    // Narrow layout.
    // Every page has its own address: direct links, back, forward and reload return the same page; the other controls of the bar work.
    const h2 = text => page.waitForFunction(t => document.querySelector('.detail h2')?.textContent.includes(t) && /Signed in/.test(document.querySelector('#status').textContent), text);
    await page.goto(host.url + '/#/lists/lst-tomas-family'); await h2('Tomas Varga’s list');
    check('A direct link opens that page', page.url().endsWith('#/lists/lst-tomas-family') && await page.locator('[data-record-id="lst-tomas-family"]').getAttribute('aria-pressed') === 'true');
    await page.selectOption('#sort-items', 'low'); await settle();
    const prices = (await page.locator('.detail article .rw-price strong').allTextContents()).filter(t => t.startsWith('$')).map(t => Number(t.slice(1)));
    check('Sort by price reorders the rows', prices.length > 3 && prices.every((p, n) => n === 0 || p >= prices[n - 1]));
    await page.selectOption('#sort-items', 'list'); await settle();
    await page.click('[data-view=claims]'); await h2('Shopping list');
    await page.goBack(); await h2('Tomas Varga’s list');
    await page.goForward(); await h2('Shopping list');
    await page.reload(); await h2('Shopping list');
    check('Back, forward and reload return the same page', page.url().endsWith('#/claims'));
    await page.fill('.rw-find input', 'meera'); await page.press('.rw-find input', 'Enter'); await h2('Meera Raman’s list');
    check('Find a member opens that person’s list', page.url().includes('#/lists/'));
    await page.fill('.rw-find input', 'nobody here'); await page.press('.rw-find input', 'Enter'); await h2('Members matching “nobody here”');
    check('Find says so when nobody matches', /Nobody in your groups has a name like that\./.test(await page.textContent('.detail')) && await page.locator('[data-find-list]').count() === 0);
    await page.fill('.rw-find input', 'raman'); await page.press('.rw-find input', 'Enter'); await h2('Members matching “raman”');
    const offered = await page.locator('[data-find-list]').count();
    await shot('w1-04-find-choice', 'W1: a search that matches several members offers a choice');
    await page.locator('[data-find-list]', {hasText: 'Dev Raman'}).first().click(); await h2('Dev Raman’s list');
    check('A search that matches several members offers each one and opens the one chosen', offered > 2 && page.url().includes('#/lists/'));
    await page.goto(host.url + '/#/lists/lst-nowhere'); await h2('Wish list not found');
    check('An unknown list address says not found and shows no other list', await page.locator('[data-not-found]').count() === 1 && await page.locator('[data-item-id]').count() === 0 && await page.title() === 'Wish list not found · Ribbonwell');
    await shot('w1-05-not-found', 'W1: an unknown list address');
    await page.goto(host.url + '/#/exchanges/exc-nowhere'); await h2('Gift exchange not found');
    check('An unknown exchange address says not found', await page.locator('[data-not-found]').count() === 1 && await page.locator('[data-exchange-id]').count() === 0);
    await page.goto(host.url + '/#/lists/%E0%A4%A'); await h2('Wish list not found');
    check('A malformed address says not found, with no raw error', await page.locator('[data-not-found]').count() === 1 && !/malformed/i.test(await page.textContent('#status')));
    await page.goto(host.url + '/#/lists/lst-tomas-family'); await h2('Tomas Varga’s list');
    const outside = async () => page.evaluate(() => [...document.querySelectorAll('a[href]')].filter(a => /^https?:/i.test(a.getAttribute('href')) || a.target === '_blank').length + (/https?:\/\//.test(document.querySelector('#app').textContent) ? 1 : 0));
    const stored = (await data()).items.filter(i => i.list_id === 'lst-tomas-family' && i.url).length, shops = await page.locator('[data-shop]').allTextContents();
    check('An item names its shop as plain text: the page shows no product address and links to no outside page', stored > 0 && shops.length > 0 && shops.every(t => t.trim() && !/↗|http/.test(t)) && await outside() === 0);
    await page.click('[data-view=claims]'); await h2('Shopping list'); const onShopping = await outside();
    await page.goto(host.url + '/#/lists/lst-priya-family'); await h2('Priya Raman’s list'); const ownItem = (await data()).items.find(i => i.list_id === 'lst-priya-family' && i.url && i.status === 'listed');
    const keptId = ownItem.item_id, keptUrl = ownItem.url;
    await itemCard(keptId).locator('[data-action="items.update"]').click(); await formOpen(); const formShowsLink = await page.evaluate(() => [...document.querySelectorAll('dialog input, dialog textarea')].some(f => /https?:/.test(f.value)));
    await page.fill('dialog [name=note]', 'Any color is fine.'); await save(); const kept = (await data()).items.find(i => i.item_id === keptId);
    check('No other page or form shows a product address, and an edit leaves the stored source address as it was', onShopping === 0 && !formShowsLink && keptUrl && kept.url === keptUrl && kept.note === 'Any color is fine.' && await outside() === 0);
    await page.goto(host.url + '/#/lists/lst-tomas-family'); await h2('Tomas Varga’s list');
    check('The tab title is the page and the App name only', await page.title() === 'Wish lists · Ribbonwell');
    await page.evaluate(() => scrollTo(0, 2000)); await page.click('[data-view=claims]'); await h2('Shopping list');
    check('A new page starts at its top', await page.evaluate(() => scrollY === 0 && document.querySelector('.detail').scrollTop === 0));
    await page.setViewportSize({width: 800, height: 900}); await page.goto(host.url + '/#/lists/lst-tomas-family'); await h2('Tomas Varga’s list');
    check('At 800 px no row label or button breaks inside a word', await page.evaluate(() => [...document.querySelectorAll('.rw-row .metadata-line span, .rw-actions button, .rw-row h3 .tag')].every(n => { const r = document.createRange(); r.selectNodeContents(n); return r.getClientRects().length <= 1; })));
    await shot('w1-06-width-800', 'W1: a list at 800 px wide', true);
    await page.setViewportSize({width: 1280, height: 900});
    await page.click('.rw-account'); await page.waitForSelector('.rw-drawer.open');
    await page.locator('.rw-drawer a', {hasText: 'My shopping list'}).click(); await h2('Shopping list');
    check('The account panel opens, its links work and it closes', await page.locator('.rw-drawer.open').count() === 0);
    check('While closed, the account panel is inert and hidden, so Tab never reaches its links', await page.evaluate(() => { const d = document.querySelector('.rw-drawer'); return d.inert && getComputedStyle(d).visibility === 'hidden'; }));
    const icon = await page.request.get(host.url + '/favicon.svg');
    check('The tab icon is served by the Host as an App file', icon.status() === 200 && /image\/svg\+xml/.test(icon.headers()['content-type']) && await page.locator('link[rel=icon][href="/favicon.svg"]').count() === 1);
    for (const address of ['#/find', '#/find/%20', '#/find/%E0%A4%A']) { await page.goto(host.url + '/' + address); await h2('All wish lists'); }
    check('An empty or unreadable search address shows all wish lists, not empty quotes', !/“”/.test(await page.textContent('.detail')));
    await page.goto(host.url + '/#/find/kamala'); await h2('Members matching');
    check('One match reads "1 wish list", and no count reads "1 items", "1 wish lists" or "1 people"', /\b1 wish list\. Choose one\./.test(await page.textContent('.detail')) &&
      !/\b1 (items|wish lists|people)\b/.test(await page.textContent('body')));
    { const rows = await data(), lapsed = rows.claims.find(c => c.member_id === 'mem-priya' && c.status === 'reserved' && Date.parse(c.reserved_until) < Date.parse('2026-11-18T12:00:00-05:00'));
      const it = rows.items.find(i => i.item_id === lapsed.item_id);
      await page.goto(host.url + '/#/lists/' + it.list_id); await h2('’s list');
      const row = itemCard(it.item_id);
      check('While her own hold has lapsed, Reserve is not offered and the row points to My shopping', await row.locator('[data-lapsed]').count() === 1 && /Your hold has lapsed/.test(await row.textContent()) &&
        await row.locator('[data-action="claims.reserve"]').count() === 0 && !/\(the hold has lapsed\)|Your hold on/.test(await row.textContent()));
      await row.evaluate(n => n.scrollIntoView({block: 'center'})); await shot('w3-06-lapsed-hold', 'W3: an item whose own hold has lapsed; Reserve is not offered'); }
    { const rows = await data(), itemOf = c => rows.items.find(i => i.item_id === c.item_id), listOf = c => rows.lists.find(l => l.list_id === itemOf(c).list_id);
      const c = rows.claims.find(c => c.member_id === 'mem-priya' && c.status !== 'released' && !c.changed_fields.length && !c.for_exchange_id && itemOf(c).status === 'listed' && !listOf(c).managed_by && listOf(c).owner_member_id !== 'mem-noor');
      const it = itemOf(c), l = listOf(c);
      await infra.call('env.apply_event', {expected_version: (await snapshot()).version, event: {event_id: 'web-removed', at: '2026-11-24T21:00:00-05:00', operation: 'ribbonwell.item.changed', payload: {actor_member_id: l.owner_member_id, item_id: it.item_id, removed: true}}});
      await page.goto(host.url + '/#/claims'); await h2('Shopping list');
      check('When the only change is the removal, My shopping says "it was taken off the list" with no empty "changed"', /Since you claimed it, it was taken off the list\./.test(await claimCard(c.claim_id).textContent()));
      await claimCard(c.claim_id).locator('button', {hasText: 'Edit'}).click(); await formOpen();
      check('"Gift for an exchange" offers only exchanges where the list owner is her giftee', (await page.locator('dialog select[name=exchange] option').allTextContents()).join('|') === 'Not for an exchange');
      check('A claim on a removed item offers no new hold date', await page.locator('dialog [name=until]').count() === 0);
      // Its count can be kept or lowered, not raised: the form refuses more and nothing changes.
      await page.fill('dialog [name=quantity]', String(c.quantity + 1)); await page.click('dialog button[type=submit]');
      await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.length > 0);
      check('The count of a claim on a removed item cannot be raised in the form', (await alert()) === 'Enter how many, from 1 to ' + c.quantity + '.' &&
        (await data()).claims.find(x => x.claim_id === c.claim_id).quantity === c.quantity);
      await page.click('dialog button:has-text("Cancel")'); await page.waitForFunction(() => !document.querySelector('dialog').open); }
    // A change by a list manager (Tomas manages Arun's list) is not credited to the owner: the line names nobody.
    await infra.call('env.apply_event', {expected_version: (await snapshot()).version, event: {event_id: 'web-manager', at: '2026-11-24T21:05:00-05:00', operation: 'ribbonwell.item.changed', payload: {actor_member_id: 'mem-tomas', item_id: 'itm-arun-004', patch: {price_cents: 4200}}}});
    await page.goto(host.url + '/#/home'); await h2('Raman family'); await page.goto(host.url + '/#/claims'); await h2('Shopping list');
    check('A manager\'s change shows in My shopping without naming the owner', /Since you claimed it, the price was changed\./.test(await claimCard('clm-priya-005').textContent()) && !/Arun Raman-Varga changed/.test(await claimCard('clm-priya-005').textContent()));
    await page.goto(host.url + '/#/nowhere'); await h2('Raman family');
    check('An unknown address opens Groups', await page.locator('[data-view=home][aria-current=page]').count() === 1);
    // Two failures are caused on purpose above: the dropped response of the retry check and the refused management request.
    check('The browser console shows no error except the two this test causes on purpose', consoleErrors.filter(t => !/ERR_FAILED|403 \(Forbidden\)/.test(t)).length === 0 && consoleErrors.length <= 2);
    await page.goto(host.url + '/#/lists/lst-priya-family'); await h2('Priya Raman’s list');
    await page.setViewportSize({width: 390, height: 800}); await page.click('#refresh'); await settle();
    check('At 390 px nothing overflows sideways', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('w1-03-narrow', 'W1: the own list at 390 px wide');
    await page.goto(host.url + '/#/exchanges/' + made.exchange_id); await h2('Raman family draw');
    check('At 390 px the exchange labels still clear their values and nothing overflows', await clear() && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('w4-07-exchange-narrow', 'W4: the drawn exchange at 390 px wide', true);
    // Re-review of 19 December: her own change to an item she claimed is not reported back to her as the owner's.
    await page.goto(host.url + '/#/lists/lst-leela-family'); await h2('Leela Raman-Varga’s list');
    await itemCard('itm-leela-002').locator('[data-action="items.update"]').click(); await formOpen();
    await page.fill('dialog [name=price]', '7.99'); await save();
    await page.goto(host.url + '/#/claims'); await h2('Shopping list');
    check('Her own price change on a list she manages does not show as the owner\'s change in My shopping', (await data()).items.find(i => i.item_id === 'itm-leela-002').price_cents === 799 &&
      await claimCard('clm-priya-001').locator('[data-changed]').count() === 0);
    check('No JavaScript error was raised', errors.length === 0);

    // A read-only profile: the same page shows no write control.
    readOnly = await start({app: APP, registry, stateDir, run: 'browser-readonly', profile: 'scenario'});
    const quiet = await context.newPage(); quiet.setDefaultTimeout(10000); await quiet.goto(readOnly.accessUrl); await settle(quiet);
    check('Under the read-only profile the page offers no write button', await quiet.locator('[data-action]').count() === 0 && await quiet.locator('[data-home-list]').count() === 15);

    // Empty states: an account whose lists hold nothing and whose member has claimed nothing.
    empty = await start({app: APP, registry, stateDir, run: 'browser-empty'});
    const bare = new Client(APP, 'infra', empty.run, stateDir, 'ribbonwell-web-empty', {registry}); await bare.initialize();
    const s = structuredClone(require('../fixtures/minimal.json')); Object.assign(s, {items: [], claims: [], exchanges: [], notifications: [], activity: []});
    const loaded = await bare.call('env.load_seed', {expected_version: (await bare.call('env.snapshot')).version, request_id: 'empty-seed', data: s, binding: require('../fixtures/binding.json'), policies: require('../fixtures/policies.json'), virtual_now: require('../fixtures/clock.json').initial_time});
    await bare.close();
    const blank = await context.newPage(); blank.setDefaultTimeout(10000); await blank.setViewportSize({width: 1280, height: 900}); await blank.goto(empty.accessUrl); await settle(blank);
    await blank.click('[data-view=lists]'); await settle(blank); await blank.waitForSelector('.detail .empty');
    const emptyList = await blank.textContent('.detail .empty');
    await blank.screenshot({path: path.join(out, 'w2-05-empty-list.png')}); shots.push({file: 'w2-05-empty-list.png', what: 'W2, empty: a list with nothing on it yet', revision: 0});
    await blank.click('[data-view=claims]'); await settle(blank); await blank.waitForSelector('.detail .empty');
    await blank.screenshot({path: path.join(out, 'w3-05-empty-shopping.png')}); shots.push({file: 'w3-05-empty-shopping.png', what: 'W3, empty: My shopping with no claims', revision: 0});
    await blank.click('[data-view=exchanges]'); await settle(blank);
    check('Empty lists, an empty shopping view and no exchanges each say so', loaded.status === 'ready' && emptyList === 'Nothing on this list yet.' && /No exchanges\./.test(await blank.textContent('.detail')));
    await blank.screenshot({path: path.join(out, 'w4-04-empty-exchanges.png')}); shots.push({file: 'w4-04-empty-exchanges.png', what: 'W4, empty: no exchanges yet', revision: 0});

    // Edit exchange sends only what changed: a fourth exclusion and a join-by time with seconds survive an edit of the budget alone.
    const agentX = new Client(APP, 'agent', host.run, stateDir, 'ribbonwell-web-agent', {registry}); await agentX.initialize(); globalThis.__agentX = agentX;
    let kx = 0; const writeX = async (name, args) => agentX.call(APP + '.' + name, {...args, expected_version: (await snapshot()).version, request_id: 'web-edit-' + (++kx)});
    const pairsX = [['mem-priya', 'mem-tomas'], ['mem-leela', 'mem-arun'], ['mem-kamala', 'mem-dev'], ['mem-meera', 'mem-ravi']];
    const fourX = (await writeX('exchanges.create', {id: 'grp-family', exchange: {name: 'Four exclusions', budget_cents: 2500, join_by: '2026-12-01T23:59:59-05:00', exchange_date: '2026-12-20T18:00:00-05:00', exclusions: pairsX}})).id;
    const storedX = async id => (await data()).exchanges.find(x => x.exchange_id === id);
    await page.goto(host.accessUrl); await settle(); await page.evaluate(h => { location.hash = h; }, '#/exchanges/' + fourX); await page.waitForSelector('.detail [data-exchange-id="' + fourX + '"]'); await settle();
    await page.click('.detail [data-action="exchanges.update"]'); await formOpen();
    check('Edit exchange shows every stored exclusion and one empty row to add another', await page.locator('dialog select[name^=a]').count() === 5 && await page.inputValue('dialog [name=a3]') === 'mem-meera' && await page.inputValue('dialog [name=b3]') === 'mem-ravi');
    await page.click('dialog button[type=submit]'); await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.length > 0);
    check('Saving an unchanged exchange is refused by the form, and nothing is written', await page.textContent('dialog [role=alert]') === 'Nothing was changed.' && (await storedX(fourX)).budget_cents === 2500);
    await page.fill('dialog [name=budget]', '30'); await save();
    let afterX = await storedX(fourX);
    check('Changing only the budget keeps all four exclusions and the join-by time to the second', afterX.budget_cents === 3000 && JSON.stringify(afterX.exclusions) === JSON.stringify(pairsX.map(p => [...p].sort())) && afterX.join_by === '2026-12-01T23:59:59-05:00' && afterX.exchange_date === '2026-12-20T18:00:00-05:00');
    check('The edit wrote only the budget', (await data()).activity.at(-1).replaced && Object.keys((await data()).activity.at(-1).replaced).join() === 'budget_cents');
    await infra.call('env.advance_time', {expected_version: (await snapshot()).version, virtual_now: '2026-12-02T09:00:00-05:00', request_id: 'web-edit-clock'});
    await page.click('#refresh'); await settle(); await page.waitForSelector('.detail [data-action="exchanges.update"]');
    await page.click('.detail [data-action="exchanges.update"]'); await formOpen(); await page.fill('dialog [name=budget]', '35'); await save();
    afterX = await storedX(fourX);
    check('After joining closes, an edit of the budget alone saves although the join-by time has seconds', afterX.budget_cents === 3500 && afterX.join_by === '2026-12-01T23:59:59-05:00' && afterX.exclusions.length === 4);

    // A form opened on a page read before someone else's change is refused, so it cannot put the old values back.
    await page.setViewportSize({width: 1280, height: 900});
    await page.goto(host.url + '/#/lists/lst-leela-family'); await h2('Leela');
    await infra.call('env.apply_event', {expected_version: (await snapshot()).version, event: {event_id: 'web-older-page', at: '2026-12-02T10:00:00-05:00', operation: 'ribbonwell.item.changed', payload: {actor_member_id: 'mem-leela', item_id: 'itm-leela-001', patch: {price_cents: 9900, quantity_wanted: 3}}}});
    const tegu = async () => (await data()).items.find(i => i.item_id === 'itm-leela-001');
    if (await itemCard('itm-leela-001').locator('[data-action="items.update"]').count()) {
      await itemCard('itm-leela-001').locator('[data-action="items.update"]').click(); await formOpen();
      await page.selectOption('dialog [name=priority]', 'high'); await page.click('dialog button[type=submit]');
      await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.includes('changed since the form opened'));
      check('An edit opened on a page read before another change is refused, and the newer price and quantity stay', (await tegu()).price_cents === 9900 && (await tegu()).quantity_wanted === 3 && (await tegu()).priority === 'medium');
      await page.click('dialog button[type=button]');
    }
    // The same for a claim on My shopping: a note changed over MCP after the page was read is not put back.
    await page.goto(host.url + '/#/claims'); await h2('Shopping list');
    const held = (await data()).claims.filter(c => c.member_id === 'mem-priya' && c.status === 'purchased').at(-1);
    await writeX('claims.update', {id: held.claim_id, patch: {note: 'Changed over MCP.'}});
    await claimCard(held.claim_id).getByRole('button', {name: 'Edit', exact: true}).click(); await formOpen();
    await page.fill('dialog [name=quantity]', String(held.quantity)); await page.click('dialog button[type=submit]');
    await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.includes('changed since the form opened'));
    check('A claim edit opened on a page read before another change is refused, and the newer note stays', (await data()).claims.find(c => c.claim_id === held.claim_id).note === 'Changed over MCP.');
    await page.click('dialog button[type=button]'); await page.click('#refresh'); await settle();
    await claimCard(held.claim_id).getByRole('button', {name: 'Edit', exact: true}).click(); await formOpen();
    check('After Refresh the form shows the newer note', await page.inputValue('dialog [name=note]') === 'Changed over MCP.');
    await page.click('dialog button[type=button]');
    // Member rows at narrow widths: the line under a name sits under the name, at its normal width, not in the avatar's column.
    const squeezed = () => page.evaluate(() => [...document.querySelectorAll('.rw-member')].filter(r => r.offsetParent).flatMap(r => { const kids = [...r.children], name = kids[1]?.getBoundingClientRect();
      return kids.slice(2).filter(k => k.textContent.trim()).filter(k => { const q = k.getBoundingClientRect(); return q.left < name.left - 1 || q.width < 120; }).map(k => k.textContent.trim().slice(0, 40)); }));
    for (const width of [390, 800]) {
      await page.setViewportSize({width, height: 900});
      await page.goto(host.url + '/#/home'); await settle(); await page.waitForTimeout(200);
      check('At ' + width + ' px each member row on Home has its text under the name, not squeezed beside the avatar', await page.locator('.rw-member').count() > 0 && (await squeezed()).length === 0);
      await page.goto(host.url + '/#/find/an'); await h2('Members matching'); await page.waitForTimeout(200);
      check('At ' + width + ' px each row of search results has its text under the name', (await squeezed()).length === 0);
    }
    await page.setViewportSize({width: 390, height: 800}); await page.goto(host.url + '/#/home'); await settle();
    await page.locator('.rw-member').first().scrollIntoViewIfNeeded(); await shot('w1-07-members-narrow', 'W1: Home at 390 px; each member row has its text under the name');
    await page.setViewportSize({width: 1280, height: 900});

    // 27 December: the page drawn is the one asked for last, a double click draws once, and on a phone the chosen record is in view.
    await page.setViewportSize({width: 1280, height: 900}); await page.goto(host.url + '/#/home'); await settle();
    await page.route('**/api/call', async route => { const body = route.request().postDataJSON(); if (/claims\.list/.test(body.name)) await new Promise(r => setTimeout(r, 700)); return route.continue(); });
    const slow = page.waitForRequest(r => r.url().includes('/api/call') && /claims\.list/.test(r.postData() || ''));
    await page.click('[data-view=claims]'); await slow; await page.click('[data-view=lists]');
    await page.waitForTimeout(2000); await settle(); await page.unroute('**/api/call');
    check('Pressing Wish lists while My shopping is loading leaves the wish list on screen', await page.evaluate(() => document.body.dataset.view) === 'lists' && /’s list/.test(await page.textContent('.detail h2')) && !/Shopping list/.test(await page.textContent('.detail')));
    await page.click('[data-view=home]'); await settle(); await page.waitForTimeout(300);
    const named = () => page.evaluate(() => { const walk = document.createTreeWalker(document.querySelector('.rw-page'), NodeFilter.SHOW_TEXT); let n = 0; while (walk.nextNode()) if (/^(Raman family|Tuesday supper club)$/.test(walk.currentNode.textContent.trim())) n++; return n; });
    const groupsOnce = await named();
    await page.route('**/api/call', async route => { if (/groups\.(get|list)/.test(route.request().postData() || '')) await new Promise(r => setTimeout(r, 200)); return route.continue(); });
    await page.dblclick('[data-view=home]'); await page.waitForTimeout(100); await page.click('[data-view=home]'); await page.waitForTimeout(3000); await settle(); await page.unroute('**/api/call');
    check('A fast double click on Groups (and a third click) shows each group once', groupsOnce > 0 && await named() === groupsOnce);
    await page.setViewportSize({width: 390, height: 844});
    const inView = () => page.evaluate(() => { const r = document.querySelector('.detail').getBoundingClientRect(); return r.top >= -2 && r.top < innerHeight / 2; });
    await page.goto(host.url + '/#/lists'); await settle(); await page.click('[data-record-id="lst-wen-friends"]'); await settle(); await page.waitForTimeout(300);
    check('On a phone, choosing a wish list brings it into view', /Wen Zhao/.test(await page.textContent('.detail h2')) && await inView());
    await page.goto(host.url + '/#/exchanges'); await settle(); await page.click('[data-record-id="exc-friends-potluck"]'); await settle(); await page.waitForTimeout(300);
    check('On a phone, choosing an exchange brings it into view', /Autumn potluck gifts/.test(await page.textContent('.detail')) && await inView());
    await page.click('[data-view=claims]'); await settle(); await page.waitForTimeout(300);
    check('On a phone, My shopping in the menu brings the shopping list into view', /Shopping list/.test(await page.textContent('.detail')) && await inView());
    await shot('w3-07-shopping-narrow', 'W3: My shopping at 390 px, with the shopping list in view');
    await page.setViewportSize({width: 1280, height: 900});
    // "Hold until" with a date and no time is refused in words, and nothing changes.
    const holdCard = page.locator('article', {has: page.locator('h3[data-claim-id]')}).filter({hasText: 'Feasts on the Farm'});
    await holdCard.getByRole('button', {name: 'Edit', exact: true}).click(); await formOpen();
    const holdId = await holdCard.locator('h3[data-claim-id]').getAttribute('data-claim-id'), holdBefore = (await data()).claims.find(c => c.claim_id === holdId).reserved_until;
    await page.click('dialog [name=until]'); await page.keyboard.type('11302026');
    check('The hold field holds a date without a time', await page.evaluate(() => document.querySelector('dialog [name=until]').validity.badInput));
    await page.click('dialog button[type=submit]');
    await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.length > 0);
    check('"Hold until" with a date and no time is refused in words, and the hold is unchanged', /Enter both a date and a time for “Hold until”/.test(await page.textContent('dialog [role=alert]')) && (await data()).claims.find(c => c.claim_id === holdId).reserved_until === holdBefore);
    await page.click('dialog .form-actions button[type=button]'); await page.waitForFunction(() => !document.querySelector('dialog').open);
    // A new record is saved although something else changed after the page was read, and Refresh keeps what was typed.
    const unrelated = async n => infra.call('env.apply_event', {expected_version: (await snapshot()).version, event: {event_id: 'web-unrelated-' + n, at: '2026-12-02T11:0' + n + ':00-05:00', operation: 'ribbonwell.item.changed', payload: {actor_member_id: 'mem-tomas', item_id: 'itm-tomas-031', patch: {note: 'Unrelated change ' + n + '.'}}}});
    await page.goto(host.url + '/#/exchanges/new/grp-family'); await settle(); await page.waitForSelector('.detail form [name=name]');
    await page.fill('.detail [name=name]', 'After an unrelated change'); await page.fill('.detail [name=join_by]', '2026-12-10T12:00'); await page.fill('.detail [name=date]', '2026-12-20T12:00');
    await page.click('#refresh'); await settle(); await page.waitForSelector('.detail form [name=name]');
    check('Refresh keeps what was typed on the new exchange page', await page.inputValue('.detail [name=name]') === 'After an unrelated change' && await page.inputValue('.detail [name=join_by]') === '2026-12-10T12:00');
    await unrelated(1);
    await page.click('.detail form button[type=submit]'); await page.waitForSelector('.detail [data-exchange-id]'); await settle();
    check('A new exchange is created although an unrelated item changed after the page was read', (await data()).exchanges.some(x => x.name === 'After an unrelated change'));
    await page.goto(host.url + '/#/lists/lst-priya-family'); await settle();
    await page.click('[data-action="items.add"]'); await formOpen(); await page.fill('dialog [name=name]', 'Added after a change'); await unrelated(2); await save();
    check('Add item saves although an unrelated item changed after the page was read', (await data()).items.filter(i => i.name === 'Added after a change').length === 1);
    // "Show removed items" applies to lists you can edit only.
    await page.check('#show-removed'); await settle();
    await page.goto(host.url + '/#/lists/lst-wen-friends'); await settle(); await page.waitForTimeout(200);
    const wenRows = await page.locator('.detail [data-item-id]').count(), wenListed = (await data()).items.filter(i => i.list_id === 'lst-wen-friends' && i.status !== 'removed').length;
    check('With "Show removed items" ticked on your own list, another member\'s list shows only its listed items', wenRows === wenListed && !/Removed from the list/.test(await page.textContent('.detail')) && await page.locator('#show-removed').count() === 0);
    await page.goto(host.url + '/#/lists/lst-priya-family'); await settle(); await page.uncheck('#show-removed'); await settle();

    // The review of 28 December: required dates, a lost answer on a new record, impossible years, double taps, places,
    // messages in view, the member search, a clock change and the keyboard.
    {
      const dialogOpen = () => page.evaluate(() => document.querySelector('dialog').open);
      const inView = sel => page.evaluate(s => { const b = document.querySelector(s)?.getBoundingClientRect(); return Boolean(b) && b.height > 0 && b.top >= 0 && b.bottom <= innerHeight; }, sel);
      const pressTwice = async (x, y, gap) => { await page.mouse.click(x, y); await page.waitForTimeout(gap); await page.mouse.click(x, y); await page.waitForTimeout(700); };
      // Puts the confirm button of the opener's dialog under the opener, then presses that spot twice.
      const doublePress = async (opener, gap) => {
        await opener.scrollIntoViewIfNeeded(); await opener.click(); await formOpen();
        const s = await page.locator('dialog button[type=submit]').boundingBox(); await page.click('dialog .form-actions button[type=button]'); await page.waitForFunction(() => !document.querySelector('dialog').open); await page.waitForTimeout(900);
        const o = await opener.boundingBox(); await page.evaluate(d => scrollBy({top: d, behavior: 'instant'}), (o.y + o.height / 2) - (s.y + s.height / 2)); await page.waitForTimeout(150);
        const b = await opener.boundingBox(), left = Math.max(b.x, s.x), right = Math.min(b.x + b.width, s.x + s.width), top = Math.max(b.y, s.y), bottom = Math.min(b.y + b.height, s.y + s.height);
        assert.ok(right - left > 4 && bottom - top > 4, 'the confirm button lies under the opener ' + JSON.stringify({b, s}));
        await pressTwice((left + right) / 2, (top + bottom) / 2, gap);
      };
      // 1. A required date with only part filled in is not offered "leave it empty".
      await page.goto(host.url + '/#/exchanges/new/grp-family'); await settle(); await page.waitForSelector('.detail form [name=name]');
      await page.fill('.detail [name=name]', 'Partly dated'); await page.click('.detail [name=join_by]'); await page.keyboard.type('12102026'); await page.fill('.detail [name=date]', '2026-12-20T12:00');
      await page.click('.detail form button[type=submit]'); await page.waitForFunction(() => document.querySelector('.detail [role=alert]').textContent.length > 0);
      check('A required date with no time asks for both, without offering to leave it empty', await page.textContent('.detail [role=alert]') === 'Enter both a date and a time for “Join by”.');
      check('The sentence stands right under the field it is about', await page.evaluate(() => document.querySelector('.detail [name=join_by]').closest('label').nextElementSibling?.getAttribute('role') === 'alert'));
      // 6b. At 390 px the sentence about an empty name is in view.
      await page.setViewportSize({width: 390, height: 844}); await page.fill('.detail [name=name]', ''); await page.fill('.detail [name=join_by]', '2026-12-10T12:00');
      await page.click('.detail form button[type=submit]'); await page.waitForFunction(() => document.querySelector('.detail [role=alert]').textContent === 'Enter a name for the exchange.');
      check('At 390 px, Create with an empty name shows its sentence in view', await inView('.detail [role=alert]'));
      await page.setViewportSize({width: 1280, height: 900});

      // 3. A year of five digits is named, not a program error.
      await page.goto(host.url + '/#/lists/lst-priya-family'); await settle();
      await page.click('[data-action="lists.update"]'); await formOpen(); await page.fill('dialog [name=name]', 'Big day');
      await page.evaluate(() => { const i = document.querySelector('dialog [name=date]'); i.value = '20261-12-01T10:00'; i.dispatchEvent(new Event('input', {bubbles: true})); });
      const fiveDigits = await page.inputValue('dialog [name=date]');
      await page.click('dialog button[type=submit]'); await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent.length > 0);
      check('A year of five digits is refused in words that name the field', fiveDigits.startsWith('20261') && await page.textContent('dialog [role=alert]') === 'Enter a valid date and time for “Date”, with a four-digit year.' && !/Invalid time value/.test(await page.textContent('body')));
      await page.click('dialog .form-actions button[type=button]'); await page.waitForFunction(() => !document.querySelector('dialog').open);

      // 2. A new record whose first answer was lost is saved once the change in between is read, and its text survives closing the form.
      await page.click('[data-action="items.add"]'); await formOpen(); await page.fill('dialog [name=name]', 'Kept after a lost answer');
      let dropped = 0; await page.route('**/api/call', async route => { if (!dropped && /items\.add/.test(route.request().postData() || '')) { dropped++; return route.abort(); } return route.continue(); });
      await page.click('dialog button[type=submit]'); await page.waitForFunction(() => /connection was lost/.test(document.querySelector('dialog [role=alert]').textContent));
      await page.unroute('**/api/call'); await unrelated(5);
      await page.click('dialog button[type=submit]'); await page.waitForFunction(() => /changed since/.test(document.querySelector('dialog [role=alert]').textContent));
      await page.click('dialog .form-actions button[type=button]'); await page.waitForFunction(() => !document.querySelector('dialog').open);
      await page.click('[data-action="items.add"]'); await formOpen();
      check('Closing the Add item form keeps what was typed', await page.inputValue('dialog [name=name]') === 'Kept after a lost answer');
      await save();
      check('After a lost answer and a change in between, the next Save adds the item once', dropped === 1 && (await data()).items.filter(i => i.name === 'Kept after a lost answer').length === 1);
      check('"Saved." is shown in view', /Saved\./.test(await page.textContent('#notice')) && await inView('#notice'));

      // 9. The keyboard: after a save, a sort and the checkbox, and on a page opened anew.
      const editable = page.locator('article', {has: page.locator('[data-action="items.update"]')}).first();
      await editable.locator('[data-action="items.update"]').click(); await formOpen(); await page.fill('dialog [name=note]', 'A note written in the review of 28 December.'); await save();
      check('After saving an item the keyboard is back on its Edit button', await page.evaluate(() => document.activeElement?.dataset?.action === 'items.update'));
      await page.focus('#sort-items'); await page.selectOption('#sort-items', 'name'); await settle();
      check('After a sort the keyboard stays on the sort', await page.evaluate(() => document.activeElement?.id === 'sort-items'));
      await page.check('#show-removed'); await settle();
      check('After "Show removed items" the keyboard stays on the box', await page.evaluate(() => document.activeElement?.id === 'show-removed'));
      await page.uncheck('#show-removed'); await settle(); await page.selectOption('#sort-items', 'list'); await settle();
      await page.click('[data-view=notifications]'); await settle();
      check('Opening a page gives the keyboard to its heading', await page.evaluate(() => document.activeElement?.matches('main.detail h2')));

      // 4. A double tap on a phone cannot release a gift or mark it bought before the question is answered.
      for (const [width, height, label] of [[390, 844, 'Release'], [360, 740, 'Release'], [360, 740, 'Mark purchased']]) {
        await page.setViewportSize({width, height}); await page.goto(host.url + '/#/claims'); await settle();
        const card = page.locator('article', {has: page.getByRole('button', {name: label, exact: true})}).first(), id = await card.locator('h3[data-claim-id]').getAttribute('data-claim-id'), before = (await data()).claims.find(c => c.claim_id === id).status;
        await doublePress(card.getByRole('button', {name: label, exact: true}), 150);
        check('At ' + width + ' px a double tap on ' + label + ' shows the question and changes nothing', await dialogOpen() && (await data()).claims.find(c => c.claim_id === id).status === before);
        await page.click('dialog .form-actions button[type=button]'); await page.waitForFunction(() => !document.querySelector('dialog').open); await page.waitForTimeout(900);
      }
      await page.setViewportSize({width: 1280, height: 900});

      // 5. Back returns to the same place on a long page, at 1280 and at 390 px.
      for (const [width, height] of [[1280, 900], [390, 844]]) {
        await page.setViewportSize({width, height}); await page.goto(host.url + '/#/home'); await settle();
        const spot = await page.evaluate(() => { scrollTo({top: Math.min(1400, document.documentElement.scrollHeight - innerHeight - 10), behavior: 'instant'}); const b = [...document.querySelectorAll('[data-home-list]:not([disabled])')].find(x => { const r = x.getBoundingClientRect(); return r.top > 80 && r.bottom < innerHeight - 20; }); const r = b.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2, y0: Math.round(scrollY)}; });
        await page.mouse.click(spot.x, spot.y); await settle(); await page.waitForTimeout(200);
        const opened = page.url(); await page.goBack(); await settle(); await page.waitForTimeout(200);
        check('At ' + width + ' px Back from a list returns Groups to the same place', /#\/lists\//.test(opened) && page.url().endsWith('#/home') && Math.abs(await page.evaluate(() => scrollY) - spot.y0) <= 2);
      }
      await page.setViewportSize({width: 1280, height: 900});
      await page.goto(host.url + '/#/notifications'); await settle(); await page.evaluate(() => scrollTo({top: 1200, behavior: 'instant'})); const yNotes = await page.evaluate(() => Math.round(scrollY));
      await page.evaluate(() => document.querySelector('nav [data-view=claims]').click()); await settle(); await page.goBack(); await settle(); await page.waitForTimeout(200);
      check('Back returns Notifications to the same place', yNotes > 0 && Math.abs(await page.evaluate(() => scrollY) - yNotes) <= 2);

      // 6. Offline, a menu link says at once and in view that the connection was lost, with Try again.
      await page.goto(host.url + '/#/lists/lst-tomas-family'); await settle(); await page.evaluate(() => scrollTo({top: 700, behavior: 'instant'}));
      await context.setOffline(true); await page.evaluate(() => document.querySelector('nav [data-view=claims]').click()); await page.waitForSelector('#notice:not([hidden])');
      check('Offline, a menu link says in view that the connection was lost, with Try again', /connection was lost/.test(await page.textContent('#notice')) && await inView('#notice') && await page.isVisible('#notice-retry'));
      await shot('w6-01-connection-lost', 'Problem: the connection was lost; the message is in view with Try again');
      // On a phone the message is about as wide as the screen and wholly in view.
      for (const [width, height] of [[390, 844], [360, 740]]) {
        await page.setViewportSize({width, height}); await page.evaluate(() => document.getElementById('refresh').click()); await page.waitForSelector('#notice:not([hidden])'); await page.waitForTimeout(150);
        const box = await page.locator('#notice').boundingBox();
        check('At ' + width + ' px the lost-connection message is about as wide as the screen and in view', box.width >= width - 40 && box.height <= 160 && box.y >= 0 && box.y + box.height <= height);
      }
      await shot('w6-03-connection-lost-360', 'Problem at 360 px: the lost-connection message across the screen');
      await page.setViewportSize({width: 1280, height: 900});
      await context.setOffline(false); await page.click('#notice-retry'); await settle();
      check('Try again reads the page once the connection is back, and the message goes', page.url().endsWith('#/claims') && /Shopping list/.test(await page.textContent('.detail h2')) && await page.isHidden('#notice'));

      // 7. The member search has room for its hint, and the page does not scroll sideways.
      const searchFits = [];
      for (const width of [1440, 1280, 1200, 1024, 960, 920, 901]) { await page.setViewportSize({width, height: 900}); await page.waitForTimeout(150);
        searchFits.push(await page.evaluate(() => { const i = document.querySelector('.rw-find input'), c = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(i); c.font = cs.font;
          return i.clientWidth >= c.measureText(i.placeholder).width + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) && document.documentElement.scrollWidth <= innerWidth; })); }
      check('From 901 to 1440 px the member search shows its whole hint and nothing scrolls sideways', searchFits.every(Boolean));
      await page.setViewportSize({width: 1280, height: 900});
      await shot('w6-02-search-1280', 'The member search at 1280 px, with its whole hint');

      // 8. A time just after the spring clock change is saved as typed.
      await page.goto(host.url + '/#/exchanges/new/grp-family'); await settle(); await page.waitForSelector('.detail form [name=name]');
      await page.fill('.detail [name=name]', 'Spring swap'); await page.fill('.detail [name=join_by]', '2027-03-01T12:00'); await page.fill('.detail [name=date]', '2027-03-14T04:00');
      await page.click('.detail form button[type=submit]'); await page.waitForSelector('.detail [data-exchange-id]'); await settle();
      const spring = () => data().then(d => d.exchanges.find(x => x.name === 'Spring swap'));
      check('March 14, 2027, 4:00 AM is stored and shown as 4:00 AM', Date.parse((await spring()).exchange_date) === Date.parse('2027-03-14T08:00:00Z') && /Sun, Mar 14, 2027, 4:00 AM/.test(await page.textContent('.detail')));
      await page.click('[data-action="exchanges.update"]'); await formOpen(); await page.fill('dialog [name=budget]', '30'); await save();
      check('Saving the exchange again leaves that time as it was', Date.parse((await spring()).exchange_date) === Date.parse('2027-03-14T08:00:00Z') && (await spring()).budget_cents === 3000);
      // 6c. At 390 px the sentence of Edit exchange is in view.
      await page.setViewportSize({width: 390, height: 844}); await page.click('[data-action="exchanges.update"]'); await formOpen(); await page.fill('dialog [name=name]', ''); await page.click('dialog button[type=submit]');
      await page.waitForFunction(() => document.querySelector('dialog [role=alert]').textContent === 'Enter a name for the exchange.');
      check('At 390 px, Edit exchange with an empty name shows its sentence in view', await inView('dialog [role=alert]'));
      await page.click('dialog .form-actions button[type=button]'); await page.waitForFunction(() => !document.querySelector('dialog').open);
      await page.setViewportSize({width: 1280, height: 900});
    }

    const meta = {app: APP, browser: 'Chromium ' + browser.version(), viewport: '1280x900 (390x800 for the narrow one)', account: 'ribbonwell-priya (synthetic, fixtures/minimal.json)', shots};
    if (evidence) fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(meta, null, 2) + '\n');
    console.log(JSON.stringify({app: APP, node: process.version, browser: 'Chromium ' + browser.version(), passed: true, screenshots: shots.length, checks}, null, 2));
  } catch (e) { console.error(JSON.stringify({app: APP, passed: false, completed: checks.length, last: checks.at(-1), error: e.message.slice(0, 700)}, null, 2)); process.exitCode = 1; }
  finally { await browser.close(); await infra?.close(); await host?.close(); await readOnly?.close(); await empty?.close(); await globalThis.__agentX?.close(); fs.rmSync(stateDir, {recursive: true, force: true}); }
})();
