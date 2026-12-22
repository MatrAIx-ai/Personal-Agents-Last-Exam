'use strict';
// Clicks through every page and control of Harbor Hotels' web pages in a real browser, on the
// dataset account gui-demo.cjs prepares, and reads each result back through the Agent's MCP tools.
//
//   node apps/harbor/tests/browser.cjs
//
// Needs the repository's pinned Playwright (npm ci --ignore-scripts at the root).
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH selects an installed Chrome or Chromium.
// The report and screenshots go to .artifacts/harbor/ (or PALE_WEB_REPORT_DIR).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {prepare, plan, registry} = require('../examples/gui-demo.cjs');

(async () => {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'harbor-browser-'));
  const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/harbor'));
  fs.mkdirSync(out, {recursive:true});
  const checks = [], report = {passed:false, checks};
  const check = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  let host, readOnly, infra, browser;
  try {
    await prepare({run:'browser-test', stateDir});
    // The same command on the same run again: the account is prepared afresh, with nothing left of the first start.
    const held = async () => {
      const c = new Client('harbor', 'infra', 'browser-test', stateDir, 'harbor-browser-test-restart', {registry}); await c.initialize();
      try { return JSON.stringify((await c.call('env.snapshot')).snapshot.data); } finally { await c.close(); }
    };
    const once = await held(); await prepare({run:'browser-test', stateDir});
    check('gui-demo.cjs can be started again on the same run and prepares the account afresh', once.length > 2 && once === await held());
    host = await start({app:'harbor', registry, run:'browser-test', stateDir, profile:'sandbox'});
    infra = new Client('harbor', 'infra', 'browser-test', stateDir, 'harbor-browser-test', {registry}); await infra.initialize();
    browser = await chromium.launch({headless:true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {})});
    // The browser is a day ahead of the program's clock: "today" on the pages must still be the program's.
    const context = await browser.newContext({viewport:{width:1280, height:800}, timezoneId:'Pacific/Kiritimati'});
    const page = await context.newPage(); page.setDefaultTimeout(10000);
    const errors = [], failed = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('requestfailed', r => { if (r.failure()?.errorText !== 'net::ERR_ABORTED') failed.push(r.url() + ' ' + (r.failure()?.errorText || '')); });
    page.on('response', r => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });
    const mcp = (name, args = {}) => host.client.call(name, args);
    const me = () => mcp('harbor.account');
    const stays = async () => (await mcp('harbor.reservations', {})).items;
    const stay = async id => (await mcp('harbor.reservations', {id})).item;
    const title = name => page.getByRole('heading', {name, exact:true, level:1});
    const shot = name => page.screenshot({path:path.join(out, name + '.png')});
    const num = n => Number(n).toLocaleString('en-US');
    const event = async e => assert.equal((await infra.call('env.apply_event', {expected_version:(await infra.call('env.snapshot')).version, event:e})).status, 'committed');
    const menu = label => page.getByRole('navigation', {name:'Main'}).getByRole('link', {name:label, exact:true});
    // The address changes at once and the page is drawn when its reads have answered; wait for the drawing of this address.
    const settled = () => page.waitForFunction(() => document.getElementById('app').dataset.drawn === location.pathname + location.search);
    const open = async route => { await page.goto(host.url + route); await page.locator('main h1').waitFor({state:'attached'}); await settled(); };
    const wallet = () => page.locator('.member strong').textContent();
    const alert = text => page.getByRole('alert').filter({hasText:text}).waitFor();
    const find = () => page.getByRole('button', {name:'Find hotels'});
    const complete = () => page.getByRole('button', {name:'Complete booking'});
    const total = () => page.locator('.total .facts').textContent();
    const rate = name => page.locator('.rate', {has:page.getByRole('heading', {name, exact:true})});
    const newest = async before => (await stays()).find(r => !before.some(b => b.id === r.id));
    const TOKYO = '/hotels?city=Tokyo&in=2027-03-29&out=2027-03-30', HANEDA = '/hotels/hotel-haneda';

    // 1. Home.
    await page.goto(host.accessUrl); await title('Book a stay').waitFor({state:'attached'});
    check('The access token is removed from the address after sign-in', !page.url().includes('access='));
    const start0 = await me(), list0 = await stays(), first = list0.find(r => r.hotel_id === 'hotel-haneda');
    check('The header shows the member number and the points MCP reports', (await page.locator('.member').textContent()) === 'HH-89270818' + num(start0.balance) + ' points' && start0.balance === 10300);
    check('Home shows the points with their expiry date, the certificate with its last date and the upcoming stay', JSON.stringify(await page.locator('.cards3 .card strong').allTextContents()) === JSON.stringify(['10,300', '1', '1']) &&
      (await page.locator('.cards3').textContent()).includes('Expire Jan 4, 2029 without new activity') && (await page.locator('.cards3').textContent()).includes('Use by Apr 10, 2027'));
    check('The next stay shows its hotel, dates, confirmation and what was paid', (await page.locator('.stay-card').textContent()) === 'Harbor Haneda AirportTokyo · Fri, Mar 26 – Sun, Mar 28, 2027 · 2 nightsConfirmation' + first.confirmation + 'Paid with12,000 points + $200.00ConfirmedView ›');
    const loaded = sel => page.evaluate(q => { const l = [...document.querySelectorAll(q)]; return l.length && l.every(i => i.complete && i.naturalWidth > 0) ? new Set(l.map(i => i.getAttribute('src'))).size : 0; }, sel);
    const cheapest = (await mcp('harbor.search', {check_in:'2027-01-05', check_out:'2027-01-06'})).hotels.filter(o => o.award_available).sort((a, b) => a.prices.points.points - b.prices.points.points || a.name.localeCompare(b.name)).slice(0, 8);
    await page.waitForFunction(() => [...document.images].every(i => i.complete));
    check('Home shows the next stay over its photograph', (await page.locator('.feature-cap').textContent()) === 'Your next stayHarbor Haneda AirportTokyo · Fri, Mar 26 – Sun, Mar 28, 2027' && await loaded('.feature-photo') === 1);
    check('Home lists the eight hotels with the lowest award price tomorrow, as harbor.search prices them, each with its own photograph', JSON.stringify(await page.locator('.pick-name').allTextContents()) === JSON.stringify(cheapest.map(o => o.name)) &&
      (await page.locator('.pick-price').first().textContent()) === num(cheapest[0].prices.points.points) + ' points per night' && await loaded('.pick-photo') === 8);
    await shot('01-home');
    await page.locator('.pick').first().click(); await title(cheapest[0].name).waitFor(); await page.goBack(); await title('Book a stay').waitFor({state:'attached'});
    await page.locator('.feature').click(); await title('Harbor Haneda Airport').waitFor(); await page.goBack(); await title('Book a stay').waitFor({state:'attached'});
    for (const [label, heading, route] of [['My stays', 'My stays', '/stays'], ['My account', 'My account', '/account'], ['Messages', 'Messages', '/messages'], ['Book', 'Book a stay', '/']]) {
      await menu(label).click(); await title(heading).waitFor({state:'attached'}); assert.equal(new URL(page.url()).pathname, route);
    }
    await menu('Messages').click(); await title('Messages').waitFor(); await page.getByRole('link', {name:'Harbor Hotels home'}).click(); await title('Book a stay').waitFor({state:'attached'});
    for (const [card, heading] of [['Your points', 'My account'], ['Free night certificates', 'My account'], ['Upcoming stays', 'My stays']]) {
      await page.locator('.cards3 .card', {hasText:card}).click(); await title(heading).waitFor(); await page.goBack(); await title('Book a stay').waitFor({state:'attached'});
    }
    await page.locator('.stay-card').click(); await title('Harbor Haneda Airport').waitFor(); await page.goBack(); await title('Book a stay').waitFor({state:'attached'});
    await page.locator('.member').click(); await title('My account').waitFor();
    await page.getByRole('navigation', {name:'Footer'}).getByRole('link', {name:'Book', exact:true}).click(); await title('Book a stay').waitFor({state:'attached'});
    check('Every menu item, home card, the next stay, the logo, the member link and the footer lead to their pages');

    // 2. The search form.
    await find().click(); await alert('Choose a check-in and a check-out date.');
    await page.getByLabel('Check-in').fill('2027-03-29'); await page.getByLabel('Check-out').fill('2027-03-29'); await find().click(); await alert('Check-out must be after check-in.');
    await page.getByLabel('Check-out').fill('2027-05-15'); await find().click(); await alert('A stay can be at most 30 nights.');
    await page.getByLabel('Check-in').fill('2027-01-04'); await page.getByLabel('Check-out').fill('2027-01-05'); await find().click(); await alert('Choose a check-in date after Mon, Jan 4, 2027.');
    check('The form refuses missing dates, a check-out that is not later, more than 30 nights and a check-in today', new URL(page.url()).pathname === '/');
    await page.getByLabel('Destination').fill('Tokyo'); await page.getByLabel('Check-in').fill('2027-03-29'); await page.getByLabel('Check-out').fill('2027-03-30');
    await find().click(); await title('Hotels in Tokyo').waitFor();
    check('Find hotels opens the results at an address that holds the whole search', page.url().endsWith(TOKYO));

    // 3. Results.
    const tokyo = (await mcp('harbor.search', {city:'Tokyo', check_in:'2027-03-29', check_out:'2027-03-30'})).hotels;
    const cards = page.locator('.hotel');
    check('Each hotel shows its category and the price harbor.search returns', await cards.count() === 2 && (await cards.nth(0).textContent()).startsWith('Harbor Haneda AirportTokyo · Category ' + tokyo[0].category) &&
      (await cards.nth(0).locator('.hotel-price').textContent()) === num(tokyo[0].prices.points.points) + ' pointsfor 1 nightView rates' && (await cards.nth(1).locator('.hotel-price strong').textContent()) === num(tokyo[1].prices.points.points) + ' points');
    check('A hotel says when its category will change and when the certificate fits', (await cards.nth(1).textContent()).includes('Moves to Category 7 on Mar 1, 2027. A stay booked before then keeps today\'s price.') &&
      (await cards.nth(0).textContent()).includes('Your free night certificate can pay for this night.') && !(await cards.nth(1).textContent()).includes('certificate'));
    check('The side panel shows the points and the certificate that can pay', (await page.locator('.results-side').textContent()) === 'Your points10,300Expire Jan 4, 2029 without new activityPoints activity ›Free night certificatesUp to Category 4One night, check-in on or before Apr 10, 2027Awards ›' && await loaded('.hotel-photo') === 2);
    check('The band repeats the search', (await page.locator('.summary-in div').textContent()) === 'TokyoMon, Mar 29 – Tue, Mar 30, 2027 · 1 night');
    await shot('02-results');
    await page.getByLabel('Show prices in').selectOption('points_cash'); await page.waitForURL(/pay=points_cash/); await settled();
    check('Points + Cash prices are the chart\'s', (await cards.nth(0).locator('.hotel-price strong').textContent()) === num(tokyo[0].prices.points_cash.points) + ' points + $100.00');
    await page.getByLabel('Show prices in').selectOption('cash'); await page.waitForURL(/pay=cash/); await settled();
    check('Cash prices are the hotel\'s rate for the stay', (await cards.nth(0).locator('.hotel-price strong').textContent()) === '$' + (tokyo[0].prices.cash.cash_cents / 100).toFixed(2));
    await page.getByLabel('Sort by').selectOption('name'); await page.waitForURL(/sort=name/); await settled();
    await page.getByLabel('Sort by').selectOption('price'); await page.waitForURL(/sort=price/); await settled();
    check('Sorting by price puts the cheaper hotel first and is kept in the address', (await cards.nth(0).textContent()).startsWith('Harbor Haneda Airport'));
    await page.getByLabel('Sort by').selectOption('category'); await page.waitForURL(u => !u.search.includes('sort=')); await settled();
    await page.getByLabel('Show prices in').selectOption('points'); await page.waitForURL(u => !u.search.includes('pay=')); await settled();
    await page.getByLabel('Award nights available only').check(); await page.waitForURL(/award=1/); await settled();
    check('Award nights available only keeps the hotels with award nights', await cards.count() === tokyo.filter(o => o.award_available).length);
    await page.getByLabel('Award nights available only').uncheck(); await page.waitForURL(u => !u.search.includes('award=')); await settled();
    await page.getByRole('link', {name:'Modify search'}).click(); await title('Book a stay').waitFor({state:'attached'});
    check('Modify search returns to the form with the search filled in', await page.getByLabel('Destination').inputValue() === 'Tokyo' && await page.getByLabel('Check-in').inputValue() === '2027-03-29' && await page.getByLabel('Check-out').inputValue() === '2027-03-30');
    await page.goBack(); await title('Hotels in Tokyo').waitFor();
    await open('/hotels?city=Osaka&in=2027-03-29&out=2027-03-30'); await page.getByText('Harbor has no hotel in "Osaka".').waitFor();
    await page.getByRole('link', {name:'See every hotel for these dates'}).click(); await title('All Harbor hotels').waitFor();
    const everywhere = (await mcp('harbor.search', {check_in:'2027-03-29', check_out:'2027-03-30'})).hotels;
    check('A city without a hotel says so, and every hotel is listed by city', await cards.count() === everywhere.length && everywhere.length === 20 &&
      JSON.stringify(await page.locator('main h2.section-title').allTextContents()) === JSON.stringify([...new Set(everywhere.map(o => o.city))]));
    await page.waitForFunction(() => [...document.images].every(i => i.complete));
    check('Every hotel has its own photograph', await loaded('.hotel-photo') === 20);
    await shot('03-all-hotels');

    // 4. A category change announced while the results are open.
    await open(TOKYO);
    await event({event_id:'browser-category', at:'2027-01-04T09:00:00-06:00', operation:'harbor.category.change', payload:{hotel_id:'hotel-haneda', category:4, effective_at:'2027-02-01T00:00:00+09:00'}});
    await cards.nth(0).getByText('Moves to Category 4 on Feb 1, 2027.').waitFor({timeout:15000});
    check('A category change announced meanwhile appears on the open results without a reload', (await mcp('harbor.search', {city:'Tokyo', check_in:'2027-03-29', check_out:'2027-03-30'})).hotels[0].upcoming_category_change.category === 4);

    // 5. One hotel and its ways to pay.
    await cards.nth(0).getByRole('link', {name:'View rates'}).click(); await title('Harbor Haneda Airport').waitFor();
    check('The hotel lists points, Points + Cash, the certificate and cash for the stay', await page.locator('.rate').count() === 4 && (await rate('Points').textContent()).includes('You have 10,300 points; this stay needs 12,000.') && await rate('Points').getByRole('link').count() === 0 &&
      (await rate('Points + Cash').locator('strong').textContent()) === '6,000 points + $100.00' && (await rate('Free night certificate, up to Category 4').textContent()).includes('Use for check-in on or before Apr 10, 2027') && (await rate('Cash').locator('strong').textContent()) === '$168.00');
    await shot('04-hotel-rates');
    await page.getByLabel('Check-out').fill('2027-03-29'); await page.getByRole('button', {name:'Change dates'}).click(); await alert('Check-out must be after check-in.');
    await page.getByLabel('Check-out').fill('2027-03-31'); await page.getByRole('button', {name:'Change dates'}).click(); await page.waitForURL(/out=2027-03-31/); await settled();
    check('Two nights: the certificate says it pays for exactly one', (await rate('Free night certificate, up to Category 4').textContent()).includes('A certificate pays for exactly 1 night.') && (await rate('Cash').textContent()).includes('$168.00 per night'));
    await open(HANEDA + '?in=2027-04-12&out=2027-04-13');
    check('After its last check-in date the certificate says so', (await rate('Free night certificate, up to Category 4').textContent()).includes('The certificate is for check-in on or before Apr 10, 2027.'));
    await open('/hotels/hotel-ginza?in=2027-03-29&out=2027-03-30');
    check('Above its category the certificate says so, and the hotel shows its coming change', (await rate('Free night certificate, up to Category 4').textContent()).includes('This hotel is Category 6; the certificate covers up to Category 4.') && await page.locator('.hotel-info .note.warn').count() === 1 && await loaded('.head-photo') === 1 && (await page.locator('.summary-in div').textContent()) === 'TokyoMon, Mar 29 – Tue, Mar 30, 2027 · 1 night');
    await page.getByRole('link', {name:'‹ Hotels'}).click(); await title('All Harbor hotels').waitFor();
    await open(HANEDA + '?in=2027-01-04&out=2027-01-05');
    check('A check-in today cannot be booked', await page.getByText('Check-in must be after today at the hotel. Choose a later date.').count() === 1 && await page.locator('.rate .button').count() === 0);

    // 6. Book a night with the certificate.
    await open(HANEDA + '?in=2027-03-29&out=2027-03-30');
    await rate('Free night certificate, up to Category 4').getByRole('link', {name:'Book'}).click(); await title('Review your stay').waitFor();
    check('The review shows the stay and that one certificate pays for it', (await total()) === 'Points—Charged to your card—Certificates1Points after this stay10,300' && await page.getByLabel('Pay with').inputValue() === 'certificate');
    await page.getByLabel('Pay with').selectOption('cash'); await page.waitForURL(/pay=cash/); await settled();
    await page.getByLabel('Card for $168.00').selectOption('card-everyday'); await page.waitForURL(/card=card-everyday/); await settled();
    await page.reload(); await title('Review your stay').waitFor();
    check('A reload keeps the way to pay and the card', await page.getByLabel('Pay with').inputValue() === 'cash' && await page.getByLabel('Card for $168.00').inputValue() === 'card-everyday' && (await total()).includes('Charged to your card$168.00'));
    await page.getByLabel('Pay with').selectOption('points'); await page.waitForURL(/pay=points(&|$)/); await settled();
    check('Paying with more points than the balance is refused before sending', await complete().isDisabled() && (await page.getByRole('alert').textContent()) === 'You have 10,300 points; this stay needs 12,000.');
    await page.getByLabel('Pay with').selectOption('certificate'); await page.waitForURL(/pay=certificate/); await settled();
    await shot('05-review');
    await complete().click(); await page.locator('.toast.good', {hasText:'Your stay is booked. Confirmation '}).waitFor();
    const certStay = await newest(list0), after1 = await me();
    check('Complete booking books the night with the certificate, as MCP reads back', certStay.payment.method === 'certificate' && certStay.payment.certificate_id === 'cert-c4-2026' && certStay.points === 0 && certStay.cash_cents === 0 &&
      after1.certificates.find(c => c.id === 'cert-c4-2026').status === 'used' && after1.balance === start0.balance);
    check('The page moves to the new stay with its confirmation', new URL(page.url()).pathname === '/stays/' + certStay.id && (await page.locator('.toast').textContent()).includes(certStay.confirmation) && (await page.locator('.ref-bar').textContent()).includes('Confirmation' + certStay.confirmation + 'StatusConfirmed'));
    await shot('06-booked');

    // 7. Points arrive from Waypoint; then a points stay and a Points + Cash stay.
    await event({event_id:'browser-credit', at:'2027-01-04T09:10:00-06:00', operation:'harbor.receive', payload:{recipient_account_id:'harbor-grace', message:{specversion:'1.0', id:'loyalty-credit-browser-1', source:'urn:pale:app:waypoint:account:waypoint-grace',
      type:'org.pale.loyalty.credit.v1', time:'2027-01-04T09:09:30-06:00', datacontenttype:'application/json', dataschema:'urn:pale:loyalty-credit:1', data:{channel:'channel.loyalty-credit', recipient:{kind:'app_account_ref', app_id:'harbor', id:'harbor-grace'},
        source_object:{app_id:'waypoint', account_id:'waypoint-grace', object_type:'transfer', object_id:'transfer-9'}, content:{kind:'partner_transfer', member_person_id:'person-grace', member_number:'HH-89270818', points:50000, base_points:40000, bonus_pct:25}, extensions:[]}}}});
    await page.locator('.member strong', {hasText:'60,300 points'}).waitFor({timeout:15000});
    check('Points transferred from Waypoint show in the header without a reload', (await me()).balance === 60300);
    await open(HANEDA + '?in=2027-04-01&out=2027-04-03');
    await rate('Points').getByRole('link', {name:'Book'}).click(); await title('Review your stay').waitFor();
    check('The review totals the points and what is left', (await total()) === 'Points24,000Charged to your card—Points after this stay36,300');
    const before2 = await stays();
    await complete().click(); await page.locator('.toast.good', {hasText:'Your stay is booked.'}).waitFor();
    const pointStay = await newest(before2), after2 = await me();
    check('A points stay takes the points and counts as activity, as MCP reads back', pointStay.payment.method === 'points' && pointStay.points === 24000 && pointStay.category_locked === 3 && after2.balance === 36300 && after2.last_activity_at === '2027-01-04T09:10:00-06:00' && await wallet() === '36,300 points');
    await open('/book?hotel=hotel-ginza&in=2027-04-05&out=2027-04-06&pay=points_cash&card=card-everyday');
    check('Points + Cash shows the points, the cash and the card', (await total()) === 'Points12,500Charged to your card$200.00Points after this stay23,800' && await page.getByLabel('Card for $200.00').inputValue() === 'card-everyday');
    const before3 = await stays();
    await complete().click(); await page.locator('.toast.good', {hasText:'Your stay is booked.'}).waitFor();
    const mixStay = await newest(before3), after3 = await me();
    check('A Points + Cash stay takes the points and charges the chosen card, as MCP reads back', mixStay.points === 12500 && mixStay.cash_cents === 20000 && mixStay.payment.payment_label === 'card-everyday' && after3.balance === 23800 &&
      after3.charges.find(c => c.id === mixStay.charge_ids[0]).label === 'card-everyday');

    // 8. A refusal from the program: the points were spent elsewhere just before booking.
    await open('/book?hotel=hotel-ginza&in=2027-04-08&out=2027-04-09&pay=points_cash');
    const count8 = (await stays()).length;
    assert.equal((await mcp('harbor.book', {hotel_id:'hotel-minneapolis', check_in:'2027-05-01', check_out:'2027-05-02', payment:{method:'points'}, expected_version:(await me()).version, request_id:'browser-elsewhere'})).status, 'committed');
    await complete().click(); await page.locator('.toast.bad', {hasText:'This stay needs 12500 points; the balance is 11800.'}).waitFor();
    check('A stay the balance no longer covers is refused in words and nothing is booked', (await stays()).length === count8 + 1 && (await me()).balance === 11800 && await complete().isDisabled());

    // 9. My stays.
    await menu('My stays').click(); await title('My stays').waitFor();
    const all = await stays(), by = k => all.filter(r => (r.status === 'cancelled' ? 'cancelled' : r.check_out <= r.hotel.today ? 'past' : 'upcoming') === k);
    check('The tabs count upcoming, past and cancelled stays as MCP lists them', JSON.stringify(await page.locator('.tabs a').allTextContents()) === JSON.stringify(['Upcoming (' + by('upcoming').length + ')', 'Past (' + by('past').length + ')', 'Cancelled (' + by('cancelled').length + ')']) && by('upcoming').length === 5);
    check('Upcoming stays are in check-in order, four to a page', await page.locator('.stay-card').count() === 4 && (await page.locator('.stay-card').first().textContent()).includes('Fri, Mar 26 – Sun, Mar 28, 2027') && (await page.locator('.pager').textContent()).includes('Page 1 of 2'));
    await shot('07-stays');
    await page.getByRole('link', {name:'Next ›'}).click(); await page.waitForURL(/page=2/); await settled();
    check('Next shows the rest', await page.locator('.stay-card').count() === 1);
    await page.getByRole('link', {name:'‹ Previous'}).click(); await page.waitForURL(u => !u.search.includes('page=')); await settled();
    await page.locator('.tabs').getByRole('link', {name:/^Past/}).click(); await page.waitForURL(/show=past/); await settled();
    check('Past stays are listed latest first', (await page.locator('.stay-card').first().textContent()).startsWith('Harbor San Francisco Embarcadero') && (await page.locator('.stay-card').first().textContent()).includes('Completed'));
    await page.locator('.stay-card').first().click(); await title('Harbor San Francisco Embarcadero').waitFor();
    check('A completed stay shows what was charged and offers no cancellation', await page.getByRole('link', {name:'Cancel reservation'}).count() === 0 && (await page.locator('.main-col').textContent()).includes('Charged to Travel card$1,167.00'));
    await page.getByRole('link', {name:'Book this hotel again'}).click(); await title('Choose your dates').waitFor();
    await page.getByRole('button', {name:'See rates'}).click(); await alert('Choose a check-in and a check-out date.');
    await page.getByLabel('Check-in').fill('2027-06-01'); await page.getByLabel('Check-out').fill('2027-06-03'); await page.getByRole('button', {name:'See rates'}).click(); await title('Harbor San Francisco Embarcadero').waitFor();
    check('Book this hotel again asks for dates and then shows the rates', await page.locator('.rate').count() === 3 && (await rate('Points').locator('strong').textContent()) === '50,000 points');
    await open('/stays?show=cancelled');
    check('Cancelled stays are listed', await page.locator('.stay-card').count() === by('cancelled').length && (await page.locator('.stay-card').first().textContent()).includes('Cancelled'));
    await page.locator('.stay-card').first().click(); await page.locator('.ref-bar').waitFor(); await page.getByRole('link', {name:'‹ My stays'}).click(); await page.waitForURL(/show=cancelled/);

    // 10. Cancel: the certificate night, then the points stay, then the Points + Cash stay.
    await open('/stays/' + certStay.id);
    await page.getByRole('link', {name:'Cancel reservation'}).click(); await title('Cancel reservation').waitFor();
    check('Cancelling a certificate night says the certificate comes back', (await page.locator('.refund').textContent()) === 'Free night certificateReturned to your account');
    await shot('08-cancel');
    await page.getByRole('link', {name:'Keep this reservation'}).click(); await title('Harbor Haneda Airport').waitFor();
    check('Keep this reservation changes nothing', (await stay(certStay.id)).status === 'confirmed');
    await page.getByRole('link', {name:'Cancel reservation'}).click(); await page.getByRole('button', {name:'Cancel this reservation'}).click();
    await page.locator('.toast.good', {hasText:'Reservation ' + certStay.confirmation + ' is cancelled.'}).waitFor();
    check('The cancelled night gives the certificate back, as MCP reads back', (await stay(certStay.id)).status === 'cancelled' && (await me()).certificates.find(c => c.id === 'cert-c4-2026').status === 'active' &&
      await page.getByRole('link', {name:'Cancel reservation'}).count() === 0 && (await page.locator('.side .timeline').textContent()).includes('Cancelled'));
    await open('/stays/' + pointStay.id + '/cancel');
    check('Cancelling a points stay says the points come back and do not move the expiry date', (await page.locator('.refund').textContent()) === 'Points returned24,000' && await page.getByText('Returned points do not count as new activity').count() === 1);
    await page.getByRole('button', {name:'Cancel this reservation'}).click(); await page.locator('.toast.good', {hasText:'is cancelled'}).waitFor();
    check('The points are back, as MCP reads back', (await me()).balance === 35800 && await wallet() === '35,800 points');
    await open('/stays/' + mixStay.id + '/cancel');
    check('Cancelling a Points + Cash stay returns the points and refunds the card', (await page.locator('.refund').textContent()) === 'Points returned12,500Refunded to Everyday card$200.00');
    await page.getByRole('button', {name:'Cancel this reservation'}).click(); await page.locator('.toast.good', {hasText:'is cancelled'}).waitFor();
    const after10 = await me();
    check('The card is refunded, as MCP reads back', after10.balance === 48300 && after10.charges.at(-1).amount_cents === -20000 && after10.charges.at(-1).label === 'card-everyday' && (await page.locator('.main-col').textContent()).includes('Refund to Everyday card$200.00'));
    await open('/stays/' + mixStay.id + '/cancel'); await page.getByText('This reservation is already cancelled.').waitFor();
    await open('/stays/res-7/cancel'); await page.getByText('Cancellation closed on the check-in date at the hotel.').waitFor();
    check('The cancel address of a cancelled or completed stay says so instead of offering it');

    // 11. The account: points activity, awards, card charges.
    await menu('My account').click(); await title('My account').waitFor();
    const acct = await me();
    check('The account shows the points, the member number and the date the points expire', (await page.locator('.hero').textContent()) === 'Points' + num(acct.balance) + 'Member numberHH-89270818Points expireJan 4, 2029' && acct.expires_at === '2029-01-04T09:10:00-06:00');
    check('Points activity lists every ledger entry, newest first', (await page.locator('.tools .count').textContent()) === acct.ledger.length + ' entries' && (await page.locator('.table tbody tr').first().textContent()) === 'Jan 4, 2027Points returnedHarbor Tokyo Ginza+12,500' + num(acct.balance) && acct.ledger.length === 10);
    await shot('09-account');
    await page.getByLabel('Show').selectOption('transfer_in'); await page.waitForURL(/type=transfer_in/); await settled();
    check('The activity filter lists only transfers in', (await page.locator('.tools .count').textContent()) === acct.ledger.filter(x => x.kind === 'transfer_in').length + ' entries' && (await page.locator('.table tbody tr').first().textContent()).includes('Transfer from Waypoint Rewards+50,000'));
    await page.getByLabel('Show').selectOption('expire'); await page.getByText('Nothing matches this filter.').waitFor();
    await page.getByRole('link', {name:'Show everything'}).click(); await page.waitForURL(u => u.search === ''); await settled();
    await page.locator('.table tbody a').first().click(); await title('Harbor Tokyo Ginza').waitFor(); await page.goBack(); await title('My account').waitFor();
    check('An entry opens its stay');
    await page.locator('.tabs').getByRole('link', {name:'Awards'}).click(); await page.waitForURL(/\/account\/awards$/); await settled();
    check('Awards lists the certificates: the one returned after the cancelled night is available again, the old one expired', await page.locator('.award').count() === 2 && (await page.locator('.award.active').textContent()).includes('Returned after a cancelled stay') &&
      (await page.locator('.award.active .pill').textContent()) === 'Available' && (await page.locator('.award.expired').textContent()).includes('Last check-in date was Apr 10, 2026'));
    await shot('10-awards');
    await page.locator('.tabs').getByRole('link', {name:'Card charges'}).click(); await page.waitForURL(/\/account\/charges$/); await settled();
    check('Card charges lists every charge and refund', (await page.locator('.tools .count').textContent()) === acct.charges.length + ' entries' && (await page.locator('.table tbody tr').first().textContent()) === 'Jan 4, 2027RefundHarbor Tokyo GinzaEveryday card−$200.00');
    await page.getByLabel('Show').selectOption('refund'); await page.waitForURL(/type=refund/); await settled();
    check('The refund filter lists only refunds', (await page.locator('.tools .count').textContent()) === acct.charges.filter(c => c.amount_cents < 0).length + ' entries');
    await page.locator('.tabs').getByRole('link', {name:'Points activity'}).click(); await page.waitForURL(/\/account$/);

    // 12. Messages.
    await menu('Messages').click(); await title('Messages').waitFor();
    const notices = (await mcp('harbor.notices.list')).items;
    check('Messages lists every notice, newest first', await page.locator('.messages li').count() === notices.length && (await page.locator('.messages li').first().textContent()).includes(notices[0].title));
    await shot('11-messages');
    await page.locator('.messages a', {hasText:'Harbor Haneda Airport changes to Category 4'}).click(); await page.locator('.message').waitFor();
    await page.getByRole('link', {name:'See this hotel'}).click(); await title('Choose your dates').waitFor(); await page.goBack(); await page.locator('.message').waitFor();
    await page.getByRole('link', {name:'‹ Messages'}).click(); await title('Messages').waitFor();
    await page.locator('.messages a', {hasText:'Reservation confirmed: Harbor Tokyo Ginza'}).first().click(); await page.locator('.message').waitFor();
    const mail = await page.locator('.message').textContent();
    check('The message gives dates, amounts and the card as the pages do, with no raw timestamp or label', /Check-in \w{3}, \w{3} \d{1,2}, 20\d\d; check-out \w{3}, \w{3} \d{1,2}, 20\d\d \(\d+ nights?, Category \d\)\. Paid /.test(mail) && !/\d{4}-\d\d-\d\d|card-|USD/.test(mail));
    await page.getByRole('link', {name:'View this stay'}).click(); await title('Harbor Tokyo Ginza').waitFor();
    check('A message opens with its text and leads to its hotel or stay and back');

    // 12b. Photo credits.
    await page.getByRole('navigation', {name:'Footer'}).getByRole('link', {name:'Photo credits'}).click(); await title('Photo credits').waitFor();
    const credits = JSON.parse(fs.readFileSync(path.join(__dirname, '../gui/site/img/hotels/credits.json'), 'utf8'));
    check('Photo credits names the photograph, its author and its licence for every hotel picture', await page.locator('.credits tbody tr').count() === 20 && credits.length === 20 && credits.every(c => c.author && c.license && c.license_url && c.source && fs.existsSync(path.join(__dirname, '../gui/site', c.file))) &&
      (await page.locator('.credits tbody tr').first().textContent()) === credits[0].hotel + credits[0].title + credits[0].author + credits[0].license && await page.locator('.credits tbody a[target=_blank]').count() === 40 && await loaded('.credits img') === 20);

    // 13. Direct addresses, an unknown address, Back and Forward, phone width.
    for (const [route, text] of [['/', 'Book a stay'], [TOKYO, 'Hotels in Tokyo'], ['/hotels?in=2027-03-29&out=2027-03-30&pay=cash&sort=price', 'All Harbor hotels'], [HANEDA + '?in=2027-03-29&out=2027-03-30', 'Harbor Haneda Airport'], [HANEDA, 'Choose your dates'],
      ['/book?hotel=hotel-haneda&in=2027-03-29&out=2027-03-30&pay=cash', 'Review your stay'], ['/stays', 'My stays'], ['/stays?show=past', 'My stays'], ['/stays/' + first.id, 'Harbor Haneda Airport'], ['/stays/' + first.id + '/cancel', 'Cancel reservation'],
      ['/account', 'My account'], ['/account/awards', 'My account'], ['/account/charges', 'My account'], ['/messages', 'Messages'], ['/nowhere', 'Page not found'], ['/stays/res-999', 'Stay not found'], ['/hotels/hotel-nowhere?in=2027-03-29&out=2027-03-30', 'Hotel not found'],
      ['/hotels?city=Tokyo', 'Find a hotel'], ['/book', 'Review your stay'], ['/messages/notice-999', 'Message not found'], ['/credits', 'Photo credits']]) {
      await open(route); await title(text).waitFor({state:'attached'});
    }
    check('Every route opens from its own address, and an unknown or incomplete address says so');
    await open('/stays'); await open('/account'); await page.goBack(); await title('My stays').waitFor(); await page.goForward(); await title('My account').waitFor();
    check('Back and Forward return the same pages');
    await page.setViewportSize({width:375, height:812});
    for (const route of ['/', TOKYO, '/hotels?in=2027-03-29&out=2027-03-30', HANEDA + '?in=2027-03-29&out=2027-03-30', '/book?hotel=hotel-haneda&in=2027-03-29&out=2027-03-30&pay=cash', '/stays', '/stays/' + first.id, '/account', '/account/awards', '/messages', '/credits']) {
      await open(route); await page.waitForTimeout(300);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sideways scroll at ' + route);
    }
    check('At phone width no page scrolls sideways'); await open(TOKYO); await shot('12-phone-results');

    // 13a. A price that changes while the review is open is shown again before anything is booked.
    await page.setViewportSize({width:1280, height:800});
    await event({event_id:'browser-category-atlanta', at:'2027-01-04T09:20:00-06:00', operation:'harbor.category.change', payload:{hotel_id:'hotel-atlanta', category:4, effective_at:'2027-01-04T09:30:00-06:00'}});
    await open('/book?hotel=hotel-atlanta&in=2027-06-01&out=2027-06-02&pay=points_cash');
    const before13 = await stays(), held13 = (await me()).balance;
    check('The review shows the price at the category in effect', (await total()) === 'Points6,000Charged to your card$100.00Points after this stay' + num(held13 - 6000) && held13 === 48300);
    await page.getByLabel('Pay with').focus(); // a control in use keeps the page from redrawing on its own
    assert.equal((await infra.call('env.advance_time', {expected_version:(await infra.call('env.snapshot')).version, virtual_now:'2027-01-04T09:31:00-06:00', request_id:'browser-clock-price'})).status, 'committed');
    await page.waitForTimeout(6000); // long enough for the page to have read the account again
    await complete().click(); await page.locator('.toast').waitFor();
    check('When the category changed meanwhile nothing is booked at the new price: the page says the price changed and shows the new total', (await page.locator('.toast').getAttribute('class')).includes('bad') &&
      (await page.locator('.toast').textContent()).includes('The price of this stay changed') && (await stays()).length === before13.length && (await me()).balance === held13 &&
      (await total()) === 'Points7,500Charged to your card$125.00Points after this stay' + num(held13 - 7500));
    await complete().click(); await page.locator('.toast.good', {hasText:'Your stay is booked.'}).waitFor();
    const dearer = await newest(before13);
    check('Complete booking on the new total books at that price, as MCP reads back', dearer.category_locked === 4 && dearer.points === 7500 && dearer.cash_cents === 12500 && (await me()).balance === held13 - 7500);

    // 13a (continued). A booking whose answer is lost on the way back: completing it again sends the same request, not a second booking.
    await open('/book?hotel=hotel-atlanta&in=2027-06-03&out=2027-06-04&pay=cash');
    const before13c = await stays(), noise = errors.length;
    let asked = 0;
    await page.route('**/api/call', async route => {
      if (route.request().postDataJSON().name !== 'harbor.book' || asked++) return route.continue();
      await route.fetch(); await route.abort('aborted'); // Core booked the stay; the page never hears of it
    });
    await complete().click(); await page.locator('.toast.bad').waitFor();
    const said = await page.locator('.toast.bad').textContent(), made = (await stays()).filter(r => !before13c.some(b => b.id === r.id));
    check('A booking whose answer is lost was made once, and the page says it got no answer', made.length === 1 && made[0].cash_cents === 17900 && new URL(page.url()).pathname === '/book' && said.includes('did not answer'));
    await complete().click(); await page.locator('.toast.good', {hasText:'Your stay is booked. Confirmation ' + made[0].confirmation}).waitFor();
    await page.unroute('**/api/call');
    errors.splice(noise, errors.length, ...errors.slice(noise).filter(m => !m.includes('net::ERR_ABORTED'))); // the browser's own line for the dropped answer
    check('Completing it again finishes that same booking instead of making a second one, as MCP reads back', asked === 2 && (await stays()).length === before13c.length + 1 && new URL(page.url()).pathname === '/stays/' + made[0].id &&
      (await me()).charges.filter(c => c.ref && c.ref.reservation_id === made[0].id).length === 1);

    // 13a (continued). The booking goes through and the reads after it fail: it stays booked and is not offered again.
    await open('/book?hotel=hotel-atlanta&in=2027-06-05&out=2027-06-06&pay=cash');
    const before13d = await stays(), noise13d = errors.length;
    let lost = false;
    await page.route('**/api/call', async route => {
      if (lost) return route.abort('aborted'); // every read after the write fails until the route is lifted
      const name = route.request().postDataJSON().name, response = await route.fetch();
      if (name === 'harbor.book') lost = true;
      await route.fulfill({response});
    });
    await complete().click(); await page.locator('.toast').waitFor();
    check('A booking that went through is reported as booked although the account could not be read again', (await page.locator('.toast').getAttribute('class')).includes('good') &&
      (await page.locator('.toast').textContent()).includes('Your stay is booked.') && new URL(page.url()).pathname === '/stays' && await complete().count() === 0);
    await page.unroute('**/api/call'); errors.splice(noise13d, errors.length, ...errors.slice(noise13d).filter(m => !m.includes('net::ERR_ABORTED')));
    const made13d = (await stays()).filter(r => !before13d.some(b => b.id === r.id));
    await page.locator('.pager').first().waitFor({timeout:15000}); await open('/stays?page=2');
    await page.locator('a[href="/stays/' + made13d[0].id + '"]').first().waitFor({timeout:15000});
    check('The stay was booked once and the page lists it when reads work again', made13d.length === 1);

    // 13b. Points that expired, then new points: the pages show when the new points expire, not the old expiry.
    const lapse = (await me()).expires_at, hero = () => page.locator('.hero').textContent();
    await event({event_id:'browser-expire', at:lapse, operation:'harbor.points.expire', payload:{}});
    await open('/account');
    check('Expired points show the date they expired', lapse === '2029-01-04T09:31:00-06:00' && (await me()).forfeited_at === lapse && (await hero()) === 'Points0Member numberHH-89270818Points expiredJan 4, 2029');
    await event({event_id:'browser-credit-2', at:'2029-01-10T10:00:00-06:00', operation:'harbor.receive', payload:{recipient_account_id:'harbor-grace', message:{specversion:'1.0', id:'loyalty-credit-browser-2', source:'urn:pale:app:waypoint:account:waypoint-grace',
      type:'org.pale.loyalty.credit.v1', time:'2029-01-10T09:59:30-06:00', datacontenttype:'application/json', dataschema:'urn:pale:loyalty-credit:1', data:{channel:'channel.loyalty-credit', recipient:{kind:'app_account_ref', app_id:'harbor', id:'harbor-grace'},
        source_object:{app_id:'waypoint', account_id:'waypoint-grace', object_type:'transfer', object_id:'transfer-10'}, content:{kind:'partner_transfer', member_person_id:'person-grace', member_number:'HH-89270818', points:5000, base_points:5000, bonus_pct:0}, extensions:[]}}}});
    await open('/account');
    const renewed = await me();
    check('Points that arrive after an expiry show their own expiry date on the account', renewed.forfeited_at === lapse && renewed.expires_at === '2031-01-10T10:00:00-06:00' && (await hero()) === 'Points5,000Member numberHH-89270818Points expireJan 10, 2031' &&
      (await page.locator('main .fine').last().textContent()).includes('Points expire after 24 months without activity.') && (await page.locator('main .fine').last().textContent()).includes('Last activity: Jan 10, 2029.'));
    await open('/'); const card = await page.locator('.cards3').textContent();
    await open('/hotels?city=Tokyo&in=2029-03-01&out=2029-03-02');
    check('Home and the search side panel show the same date', card.includes('Expire Jan 10, 2031 without new activity') && (await page.locator('.results-side').textContent()).startsWith('Your points5,000Expire Jan 10, 2031 without new activity'));
    check('No script errors and no failed requests during the whole run', errors.length === 0 && failed.length === 0);
    if (errors.length || failed.length) throw Error(JSON.stringify({errors, failed}));

    // 14. The read-only profile on a fresh run, whose hotels have blackout nights ahead.
    const roDir = fs.mkdtempSync(path.join(os.tmpdir(), 'harbor-browser-ro-'));
    readOnly = await start({app:'harbor', registry, run:'browser-test-ro', stateDir:roDir, profile:'scenario'});
    const ro = await (await browser.newContext({viewport:{width:1280, height:800}})).newPage();
    await ro.goto(readOnly.accessUrl); await ro.locator('main h1').waitFor({state:'attached'});
    const kyoto = (await readOnly.client.call('harbor.search', {city:'Kyoto', check_in:'2027-10-22', check_out:'2027-10-23'})).hotels, closed = kyoto.find(o => !o.award_available);
    await ro.goto(readOnly.url + '/hotels?city=Kyoto&in=2027-10-22&out=2027-10-23'); await ro.locator('.hotel').first().waitFor();
    const blocked = ro.locator('.hotel', {hasText:closed.name});
    check('A hotel with a blackout night shows no award price, names the night and gives the cash rate', (await blocked.locator('.hotel-price').textContent()).startsWith('No award nights on Fri, Oct 22Cash rate $'));
    await ro.getByLabel('Award nights available only').check(); await ro.waitForURL(/award=1/);
    await ro.waitForFunction(n => document.querySelectorAll('.hotel').length === n, kyoto.filter(o => o.award_available).length);
    check('Award nights available only hides it');
    await ro.goto(readOnly.url + '/hotels/' + closed.hotel_id + '?in=2027-10-22&out=2027-10-23'); await ro.getByText('Booking is not open in this view.').waitFor();
    const noBook = await ro.locator('.rate').count() >= 2 && await ro.locator('.rate .button').count() === 0;
    const upcoming = (await readOnly.client.call('harbor.reservations', {})).items.find(r => r.status === 'confirmed' && r.hotel.today < r.check_in);
    await ro.goto(readOnly.url + '/stays/' + upcoming.id); await ro.locator('.ref-bar').waitFor();
    check('The scenario profile shows no Book and no Cancel reservation', noBook && await ro.getByRole('link', {name:'Cancel reservation'}).count() === 0);
    report.passed = true;
  } catch (e) { report.error = String(e && e.stack || e); process.exitCode = 1; }
  finally {
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    await browser?.close(); await infra?.close().catch(() => {}); await host?.close(); await readOnly?.close();
    console.log(report.passed ? 'Harbor browser checks passed: ' + checks.length : 'Harbor browser checks FAILED after ' + checks.length + ' checks\n' + report.error);
  }
})();
