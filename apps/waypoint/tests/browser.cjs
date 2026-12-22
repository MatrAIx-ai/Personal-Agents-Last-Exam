'use strict';
// Clicks through every page and control of Waypoint Rewards' web pages in a real browser, on the
// dataset account gui-demo.cjs prepares, and reads each result back through the Agent's MCP tools.
//
//   node apps/waypoint/tests/browser.cjs
//
// Needs the repository's pinned Playwright (npm ci --ignore-scripts at the root).
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH selects an installed Chrome or Chromium.
// The report and screenshots go to .artifacts/waypoint/ (or PALE_WEB_REPORT_DIR).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {prepare, plan, registry} = require('../examples/gui-demo.cjs');

(async () => {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'waypoint-browser-'));
  const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/waypoint'));
  fs.mkdirSync(out, {recursive:true});
  const checks = [], report = {passed:false, checks};
  const check = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  let host, readOnly, infra, browser;
  try {
    await prepare({run:'browser-test', stateDir});
    // The same command on the same run again: the account is prepared afresh, with nothing left of the first start.
    const held = async () => {
      const c = new Client('waypoint', 'infra', 'browser-test', stateDir, 'waypoint-browser-test-restart', {registry}); await c.initialize();
      try { return JSON.stringify((await c.call('env.snapshot')).snapshot.data); } finally { await c.close(); }
    };
    const once = await held(); await prepare({run:'browser-test', stateDir});
    check('gui-demo.cjs can be started again on the same run and prepares the account afresh', once.length > 2 && once === await held());
    host = await start({app:'waypoint', registry, run:'browser-test', stateDir, profile:'sandbox'});
    infra = new Client('waypoint', 'infra', 'browser-test', stateDir, 'waypoint-browser-test', {registry}); await infra.initialize();
    browser = await chromium.launch({headless:true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {})});
    // The browser sits far from the program's time zone: dates and times on the page must still be the records' own.
    const context = await browser.newContext({viewport:{width:1280, height:800}, timezoneId:'Asia/Tokyo'});
    const page = await context.newPage(); page.setDefaultTimeout(10000);
    const errors = [], failed = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('requestfailed', r => { if (r.failure()?.errorText !== 'net::ERR_ABORTED') failed.push(r.url() + ' ' + (r.failure()?.errorText || '')); });
    page.on('response', r => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });
    const mcp = (name, args = {}) => host.client.call(name, args);
    const me = () => mcp('waypoint.balance');
    const transfers = async () => (await mcp('waypoint.transfers.list', {})).items;
    const title = name => page.getByRole('heading', {name, exact:true, level:1});
    const shot = name => page.screenshot({path:path.join(out, name + '.png')});
    const num = n => Number(n).toLocaleString('en-US');
    const event = async e => assert.equal((await infra.call('env.apply_event', {expected_version:(await infra.call('env.snapshot')).version, event:e})).status, 'committed');
    const menu = label => page.getByRole('navigation', {name:'Main'}).getByRole('link', {name:label, exact:true});
    // The address changes at once and the page is drawn when its reads have answered; wait for the drawing of this address.
    const settled = () => page.waitForFunction(() => document.getElementById('app').dataset.drawn === location.pathname + location.search);
    const open = async route => { await page.goto(host.url + route); await page.locator('main h1').waitFor({state:'attached'}); await settled(); };
    const purse = () => page.locator('.purse strong').textContent();
    const quote = () => page.locator('.quote').first().textContent();
    const alert = text => page.getByRole('alert').filter({hasText:text}).waitFor();
    const amount = () => page.getByLabel('Points to send');
    const review = () => page.getByRole('button', {name:'Review'});

    // 1. Overview.
    await page.goto(host.accessUrl); await title('Overview').waitFor({state:'attached'});
    check('The access token is removed from the address after sign-in', !page.url().includes('access='));
    const start0 = await me();
    check('The header and the overview show the balance MCP reports', await purse() === num(start0.balance) && (await page.locator('.balance strong').textContent()) === num(start0.balance) && start0.balance === 53303);
    check('The overview says how many points are on their way', (await page.locator('.balance a').textContent()) === '20,000 points on its way in 1 transfer ›' && start0.pending_points === 20000);
    check('The bonus that is available and the one that is coming are shown with their own dates and time zone', await page.locator('.offer').count() === 2 &&
      (await page.locator('.offer.active').textContent()).includes('25% more points with Harbor Hotels') && (await page.locator('.offer.active').textContent()).includes('Started Jan 4, 2027, 00:00 (UTC−5) · Ends Jan 18, 2027, 00:00 (UTC−5)') &&
      (await page.locator('.offer.upcoming').textContent()).includes('20% more miles with Skyline Miles'));
    check('Each travel partner shows its rate, speed and the member number', (await page.locator('.tile').first().textContent()).includes('1,000 Waypoint points = 1,000 Skyline miles') && (await page.locator('.tile').first().textContent()).includes('Instant · Your number SK-43716647') &&
      (await page.locator('.tile').nth(1).textContent()).includes('Up to 1 day · Your number HH-89270818') && (await page.locator('.tile').nth(1).textContent()).includes('+25% bonus'));
    check('Recent activity lists the newest entries first with the balance after each', await page.locator('.table tbody tr').count() === 6 && (await page.locator('.table tbody tr').first().textContent()) === 'Jan 4, 2027Transfer to Harbor Hotels−20,00053,303' &&
      (await page.locator('.table tbody tr').nth(1).textContent()) === 'Jan 4, 2027Combined from Owen Lindqvist+60,00073,303');
    await shot('01-overview');
    for (const [label, heading, route] of [['Transfer points', 'Transfer points', '/transfer'], ['Combine points', 'Combine points', '/combine'], ['Activity', 'Activity', '/activity'], ['Offers', 'Transfer bonuses', '/offers'], ['Overview', 'Overview', '/']]) {
      await menu(label).click(); await title(heading).waitFor({state:'attached'}); assert.equal(new URL(page.url()).pathname, route);
    }
    await menu('Offers').click(); await title('Transfer bonuses').waitFor(); await page.getByRole('link', {name:'Waypoint Rewards home'}).click(); await title('Overview').waitFor({state:'attached'});
    for (const [link, heading] of [['Transfer to travel partners', 'Transfer points'], ['Combine points', 'Combine points'], ['20,000 points on its way in 1 transfer ›', 'Transfers'], ['See all activity ›', 'Activity']]) {
      await page.locator('main, .band').getByRole('link', {name:link, exact:true}).click(); await title(heading).waitFor(); await page.goBack(); await title('Overview').waitFor({state:'attached'});
    }
    await page.locator('.offer.active').getByRole('link', {name:'Transfer points'}).click(); await title('Transfer to Harbor Hotels').waitFor(); await page.goBack(); await title('Overview').waitFor({state:'attached'});
    await page.locator('.tile').first().click(); await title('Transfer to Skyline Miles').waitFor(); await page.goBack(); await title('Overview').waitFor({state:'attached'});
    await page.locator('.table tbody a').first().click(); await title('Transfer to Harbor Hotels').waitFor(); await page.goBack(); await title('Overview').waitFor({state:'attached'});
    await page.locator('.purse').click(); await title('Activity').waitFor();
    await page.getByRole('navigation', {name:'Footer'}).getByRole('link', {name:'Overview', exact:true}).click(); await title('Overview').waitFor({state:'attached'});
    check('Every menu item, the logo, the balance, the footer, both buttons and each link on the overview lead to their pages');

    // 2. The amount to transfer.
    await menu('Transfer points').click(); await title('Transfer points').waitFor();
    await page.locator('.tile', {hasText:'Harbor Hotels'}).click(); await title('Transfer to Harbor Hotels').waitFor();
    await review().click(); await alert('Enter the number of points to send.');
    await amount().fill('ten'); await review().click(); await alert('Enter a whole number of points.');
    await amount().fill('500'); await review().click(); await alert('Harbor Hotels takes transfers of at least 1,000 points.');
    await amount().fill('1500'); await review().click(); await alert('Transfer in multiples of 1,000 points.');
    await amount().fill('99000'); await review().click(); await alert('You have 53,303 points available.');
    check('The amount is refused when it is missing, not a number, under the minimum, not a multiple or more than the balance', new URL(page.url()).pathname === '/transfer/harbor');
    await amount().fill('10,000');
    check('Typing an amount shows what the partner adds with the bonus and what is left, and keeps it in the address', (await quote()) === 'Points you send10,000Bonus+25%Harbor Hotels points received12,500ArrivesWithin 1 dayPoints left43,303' && page.url().endsWith('/transfer/harbor?points=10000'));
    await page.locator('.chip', {hasText:'25,000'}).click(); await page.waitForURL(/points=25000/); await settled();
    check('A common amount fills the field and the summary', await amount().inputValue() === '25000' && (await quote()).includes('received31,250') && await page.locator('.chip.on').count() === 1);
    await page.locator('.chip', {hasText:'All I can send (53,000)'}).click(); await page.waitForURL(/points=53000/); await settled();
    check('All I can send is the balance rounded down to the partner\'s step', (await quote()).includes('Points you send53,000') && (await quote()).includes('Points left303'));
    await amount().fill('10000'); await page.reload(); await title('Transfer to Harbor Hotels').waitFor();
    check('A reload keeps the amount', await amount().inputValue() === '10000' && (await quote()).includes('received12,500'));
    await shot('02-amount');
    await page.locator('form').getByRole('link', {name:'Back'}).click(); await title('Transfer points').waitFor(); await page.goBack(); await title('Transfer to Harbor Hotels').waitFor();

    // 3. Review and confirm.
    await review().click(); await title('Review and confirm').waitFor();
    const send = page.getByRole('button', {name:'Transfer points'}), agree = page.getByLabel('I understand this cannot be reversed');
    check('The review repeats the transfer and cannot be confirmed before the box is ticked', (await quote()).includes('received12,500') && await send.isDisabled() && (await page.locator('.to').textContent()) === 'ToHarbor Hotels · HH-89270818');
    await agree.check(); await page.waitForURL(/ok=1/); await settled();
    await page.reload(); await title('Review and confirm').waitFor();
    check('A reload keeps the tick', await agree.isChecked() && await send.isEnabled());
    await page.getByRole('link', {name:'Change the amount'}).click(); await title('Transfer to Harbor Hotels').waitFor();
    check('Change the amount returns to the amount', await amount().inputValue() === '10000');
    await page.goBack(); await title('Review and confirm').waitFor(); await settled();
    await shot('03-review');
    const before = await transfers();
    await send.click(); await page.locator('.toast.good', {hasText:'10,000 points are on their way to Harbor Hotels. Harbor Hotels will add 12,500 points.'}).waitFor();
    const sent = (await transfers()).find(t => !before.some(b => b.id === t.id)), after1 = await me();
    check('Transfer points makes one transfer with the bonus, as MCP reads back', (await transfers()).length === before.length + 1 && sent.partner_id === 'harbor' && sent.base_points === 10000 && sent.bonus_pct === 25 && sent.points === 12500 && sent.status === 'pending' && after1.balance === start0.balance - 10000);
    check('The page moves to the new transfer and the header shows the new balance', new URL(page.url()).pathname === '/transfers/' + sent.id && await purse() === num(after1.balance) &&
      JSON.stringify(await page.locator('.track li.on strong').allTextContents()) === JSON.stringify(['Requested', 'On its way']) && (await page.locator('.track').textContent()).includes('Expected by Jan 5, 2027, 08:30 (UTC−6)'));
    await shot('04-transfer-sent');

    // 4. A bonus that ends while the review is open.
    await page.getByRole('link', {name:'Transfer to Harbor Hotels again'}).click(); await title('Transfer to Harbor Hotels').waitFor();
    await amount().fill('5000'); await review().click(); await title('Review and confirm').waitFor(); await agree.check(); await page.waitForURL(/ok=1/); await settled();
    check('The second review still shows the bonus', (await quote()).includes('Bonus+25%') && (await quote()).includes('received6,250'));
    await event({event_id:'browser-bonus-ends', at:'2027-01-04T09:00:00-06:00', operation:'waypoint.bonus.end', payload:{bonus_id:'bonus-harbor-2027-01'}});
    await page.waitForFunction(() => !document.querySelector('.quote').textContent.includes('Bonus'), null, {timeout:15000});
    check('When the bonus ends the open review shows the transfer without it, without a reload', (await quote()).includes('Harbor Hotels points received5,000'));
    await send.click(); await page.locator('.toast.good', {hasText:'Harbor Hotels will add 5,000 points.'}).waitFor();
    const plain = (await transfers())[0];
    check('The transfer made after the bonus ended carries no bonus, as MCP reads back', plain.base_points === 5000 && plain.bonus_pct === 0 && plain.points === 5000);

    // 5. A refusal from the program: the balance was spent elsewhere just before confirming.
    await open('/transfer/skyline/review?points=30000&ok=1');
    const version = (await mcp('waypoint.partners')).version, count5 = (await transfers()).length;
    assert.equal((await mcp('waypoint.transfer', {partner_id:'skyline', points:30000, expected_version:version, request_id:'browser-elsewhere'})).status, 'committed');
    await send.click(); await page.locator('.toast.bad', {hasText:'The balance is 8303 points.'}).waitFor();
    check('A transfer for more than what is left is refused in words and nothing is sent', (await transfers()).length === count5 + 1 && (await me()).balance === 8303 && await purse() === '8,303');
    await page.getByRole('alert').filter({hasText:'You have 8,303 points available.'}).waitFor();
    await page.getByRole('link', {name:'Change the amount'}).click(); await title('Transfer to Skyline Miles').waitFor();

    // 6. Delivery and return are the program's events; the open pages show them.
    const instant = (await transfers())[0];
    await open('/transfers/' + instant.id);
    await event({event_id:'browser-delivered', at:'2027-01-04T09:05:00-06:00', operation:'waypoint.transfer.settle', payload:{transfer_id:instant.id, outcome:'credited', receipt:{event_id:'router-browser-1', target_app_id:'skyline', target_account_id:'skyline-grace'}}});
    await page.locator('.track li.on', {hasText:'Delivered'}).waitFor({timeout:15000});
    check('A delivered transfer shows Delivered with its time, without a reload', (await page.locator('.quote').textContent()).includes('StatusDelivered') && (await page.locator('.quote').textContent()).includes('Received30,000 miles') &&
      (await page.locator('.track').textContent()).includes('Jan 4, 2027, 09:05 (UTC−6)') && (await mcp('waypoint.transfers.get', {id:instant.id})).item.status === 'completed');
    await shot('05-delivered');
    await open('/transfers/' + sent.id);
    await event({event_id:'browser-returned', at:'2027-01-05T08:30:00-06:00', operation:'waypoint.transfer.settle', payload:{transfer_id:sent.id, outcome:'rejected', rejection:{code:'recipient_unavailable', reason:'account_closed'}}});
    await page.locator('.track.failed li.on', {hasText:'Returned'}).waitFor({timeout:15000});
    check('A transfer the partner did not accept shows Returned, says why and returns the points, without a reload', (await page.getByRole('status').textContent()) === 'Harbor Hotels did not accept this transfer because the account could not be reached. 10,000 points were returned to your balance on Jan 5, 2027.' &&
      await purse() === '18,303' && (await me()).balance === 18303 && (await page.locator('.quote').textContent()).includes('Would have received12,500 points'));
    await shot('06-returned');
    await page.getByRole('link', {name:'‹ Transfers'}).click(); await title('Transfers').waitFor();

    // 7. Combine points with the household member.
    await menu('Combine points').click(); await title('Combine points').waitFor();
    await page.locator('.tile', {hasText:'Owen Lindqvist'}).click(); await title('Combine points to Owen Lindqvist').waitFor();
    check('Any whole number of points up to the balance can be combined', (await page.locator('.chips').textContent()) === '1,0005,00010,000All I can send (18,303)');
    await amount().fill('2,500'); await review().click(); await title('Review and confirm').waitFor();
    const give = page.getByRole('button', {name:'Send points'});
    check('The combine review names the member and what arrives', (await page.locator('.to div').textContent()) === 'ToOwen Lindqvist · Waypoint Rewards' && (await quote()) === 'Points you send2,500Waypoint points received2,500ArrivesRight awayPoints left15,803' && await give.isDisabled());
    await agree.check(); await page.waitForURL(/ok=1/); await settled();
    await shot('07-combine-review');
    await give.click(); await page.locator('.toast.good', {hasText:'2,500 points are on their way to Owen Lindqvist.'}).waitFor();
    const combined = (await transfers())[0];
    check('Send points makes one household combine, as MCP reads back', combined.kind === 'household_combine' && combined.to_person_id === 'person-owen' && combined.base_points === 2500 && (await me()).balance === 15803 && await title('Points combined to Owen Lindqvist').count() === 1);

    // 8. Transfers: filters, pages, a transfer and back.
    await page.getByRole('link', {name:'‹ Transfers'}).click(); await title('Transfers').waitFor();
    const all = await transfers(), count = (text, n) => text === (n === 1 ? '1 transfer' : n + ' transfers');
    check('Transfers lists every transfer and combine, eight to a page, newest first', count(await page.locator('.tools .count').textContent(), all.length) && all.length === 13 && await page.locator('.row-card').count() === 8 &&
      (await page.locator('.row-card').first().textContent()).startsWith('Points combined to Owen Lindqvist') && (await page.locator('.pager').textContent()).includes('Page 1 of 2'));
    await shot('08-transfers');
    await page.getByRole('link', {name:'Next ›'}).click(); await page.waitForURL(/page=2/); await settled();
    check('Next shows the rest', await page.locator('.row-card').count() === all.length - 8);
    await page.getByRole('link', {name:'‹ Previous'}).click(); await page.waitForURL(u => !u.search.includes('page=')); await settled();
    for (const [status, label] of [['pending', 'On its way'], ['completed', 'Delivered'], ['rejected', 'Returned']]) {
      await page.getByLabel('Status').selectOption(status); await page.waitForURL(new RegExp('status=' + status)); await settled();
      const want = all.filter(t => t.status === status);
      assert.ok(count(await page.locator('.tools .count').textContent(), want.length) && (await page.locator('.row-card .pill').allTextContents()).every(t => t === label), 'status filter ' + status);
    }
    check('The status filter lists transfers on their way, delivered and returned');
    await page.getByLabel('Sent to').selectOption('household_combine'); await page.waitForURL(/kind=household_combine/); await settled();
    check('Returned combines: none, and the page says so', await page.getByText('Nothing matches these filters.').count() === 1);
    await page.getByRole('link', {name:'Show everything'}).click(); await page.waitForURL(u => u.search === ''); await settled();
    await page.getByLabel('Sent to').selectOption('partner_transfer'); await page.waitForURL(/kind=partner_transfer/); await settled();
    check('The Sent to filter lists only partner transfers', count(await page.locator('.tools .count').textContent(), all.filter(t => t.kind === 'partner_transfer').length));
    await page.locator('.row-card').first().click(); await page.locator('.track').waitFor(); await page.getByRole('link', {name:'‹ Transfers'}).click(); await title('Transfers').waitFor();
    check('A transfer opens from the list and leads back');

    // 9. Points activity.
    await page.locator('.tabs').getByRole('link', {name:'Points activity'}).click(); await title('Activity').waitFor();
    const ledger = (await me()).ledger, entries = n => n === 1 ? '1 entry' : num(n) + ' entries';
    check('Activity lists every ledger entry, twenty to a page', (await page.locator('.tools .count').textContent()) === entries(ledger.length) && await page.locator('.table tbody tr').count() === 20 && (await page.locator('.hero').textContent()).includes('Available points15,803'));
    check('The newest entries are the combine and the returned points', (await page.locator('.table tbody tr').first().textContent()) === 'Jan 5, 2027Combined to Owen Lindqvist−2,50015,803' &&
      (await page.locator('.table tbody tr').nth(1).textContent()) === 'Jan 5, 2027Points returned from the transfer to Harbor Hotels+10,00018,303');
    await shot('09-activity');
    await page.getByLabel('Show').selectOption('transfer_out'); await page.waitForURL(/type=transfer_out/); await settled();
    check('The activity filter lists only partner transfers', (await page.locator('.tools .count').textContent()) === entries(ledger.filter(x => x.kind === 'transfer_out').length));
    await page.getByLabel('Year').selectOption('2025'); await page.waitForURL(/year=2025/); await settled();
    const y25 = ledger.filter(x => x.kind === 'transfer_out' && x.at.startsWith('2025'));
    check('The year filter narrows it further and totals what was sent', (await page.locator('.tools .count').textContent()) === entries(y25.length) && (await page.locator('.hero').textContent()).includes('Sent in this view' + num(y25.reduce((s, x) => s - x.points, 0))));
    await page.locator('.table tbody a').first().click(); await page.locator('.track').waitFor(); await page.goBack(); await page.waitForURL(/year=2025/); await settled();
    await page.getByLabel('Show').selectOption('refund'); await page.getByText('Nothing matches these filters.').waitFor();
    await page.getByRole('link', {name:'Show everything'}).click(); await page.waitForURL(u => u.search === ''); await settled();
    await page.getByRole('link', {name:'Next ›'}).click(); await page.waitForURL(/page=2/); await settled();
    check('Pages of activity turn, and an entry opens its transfer', (await page.locator('.pager').textContent()).includes('Page 2 of ' + Math.ceil(ledger.length / 20)));
    await page.getByRole('link', {name:'‹ Previous'}).click(); await page.waitForURL(u => !u.search.includes('page=')); await settled();
    await page.locator('.tabs').getByRole('link', {name:'Transfers'}).click(); await title('Transfers').waitFor();

    // 10. Bonuses.
    await menu('Offers').click(); await title('Transfer bonuses').waitFor();
    const bonuses = (await mcp('waypoint.bonuses')).items, n = k => bonuses.filter(b => b.state === k).length;
    check('The tabs count the bonuses available, coming and ended as MCP lists them', JSON.stringify(await page.locator('.tabs a').allTextContents()) === JSON.stringify(['Available now (' + n('active') + ')', 'Coming soon (' + n('upcoming') + ')', 'Ended (' + n('ended') + ')']) &&
      n('active') === 0 && await page.getByText('No bonus is available right now.').count() === 1);
    await event({event_id:'browser-bonus-starts', at:'2027-01-05T09:00:00-06:00', operation:'waypoint.bonus.start', payload:{bonus:{id:'bonus-skyline-2027-01', partner_id:'skyline', percent:15, starts_at:'2027-01-05T00:00:00-05:00', ends_at:'2027-01-12T00:00:00-05:00'}}});
    await page.locator('.offer.active', {hasText:'15% more miles with Skyline Miles'}).waitFor({timeout:15000});
    check('A bonus that starts appears without a reload', (await page.locator('.offer.active').textContent()).includes('Transfer 1,000 Waypoint points and receive 1,150 miles.'));
    await shot('10-offers');
    await page.locator('.offer.active').getByRole('link', {name:'Transfer points'}).click(); await title('Transfer to Skyline Miles').waitFor();
    check('The offer leads to the transfer, which now carries the bonus', (await page.locator('form > p.muted').textContent()).includes('plus 15% bonus now'));
    await page.goBack(); await title('Transfer bonuses').waitFor();
    await page.locator('.tabs').getByRole('link', {name:/^Coming soon/}).click(); await page.waitForURL(/show=upcoming/); await settled();
    check('Coming soon lists the announced bonus', await page.locator('.offer.upcoming').count() === 1 && (await page.locator('.offer').textContent()).includes('Starts Feb 1, 2027, 00:00 (UTC−5)'));
    await page.locator('.tabs').getByRole('link', {name:/^Ended/}).click(); await page.waitForURL(/show=ended/); await settled();
    check('Ended lists past bonuses, the latest first, with no way to use them', await page.locator('.offer.ended').count() === n('ended') && (await page.locator('.offer').first().textContent()).includes('25% more points with Harbor Hotels') && await page.locator('.offer .button').count() === 0);

    // 11. Direct addresses, an unknown address, Back and Forward, phone width.
    for (const [route, text] of [['/', 'Overview'], ['/transfer', 'Transfer points'], ['/transfer/skyline', 'Transfer to Skyline Miles'], ['/transfer/skyline/review?points=2000', 'Review and confirm'], ['/combine', 'Combine points'],
      ['/combine/person-owen?points=100', 'Combine points to Owen Lindqvist'], ['/combine/person-owen/review?points=100', 'Review and confirm'], ['/activity?type=earn&year=2026&page=3', 'Activity'], ['/transfers?status=completed', 'Transfers'],
      ['/transfers/' + sent.id, 'Transfer to Harbor Hotels'], ['/offers?show=ended', 'Transfer bonuses'], ['/nowhere', 'Page not found'], ['/transfer/nobody', 'Not found'], ['/combine/person-nobody', 'Not found'], ['/transfers/transfer-999', 'Transfer not found']]) {
      await open(route); await title(text).waitFor({state:'attached'});
    }
    await open('/transfer/skyline/review?points=1500'); await alert('Transfer in multiples of 1,000 points.');
    check('Every route opens from its own address, and an unknown address or an amount that cannot be sent says so');
    await open('/transfers'); await open('/offers'); await page.goBack(); await title('Transfers').waitFor(); await page.goForward(); await title('Transfer bonuses').waitFor();
    check('Back and Forward return the same pages');
    await page.setViewportSize({width:375, height:812});
    for (const route of ['/', '/transfer', '/transfer/skyline?points=5000', '/transfer/skyline/review?points=5000', '/combine', '/activity', '/transfers', '/transfers/' + sent.id, '/offers?show=ended']) {
      await open(route); await page.waitForTimeout(300);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sideways scroll at ' + route);
    }
    check('At phone width no page scrolls sideways'); await open('/'); await shot('11-phone-overview');

    // 11b. A confirmation whose answer is lost on the way back: confirming again sends the same request, not a second transfer.
    await page.setViewportSize({width:1280, height:800});
    await open('/transfer/skyline/review?points=1000&ok=1');
    const before11 = await transfers(), held11 = (await me()).balance, noise = errors.length;
    let asked = 0;
    await page.route('**/api/call', async route => {
      if (route.request().postDataJSON().name !== 'waypoint.transfer' || asked++) return route.continue();
      await route.fetch(); await route.abort('aborted'); // Core applied the transfer; the page never hears of it
    });
    await send.click(); await page.locator('.toast.bad').waitFor();
    const said = await page.locator('.toast.bad').textContent(), applied = (await transfers()).filter(t => !before11.some(b => b.id === t.id));
    check('A transfer whose answer is lost was made once, and the page says it got no answer and asks again', applied.length === 1 && (await me()).balance === held11 - 1000 &&
      new URL(page.url()).pathname === '/transfer/skyline/review' && !(await agree.isChecked()) && said.includes('did not answer'));
    await agree.check(); await page.waitForURL(/ok=1/); await settled();
    await send.click(); await page.locator('.toast.good', {hasText:'1,000 points are on their way to Skyline Miles.'}).waitFor();
    await page.unroute('**/api/call');
    errors.splice(noise, errors.length, ...errors.slice(noise).filter(m => !m.includes('net::ERR_ABORTED'))); // the browser's own line for the dropped answer
    check('Confirming again finishes that same transfer instead of sending a second one, as MCP reads back', asked === 2 && (await transfers()).length === before11.length + 1 && (await me()).balance === held11 - 1000 &&
      new URL(page.url()).pathname === '/transfers/' + applied[0].id);
    // 11c. A bonus that ends while the review is open: the new amount is shown and agreed again before anything is sent.
    await open('/transfer/skyline/review?points=1000&ok=1');
    const before11c = await transfers(), held11c = (await me()).balance, received = () => page.locator('.quote .big').textContent();
    check('The review quotes the bonus that is running', (await received()) === '1,150');
    await agree.focus(); // a control in use keeps the page from redrawing on its own
    assert.equal((await infra.call('env.advance_time', {expected_version:(await infra.call('env.snapshot')).version, virtual_now:'2027-01-11T23:01:00-06:00', request_id:'browser-clock-bonus'})).status, 'committed');
    await send.click(); await page.locator('.toast').waitFor();
    check('When the bonus ended meanwhile nothing is sent at the new terms: the page says they changed and asks again', (await page.locator('.toast').getAttribute('class')).includes('bad') &&
      (await page.locator('.toast').textContent()).includes('changed while you were reviewing') && (await transfers()).length === before11c.length && (await me()).balance === held11c && (await received()) === '1,000' && !(await agree.isChecked()));
    await agree.check(); await page.waitForURL(/ok=1/); await settled();
    await send.click(); await page.locator('.toast.good', {hasText:'Skyline Miles will add 1,000 miles.'}).waitFor();
    check('Confirming the new terms sends the transfer at them', (await transfers()).length === before11c.length + 1 && (await me()).balance === held11c - 1000);

    // 11d. The transfer goes through and the reads after it fail: it stays done and is not offered again.
    await open('/transfer/skyline/review?points=1000&ok=1');
    const before11d = await transfers(), noise11d = errors.length;
    let lost = false;
    await page.route('**/api/call', async route => {
      if (lost) return route.abort('aborted'); // every read after the write fails until the route is lifted
      const name = route.request().postDataJSON().name, response = await route.fetch();
      if (name === 'waypoint.transfer') lost = true;
      await route.fulfill({response});
    });
    await send.click(); await page.locator('.toast').waitFor();
    check('A transfer that went through is reported as sent although the account could not be read again', (await page.locator('.toast').getAttribute('class')).includes('good') &&
      (await page.locator('.toast').textContent()).includes('1,000 points are on their way') && new URL(page.url()).pathname === '/transfers' && await send.count() === 0);
    await page.unroute('**/api/call'); errors.splice(noise11d, errors.length, ...errors.slice(noise11d).filter(m => !m.includes('net::ERR_ABORTED')));
    const sent11d = (await transfers()).filter(t => !before11d.some(b => b.id === t.id));
    await page.locator('a[href="/transfers/' + sent11d[0].id + '"]').waitFor({timeout:15000});
    check('The transfer was made once and the page lists it when reads work again', sent11d.length === 1);
    check('No script errors and no failed requests during the whole run', errors.length === 0 && failed.length === 0);
    if (errors.length || failed.length) throw Error(JSON.stringify({errors, failed}));

    // 12. The read-only profile on a fresh run: the same pages without the controls that send points.
    const roDir = fs.mkdtempSync(path.join(os.tmpdir(), 'waypoint-browser-ro-'));
    readOnly = await start({app:'waypoint', registry, run:'browser-test-ro', stateDir:roDir, profile:'scenario'});
    const ro = await (await browser.newContext({viewport:{width:1280, height:800}})).newPage();
    await ro.goto(readOnly.accessUrl); await ro.locator('main h1').waitFor({state:'attached'});
    const partner = (await readOnly.client.call('waypoint.partners')).items[0], member = (await readOnly.client.call('waypoint.balance')).household[0];
    await ro.goto(readOnly.url + '/transfer/' + partner.id); await ro.getByText('Transfers are not open in this view.').waitFor();
    await ro.goto(readOnly.url + '/transfer/' + partner.id + '/review?points=' + partner.minimum + '&ok=1'); await ro.getByText('Transfers are not open in this view.').waitFor();
    await ro.goto(readOnly.url + '/combine/' + member.person_id); await ro.getByText('Combining points is not open in this view.').waitFor();
    check('The scenario profile shows no way to transfer or combine', await ro.getByRole('button').count() === 0);
    report.passed = true;
  } catch (e) { report.error = String(e && e.stack || e); process.exitCode = 1; }
  finally {
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    await browser?.close(); await infra?.close().catch(() => {}); await host?.close(); await readOnly?.close();
    console.log(report.passed ? 'Waypoint browser checks passed: ' + checks.length : 'Waypoint browser checks FAILED after ' + checks.length + ' checks\n' + report.error);
  }
})();
