'use strict';
// Clicks through every page and control of Skyline Miles' web pages in a real browser, on the
// dataset account gui-demo.cjs prepares, and reads each result back through the Agent's MCP tools.
//
//   node apps/skyline/tests/browser.cjs
//
// Needs the repository's pinned Playwright (npm ci --ignore-scripts at the root).
// PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH selects an installed Chrome or Chromium.
// The report and screenshots go to .artifacts/skyline/ (or PALE_WEB_REPORT_DIR).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {prepare, plan, registry} = require('../examples/gui-demo.cjs');

(async () => {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skyline-browser-'));
  const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/skyline'));
  fs.mkdirSync(out, {recursive:true});
  const checks = [], report = {passed:false, checks};
  const check = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  let host, readOnly, infra, browser;
  try {
    await prepare({run:'browser-test', stateDir});
    // The same command on the same run again: the account is prepared afresh, with nothing left of the first start.
    const held = async () => {
      const c = new Client('skyline', 'infra', 'browser-test', stateDir, 'skyline-browser-test-restart', {registry}); await c.initialize();
      try { return JSON.stringify((await c.call('env.snapshot')).snapshot.data); } finally { await c.close(); }
    };
    const once = await held(); await prepare({run:'browser-test', stateDir});
    check('gui-demo.cjs can be started again on the same run and prepares the account afresh', once.length > 2 && once === await held());
    host = await start({app:'skyline', registry, run:'browser-test', stateDir, profile:'sandbox'});
    infra = new Client('skyline', 'infra', 'browser-test', stateDir, 'skyline-browser-test', {registry}); await infra.initialize();
    browser = await chromium.launch({headless:true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH} : {})});
    // The browser sits in another time zone than any airport on the trip: times on the page must still be the airports'.
    const context = await browser.newContext({viewport:{width:1280, height:800}, timezoneId:'Europe/Lisbon'});
    const page = await context.newPage(); page.setDefaultTimeout(10000);
    const errors = [], failed = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('requestfailed', r => { if (r.failure()?.errorText !== 'net::ERR_ABORTED') failed.push(r.url() + ' ' + (r.failure()?.errorText || '')); });
    page.on('response', r => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });
    const mcp = (name, args = {}) => host.client.call(name, args);
    const balance = async () => (await mcp('skyline.balance')).balance;
    const trips = async () => (await mcp('skyline.trips', {})).trips;
    const trip = async id => (await mcp('skyline.trips', {id})).trip;
    const search = async cabin => (await mcp('skyline.search', {origin:'HND', dest:'MSP', date:'2027-04-06', cabin, pax:2})).options;
    const title = name => page.getByRole('heading', {name, exact:true, level:1});
    const shot = name => page.screenshot({path:path.join(out, name + '.png')});
    const num = n => Number(n).toLocaleString('en-US');
    const event = async e => assert.equal((await infra.call('env.apply_event', {expected_version:(await infra.call('env.snapshot')).version, event:e})).status, 'committed');
    // The address changes at once and the page is drawn when its reads have answered; wait for the drawing of this address.
    const settled = () => page.waitForFunction(() => document.getElementById('app').dataset.drawn === location.pathname + location.search);
    const menu = label => page.getByRole('navigation', {name:'Main'}).getByRole('link', {name:label, exact:true});
    const RESULTS = '/flights?from=HND&to=MSP&date=2027-04-06&pax=2&cabin=economy';

    // 1. Home, the menu and the account summary.
    await page.goto(host.accessUrl); await title('Book a flight reward').waitFor({state:'attached'});
    check('The access token is removed from the address after sign-in', !page.url().includes('access='));
    const start0 = await balance(), all0 = await trips(), out0 = all0.find(t => t.status === 'ticketed' && t.flights[0].flight_id === 'PC2578-2027-03-26');
    check('The header shows the member number and the points balance MCP reports', (await page.locator('.member').textContent()) === 'SK-43716647' + num(start0) + ' pts' && start0 === 85650);
    check('Home counts the upcoming trip and the schedule change to review', JSON.stringify(await page.locator('.cards3 .card strong').allTextContents()) === JSON.stringify([num(start0), '1', '1']));
    check('The next trip shows the airport\'s own date and time, not the browser\'s', (await page.locator('.trip-card').first().textContent()).includes('Fri, Mar 26, 2027 · 17:20'));
    await shot('01-home');
    for (const [label, heading, route] of [['My bookings', 'My bookings', '/trips'], ['Skyline Miles', 'Skyline Miles account', '/account'], ['Messages', 'Messages', '/messages'], ['Book', 'Book a flight reward', '/']]) {
      await menu(label).click(); await title(heading).waitFor({state:'attached'}); assert.equal(new URL(page.url()).pathname, route);
    }
    await menu('Messages').click(); await title('Messages').waitFor(); await page.getByRole('link', {name:'Skyline Miles home'}).click(); await title('Book a flight reward').waitFor({state:'attached'});
    for (const [card, heading] of [['Your points', 'Skyline Miles account'], ['Upcoming trips', 'My bookings'], ['Changes to review', 'Messages']]) {
      await page.locator('.cards3 .card', {hasText:card}).click(); await title(heading).waitFor(); await page.goBack(); await title('Book a flight reward').waitFor({state:'attached'});
    }
    await page.locator('.member').click(); await title('Skyline Miles account').waitFor();
    await page.getByRole('navigation', {name:'Footer'}).getByRole('link', {name:'Book', exact:true}).click(); await title('Book a flight reward').waitFor({state:'attached'});
    check('Every menu item, home card, the logo, the member link and the footer lead to their pages');
    const loaded = sel => page.evaluate(q => { const l = [...document.querySelectorAll(q)]; return l.length && l.every(i => i.complete && i.naturalWidth > 0) ? new Set(l.map(i => i.getAttribute('src'))).size : 0; }, sel);
    await page.waitForFunction(() => [...document.images].every(i => i.complete));
    check('Home shows six destinations, each with its own photograph, over a pictured search band', JSON.stringify(await page.locator('.place strong').allTextContents()) === JSON.stringify(['Tokyo', 'London', 'Paris', 'Lisbon', 'Honolulu', 'Cancún']) && await loaded('.place-photo') === 6 && await loaded('.band-photo') === 1);
    await page.locator('.place', {hasText:'Lisbon'}).click(); await page.waitForFunction(() => new URLSearchParams(location.search).get('to') === 'LIS');
    check('A destination card fills the search form\'s destination', await page.locator('select[name=to]').inputValue() === 'LIS' && await page.locator('select[name=from]').inputValue() === '');
    await page.getByRole('navigation', {name:'Footer'}).getByRole('link', {name:'Photo credits'}).click(); await title('Photo credits').waitFor();
    const credits = JSON.parse(fs.readFileSync(path.join(__dirname, '../gui/site/img/places/credits.json'), 'utf8'));
    check('Photo credits names the photograph, its author and its licence for every picture', await page.locator('.credits tbody tr').count() === 7 && credits.length === 7 && credits.every(c => c.author && c.license && c.license_url && c.source && fs.existsSync(path.join(__dirname, '../gui/site', c.file))) &&
      (await page.locator('.credits tbody tr').first().textContent()) === 'Tokyo' + credits[0].title + credits[0].author + credits[0].license && await page.locator('.credits tbody a[target=_blank]').count() === 14);
    await menu('Book').click(); await title('Book a flight reward').waitFor({state:'attached'});

    // 2. The search form.
    const alert = text => page.getByRole('alert').filter({hasText:text}).waitFor();
    await page.getByRole('button', {name:'Search'}).click(); await alert('Choose where you are flying from and to.');
    await page.getByLabel('From').selectOption('HND'); await page.getByLabel('To', {exact:true}).selectOption('HND');
    await page.getByRole('button', {name:'Search'}).click(); await alert('Choose two different airports.');
    await page.getByLabel('To', {exact:true}).selectOption('MSP');
    await page.getByRole('button', {name:'Search'}).click(); await alert('Choose a departure date.');
    await page.getByLabel('Departure').fill('2026-12-30'); await page.getByRole('button', {name:'Search'}).click(); await alert('Choose a departure date from Mon, Jan 4, 2027 on.');
    check('The form refuses a missing airport, the same airport twice, a missing date and a date before today', new URL(page.url()).pathname === '/');
    await page.getByLabel('Departure').fill('2027-04-06'); await page.getByLabel('Passengers').selectOption('2'); await page.getByLabel('Cabin').selectOption('economy');
    await page.getByRole('button', {name:'Search'}).click(); await title('Departing flight: Tokyo to Minneapolis').waitFor();
    check('Search opens the results at an address that holds the whole search', page.url().endsWith(RESULTS));

    // 3. Results: both cabins, the date ribbon, sorting and the non-stop filter.
    const eco = await search('economy'), biz = await search('business');
    const fares = await page.locator('.result a.fare').allTextContents();
    check('Each flight shows the points, fees and seats left that skyline.search returns for both cabins', await page.locator('.result').count() === 2 && fares.length === 4 &&
      eco.every(o => fares.includes(num(o.per_passenger.points) + ' pts+ $' + ((o.per_passenger.partner_fee_cents + o.per_passenger.taxes_cents) / 100).toFixed(2) + o.seats_left + ' seats left')) &&
      biz.every(o => fares.some(f => f.startsWith(num(o.per_passenger.points) + ' pts'))));
    check('Times are the airports\' own: Tokyo 10:35 to Minneapolis 12:20', (await page.locator('.result-times').first().textContent()).replace(/\s+/g, '') === '10:3515h45m12:20');
    check('The date ribbon marks the searched day with its lowest price and says where there are no flights',
      (await page.locator('.ribbon .day.on').textContent()) === 'Tue, Apr 635,000 pts' && await page.locator('.ribbon .day').count() === 7 && await page.locator('.ribbon .day', {hasText:'No flights'}).count() === 6);
    await shot('02-results');
    await page.locator('.result').first().locator('summary').click(); await page.locator('.result').first().locator('.layover').waitFor();
    check('Details opens the segments with the connection time', (await page.locator('.result').first().locator('.layover').textContent()) === '1h 25m connection in Denver');
    await page.getByLabel('Sort by').selectOption('duration'); await page.waitForURL(/sort=duration/); await settled();
    check('Sorting by duration puts the shorter trip first and is kept in the address', (await page.locator('.result-times').first().textContent()).includes('10:35'));
    await page.getByLabel('Sort by').selectOption('points'); await page.waitForURL(/sort=points/); await settled();
    await page.getByLabel('Sort by').selectOption('departure'); await page.waitForURL(u => !u.search.includes('sort=')); await settled();
    await page.getByLabel('Non-stop only').check(); await page.getByText('No non-stop flights on this date.').waitFor();
    check('Non-stop only hides the connecting flights and says none are left', page.url().includes('stops=0') && await page.locator('.result').count() === 0);
    await page.getByRole('link', {name:'Show all flights'}).click(); await page.locator('.result').first().waitFor();
    await page.locator('.ribbon .day', {hasText:'Wed, Apr 7'}).click(); await page.getByText('There are no flight rewards from Tokyo to Minneapolis on Wed, Apr 7, 2027 for 2 passengers.').waitFor();
    check('Another day in the ribbon searches that day', page.url().includes('date=2027-04-07'));
    await page.goBack(); await page.locator('.result').first().waitFor();
    await page.getByRole('link', {name:'Modify search'}).click(); await title('Book a flight reward').waitFor({state:'attached'});
    check('Modify search returns to the form with the search filled in', await page.getByLabel('From').inputValue() === 'HND' && await page.getByLabel('Departure').inputValue() === '2027-04-06' && await page.getByLabel('Passengers').inputValue() === '2');
    await page.goBack(); await page.locator('.result').first().waitFor();

    // 4. Seats sold to other customers appear without a reload.
    await event({event_id:'browser-sold-1', at:plan.now, operation:'skyline.inventory.sold', payload:{flight_id:'PC1980-2027-04-06', cabin:'economy', seats:1}});
    const ecoAfter = (await search('economy')).find(o => o.segments[0].flight_id === 'PC1980-2027-04-06');
    await page.locator('.result').first().locator('a.fare', {hasText:ecoAfter.seats_left + ' seats left'}).waitFor({timeout:15000});
    check('Seats sold to someone else show on the open results page without a reload', ecoAfter.seats_left === eco.find(o => o.segments[0].flight_id === 'PC1980-2027-04-06').seats_left - 1);

    // 5. Review: passengers, seats, payment.
    await page.locator('.result').nth(1).locator('a.fare').first().click(); await title('Review your trip').waitFor();
    const opt = (await search('economy')).find(o => o.segments[0].flight_id === 'PC2453-2027-04-06'), [f1, f2] = opt.segments;
    check('The trip total is the option\'s points and fees, and the balance after it', (await page.locator('.total dl').textContent()).includes(num(opt.total.points) + ' pts + $' + ((opt.total.partner_fee_cents + opt.total.taxes_cents) / 100).toFixed(2)) &&
      (await page.locator('.total dl').textContent()).includes('After this booking' + num(start0 - opt.total.points)));
    await page.getByLabel('Owen Lindqvist').uncheck(); await page.getByText('These flights were priced for 2 passengers; 1 selected.').waitFor();
    check('With one traveller unchecked the booking cannot be sent', await page.getByRole('button', {name:'Redeem points and book'}).isDisabled());
    await page.getByLabel('Owen Lindqvist').check(); await page.waitForFunction(() => !document.querySelector('.notice.warn'));
    const seatLegs = page.locator('.seat-leg'), pair1 = f1.adjacent_pairs[0], pair2 = f2.adjacent_pairs[0];
    // A seat is picked once the page has drawn it as chosen; the next pick starts from that address.
    const pick = async (leg, seat) => { await seatLegs.nth(leg).getByRole('link', {name:'Seat ' + seat + ', free'}).click(); await seatLegs.nth(leg).locator('a.seat.mine[aria-label^="Seat ' + seat + ',"]').waitFor(); };
    await pick(0, pair1[0]); await pick(0, pair1[1]);
    await pick(1, pair2[0]); await pick(1, pair2[1]);
    check('Chosen seats are listed per traveller and no further seat can be picked on a full flight',
      (await seatLegs.nth(0).locator('.seat-pax').textContent()) === 'Grace Lindqvist' + pair1[0] + 'Owen Lindqvist' + pair1[1] && await seatLegs.nth(0).locator('a.seat.free').count() === 0);
    await seatLegs.nth(0).getByRole('link', {name:'Seat ' + pair1[1] + ', Owen Lindqvist, remove'}).click(); await seatLegs.nth(0).getByText('Choose a seat').waitFor();
    await pick(0, pair1[1]);
    await page.getByLabel(/^Pay /).selectOption('card-everyday'); await page.waitForURL(/pay=card-everyday/); await settled();
    await page.reload(); await title('Review your trip').waitFor();
    check('A reload keeps the travellers, the seats and the card', await page.getByLabel(/^Pay /).inputValue() === 'card-everyday' && (await seatLegs.nth(1).locator('.seat-pax').textContent()) === 'Grace Lindqvist' + pair2[0] + 'Owen Lindqvist' + pair2[1]);
    await page.getByRole('link', {name:'Clear all seats'}).click(); await page.waitForURL(u => !u.search.includes('seats=')); await settled();
    check('Clear all seats removes every choice', await page.locator('a.seat.mine').count() === 0);
    for (const [leg, pair] of [[0, pair1], [1, pair2]]) for (const s of pair) await pick(leg, s);
    await shot('03-review-seats');

    // 6. Someone else buys seats between choosing and booking; then the booking goes through.
    await event({event_id:'browser-sold-2', at:plan.now, operation:'skyline.inventory.sold', payload:{flight_id:'PC2453-2027-04-06', cabin:'economy', seats:1}});
    await page.getByRole('button', {name:'Redeem points and book'}).click();
    await page.locator('.toast.bad', {hasText:'Seats on these flights changed while you were choosing.'}).waitFor();
    check('A booking sent after the seats changed is refused and nothing is booked', (await trips()).length === all0.length && await balance() === start0);
    await page.getByRole('button', {name:'Redeem points and book'}).click(); await page.locator('.toast.good', {hasText:'Your flight reward is booked.'}).waitFor();
    const back = (await trips()).find(t => t.flights[0].flight_id === 'PC2453-2027-04-06' && t.status === 'ticketed');
    check('Booking again tickets the flights with the chosen seats and card, as MCP reads back', !!back && back.payment_label === 'card-everyday' &&
      JSON.stringify(back.seats.map(s => s.seat)) === JSON.stringify([...pair1, ...pair2]) && await balance() === start0 - opt.total.points);
    check('The page moves to the new booking and the header shows the new balance', new URL(page.url()).pathname === '/trips/' + back.id && (await page.locator('.member strong').textContent()) === num(start0 - opt.total.points) + ' pts' &&
      (await page.locator('.toast').textContent()).includes(back.locator));
    await shot('04-booked');

    // 7. My bookings: tabs and pages.
    await menu('My bookings').click(); await title('My bookings').waitFor();
    const now = Date.parse(plan.now), all1 = await trips();
    const upcoming = all1.filter(t => t.status === 'ticketed' && Date.parse(t.flights.at(-1).arrives_at) > now), past = all1.filter(t => t.status === 'ticketed' && Date.parse(t.flights.at(-1).arrives_at) <= now), cancelled = all1.filter(t => t.status === 'cancelled');
    check('The tabs count upcoming, past and cancelled bookings as MCP lists them', JSON.stringify(await page.locator('.tabs a').allTextContents()) === JSON.stringify(['Upcoming (' + upcoming.length + ')', 'Past (' + past.length + ')', 'Cancelled (' + cancelled.length + ')']) && upcoming.length === 2);
    await shot('05-bookings');
    await page.locator('.tabs').getByRole('link', {name:/^Past/}).click(); await page.waitForURL(/show=past/); await settled();
    check('Past bookings are paged six at a time, newest first', await page.locator('.trip-card').count() === 6 && (await page.locator('.pager').textContent()).includes('Page 1 of 2'));
    await page.getByRole('link', {name:'Next ›'}).click(); await page.waitForURL(/page=2/); await settled();
    check('Next shows the rest', await page.locator('.trip-card').count() === past.length - 6);
    await page.getByRole('link', {name:'‹ Previous'}).click(); await page.waitForURL(u => !u.search.includes('page=')); await settled();
    await page.locator('.trip-card').first().click(); await page.locator('.ref-bar').waitFor();
    check('A flown trip offers no seat change and no cancellation', await page.getByRole('link', {name:'Change seats'}).count() === 0 && await page.getByRole('link', {name:'Cancel booking'}).count() === 0 && (await page.locator('.ref-bar').textContent()).includes('Flown'));
    await page.getByRole('link', {name:'Book another trip'}).click(); await title('Book a flight reward').waitFor({state:'attached'});
    await page.goBack(); await page.getByRole('link', {name:'‹ My bookings'}).click(); await page.waitForURL(/show=past/); await settled();
    await page.locator('.tabs').getByRole('link', {name:/^Cancelled/}).click(); await page.waitForURL(/show=cancelled/); await settled();
    check('Cancelled bookings are listed', await page.locator('.trip-card').count() === cancelled.length);

    // 8. The booking with a schedule change: seats first, then the free alternative.
    await page.goto(host.url + '/trips/' + out0.id); await title('Minneapolis to Tokyo').waitFor();
    check('The schedule change shows both free options with their flights and the deadline in its own time zone', await page.locator('.alts .alt').count() === 2 &&
      (await page.locator('.panel.alert').textContent()).includes('Jan 18, 2027, 23:59 (UTC−6)') && (await page.locator('.alt').nth(1).textContent()).includes('20:30') && (await page.locator('.layover.broken').count()) === 1);
    await shot('06-schedule-change');
    await page.getByRole('link', {name:'Change seats'}).click(); await title('Change seats').waitFor();
    const before = (await trip(out0.id)).seats, leg2 = (await trip(out0.id)).flights[1];
    check('The seat page starts from the seats on the booking and has nothing to save yet', await page.getByRole('button', {name:'Save seats'}).isDisabled() &&
      (await seatLegs.nth(0).locator('.seat-pax').textContent()) === 'Grace Lindqvist' + before[0].seat + 'Owen Lindqvist' + before[1].seat);
    const owenOld = before.find(s => s.flight_id === leg2.flight_id && s.passenger_id === 'pax-owen').seat, graceOld = before.find(s => s.flight_id === leg2.flight_id && s.passenger_id === 'pax-grace').seat;
    const target = leg2.free_seats.find(s => s !== owenOld);
    await seatLegs.nth(1).getByRole('link', {name:'Seat ' + owenOld + ', Owen Lindqvist, remove'}).click();
    check('With a seat removed the change is incomplete and cannot be saved', await page.getByRole('button', {name:'Save seats'}).isDisabled() && await page.getByText('Every traveller needs a seat on each flight.').count() === 1);
    await page.getByRole('link', {name:'Start again'}).click(); await page.waitForURL(u => !u.search.includes('seats=')); await settled();
    await seatLegs.nth(1).getByRole('link', {name:'Seat ' + owenOld + ', Owen Lindqvist, remove'}).click();
    await pick(1, target);
    await shot('07-change-seats');
    await page.getByRole('button', {name:'Save seats'}).click(); await page.locator('.toast.good', {hasText:'Your seats are saved.'}).waitFor();
    const moved = (await trip(out0.id)).seats;
    check('Save seats moves only the changed traveller, as MCP reads back', moved.find(s => s.flight_id === leg2.flight_id && s.passenger_id === 'pax-owen').seat === target && moved.find(s => s.flight_id === leg2.flight_id && s.passenger_id === 'pax-grace').seat === graceOld);
    await page.getByRole('link', {name:'Change seats'}).click(); await title('Change seats').waitFor();
    await page.getByRole('link', {name:'Keep current seats'}).click(); await title('Minneapolis to Tokyo').waitFor();
    await page.locator('.alt').nth(1).click(); await page.waitForURL(/option=alt-evening/); await settled();
    await page.reload(); await title('Minneapolis to Tokyo').waitFor();
    check('The chosen option is kept in the address', await page.getByRole('button', {name:'Accept option 2'}).count() === 1);
    await page.getByRole('button', {name:'Accept option 2'}).click(); await page.locator('.toast.good', {hasText:'Your new flights are confirmed.'}).waitFor();
    const accepted = await trip(out0.id);
    check('Accepting the option replaces the flights at no cost, as MCP reads back', accepted.change.status === 'accepted' && JSON.stringify(accepted.segments) === JSON.stringify(['PC2293-2027-03-26', 'PC2610-2027-03-26']) && await balance() === start0 - opt.total.points);
    const tableText = await page.locator('.table').textContent();
    check('The booking page shows the new flights, the seats on them and the history', (await page.locator('.main-col .itin').first().textContent()).includes('20:30') && await page.locator('.panel.alert').count() === 0 &&
      (await page.locator('.timeline').textContent()).includes('New flights accepted') && accepted.seats.every(s => tableText.includes(s.seat)));
    await shot('08-alternative-accepted');

    // 9. Cancel the return booking.
    await page.goto(host.url + '/trips/' + back.id); await title('Tokyo to Minneapolis').waitFor();
    await page.getByRole('link', {name:'Cancel booking'}).click(); await title('Cancel booking').waitFor();
    check('The cancellation page says what comes back and that the partner fee is kept', (await page.locator('.refund').textContent()).includes(num(back.points) + ' pts') && (await page.locator('.refund').textContent()).includes('$' + (back.partner_fee_cents / 100).toFixed(2) + ' kept'));
    await shot('09-cancel');
    await page.getByRole('link', {name:'Keep this booking'}).click(); await title('Tokyo to Minneapolis').waitFor();
    check('Keep this booking changes nothing', (await trip(back.id)).status === 'ticketed');
    await page.getByRole('link', {name:'Cancel booking'}).click(); await page.getByRole('button', {name:'Cancel this booking'}).click();
    await page.locator('.toast.good', {hasText:'is cancelled'}).waitFor();
    check('Cancelling returns the points, as MCP reads back', (await trip(back.id)).status === 'cancelled' && await balance() === start0);
    check('The cancelled booking offers no changes and links to a new search of the same dates', await page.getByRole('link', {name:'Change seats'}).count() === 0 && await page.getByRole('link', {name:'Cancel booking'}).count() === 0);
    await page.getByRole('link', {name:'Search these dates again'}).click(); await title('Departing flight: Tokyo to Minneapolis').waitFor();
    await page.goto(host.url + '/trips/' + back.id + '/cancel'); await page.getByText('This booking is already cancelled.').waitFor();
    await page.goto(host.url + '/trips/' + back.id + '/seats'); await page.getByText('Seats on this booking can no longer be changed.').waitFor();
    check('The cancel and seat addresses of a cancelled booking say so instead of offering the change');

    // 10. The account: activity, charges, travellers.
    await menu('Skyline Miles').click(); await title('Skyline Miles account').waitFor();
    const me = await mcp('skyline.balance');
    check('The account shows the balance and every ledger entry, ten to a page', (await page.locator('.hero').textContent()).includes(num(me.balance)) && (await page.locator('.tools .count').textContent()) === me.ledger.length + ' entries' && await page.locator('.table tbody tr').count() === 10);
    check('The newest entry is the points returned for the cancelled booking', (await page.locator('.table tbody tr').first().textContent()) === 'Jan 4, 2027Points returned' + back.locator + '+' + num(back.points) + num(me.balance));
    await shot('10-account');
    await page.getByLabel('Show').selectOption('redeem'); await page.waitForURL(/type=redeem/); await settled();
    check('The activity filter lists only flight rewards', (await page.locator('.tools .count').textContent()) === me.ledger.filter(x => x.kind === 'redeem').length + ' entries');
    const spent = me.ledger.filter(x => x.kind === 'redeem').sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
    check('A flight reward shows the points it took with a minus sign, as the ledger has them', spent.points < 0 && (await page.locator('.table tbody tr').first().locator('td[data-label=Points]').textContent()) === '−' + num(-spent.points) &&
      await page.locator('.table tbody td[data-label=Points].minus').count() === await page.locator('.table tbody tr').count() && await page.locator('.table tbody td[data-label=Points].plus').count() === 0);
    await page.getByLabel('Year').selectOption('2025'); await page.waitForURL(/year=2025/); await settled();
    check('The year filter narrows it further', (await page.locator('.tools .count').textContent()) === me.ledger.filter(x => x.kind === 'redeem' && x.at.startsWith('2025')).length + ' entries');
    await page.getByLabel('Show').selectOption('refund'); await page.getByText('Nothing matches these filters.').waitFor();
    await page.getByRole('link', {name:'Show everything'}).click(); await page.waitForURL(u => u.search === ''); await settled();
    await page.getByRole('link', {name:'Next ›'}).click(); await page.waitForURL(/page=2/); await settled();
    await page.locator('.table tbody a').first().click(); await page.locator('.ref-bar').waitFor(); await page.goBack(); await page.waitForURL(/page=2/); await settled();
    check('Pages of activity turn and a booking reference opens its booking');
    await page.locator('.tabs').getByRole('link', {name:'Taxes and fees'}).click(); await page.waitForURL(/\/account\/charges$/); await settled();
    check('Taxes and fees lists every charge and refund to the cards', (await page.locator('.tools .count').textContent()) === me.charges.length + ' entries');
    await page.getByLabel('Show').selectOption('refund'); await page.waitForURL(/type=refund/); await settled();
    check('The refund filter lists only refunds', (await page.locator('.tools .count').textContent()) === me.charges.filter(c => c.amount_cents < 0).length + ' entries');
    await page.locator('.tabs').getByRole('link', {name:'Travellers'}).click(); await page.waitForURL(/\/account\/travellers$/); await settled();
    check('Travellers lists the passengers on the account', JSON.stringify(await page.locator('.people strong').allTextContents()) === JSON.stringify(me.passengers.map(p => p.name)));
    await page.locator('.tabs').getByRole('link', {name:'Points activity'}).click(); await page.waitForURL(/\/account$/); await settled();

    // 11. Messages.
    await menu('Messages').click(); await title('Messages').waitFor();
    const notices = (await mcp('skyline.notices.list')).notices;
    check('Messages lists every notice, newest first', await page.locator('.messages li').count() === notices.length && (await page.locator('.messages li').first().textContent()).includes('Award ticketed: Tokyo to Minneapolis'));
    await shot('11-messages');
    await page.locator('.messages a', {hasText:'Schedule change for booking ' + out0.locator}).click(); await page.locator('.message').waitFor();
    const mail = await page.locator('.message').textContent();
    check('The message gives airports, dates and the deadline as the pages do, with no raw timestamp or internal ID', /now leaves [A-Z][a-z]+.* \([A-Z]{3}\) on \w{3}, \w{3} \d{1,2}, 20\d\d at \d\d:\d\d/.test(mail) && /Option 1: /.test(mail) && /before \w{3} \d{1,2}, 20\d\d, \d\d:\d\d \(UTC/.test(mail) && !/\d{4}-\d\d-\d\d|card-|alt-/.test(mail));
    await page.getByRole('link', {name:'View booking ' + out0.locator}).click(); await title('Minneapolis to Tokyo').waitFor();
    await page.goBack(); await page.getByRole('link', {name:'‹ Messages'}).click(); await title('Messages').waitFor();
    check('A message opens with its text and leads to its booking and back');

    // 12. Direct addresses, an unknown address, Back and Forward, phone width.
    for (const [route, text] of [['/', 'Book a flight reward'], [RESULTS, 'Departing flight: Tokyo to Minneapolis'], ['/trips', 'My bookings'], ['/trips?show=cancelled', 'My bookings'], ['/trips/' + out0.id, 'Minneapolis to Tokyo'],
      ['/trips/' + out0.id + '/seats', 'Change seats'], ['/trips/' + out0.id + '/cancel', 'Cancel booking'], ['/account', 'Skyline Miles account'], ['/account/charges', 'Skyline Miles account'], ['/account/travellers', 'Skyline Miles account'],
      ['/messages', 'Messages'], ['/credits', 'Photo credits'], ['/nowhere', 'Page not found'], ['/trips/booking-999', 'Booking not found'], ['/flights?from=HND', 'Flight results'], ['/book?from=HND&to=MSP&date=2027-04-06&pax=2&cabin=economy&flights=PC1-2027-04-06', 'Review your trip']]) {
      await page.goto(host.url + route); await title(text).waitFor({state:'attached'});
    }
    check('Every route opens from its own address, and an unknown or incomplete address says so');
    await page.goto(host.url + '/trips'); await page.goto(host.url + '/account'); await page.goBack(); await title('My bookings').waitFor(); await page.goForward(); await title('Skyline Miles account').waitFor();
    check('Back and Forward return the same pages');
    await page.setViewportSize({width:375, height:812});
    for (const route of ['/', RESULTS, '/book?from=HND&to=MSP&date=2027-04-06&pax=2&cabin=economy&flights=PC2453-2027-04-06%2BPC1232-2027-04-06', '/trips', '/trips/' + out0.id, '/trips/' + out0.id + '/seats', '/account', '/messages', '/credits']) {
      await page.goto(host.url + route); await page.locator('main h1').waitFor({state:'attached'}); await page.waitForTimeout(300);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'sideways scroll at ' + route);
    }
    check('At phone width no page scrolls sideways'); await page.goto(host.url + RESULTS); await page.locator('.result').first().waitFor(); await shot('12-phone-results');
    // 12b. A booking whose answer is lost on the way back is finished with the same request before any other booking is offered.
    await page.setViewportSize({width:1280, height:800});
    const REVIEW = f => host.url + '/book?from=HND&to=MSP&date=2027-04-06&pax=1&cabin=economy&flights=' + encodeURIComponent(f), ONE = 'PC1980-2027-04-06+PC915-2027-04-06', TWO = 'PC2453-2027-04-06+PC1232-2027-04-06';
    const redeem = page.getByRole('button', {name:'Redeem points and book'}), finish = page.getByRole('button', {name:'Finish this booking'});
    const tripsNow = async () => (await host.client.call('skyline.trips', {})).trips, pointsNow = async () => (await host.client.call('skyline.balance')).balance;
    const added = async list => (await tripsNow()).filter(t => !list.some(b => b.id === t.id)), noise = errors.length;
    const quiet = () => errors.splice(noise, errors.length, ...errors.slice(noise).filter(m => !m.includes('net::ERR_ABORTED'))); // the browser's own lines for the dropped answers
    const before12 = await tripsNow(), held12 = await pointsNow();
    assert.ok(held12 >= 70000, 'points for two bookings, so a second one would go through: ' + held12);
    let asked = 0;
    await page.goto(REVIEW(ONE)); await redeem.waitFor();
    await page.route('**/api/call', async route => {
      if (route.request().postDataJSON().name !== 'skyline.book' || asked++) return route.continue();
      await route.fetch(); await route.abort('aborted'); // Core booked the flights; the page never hears of it
    });
    await redeem.click(); await page.locator('.toast.bad, .notice.bad:not([hidden])').first().waitFor();
    const made = await added(before12);
    check('A booking whose answer is lost was made once, and the page says it got no answer and offers to finish it', made.length === 1 && (await pointsNow()) === held12 - made[0].points &&
      (await page.locator('.toast.bad').count()) === 1 && (await page.locator('.toast.bad').textContent()).includes('did not answer') && await finish.count() === 1 && await redeem.count() === 0);
    await page.goto(REVIEW(TWO)); await finish.waitFor();
    await shot('13-unanswered');
    check('Until it is finished no other booking can be sent, also after a reload', await redeem.count() === 0 && (await page.locator('main').textContent()).includes('Tokyo to Minneapolis'));
    await finish.click(); await page.locator('.toast.good', {hasText:'Booking reference ' + made[0].locator}).waitFor();
    await page.unroute('**/api/call'); quiet();
    check('Finishing it returns that same booking, charged once, as MCP reads back', asked === 2 && (await added(before12)).length === 1 && (await pointsNow()) === held12 - made[0].points && new URL(page.url()).pathname === '/trips/' + made[0].id);

    // 12c. A request that never arrived, on an account that changed since: nothing is booked and the flights can be reviewed again.
    const before12c = await tripsNow();
    await page.goto(REVIEW(TWO)); await redeem.waitFor();
    await page.route('**/api/call', route => route.request().postDataJSON().name === 'skyline.book' ? route.abort('aborted') : route.continue());
    await redeem.click(); await finish.waitFor(); await page.unroute('**/api/call'); quiet();
    await event({event_id:'browser-sold-late', at:(await host.client.call('skyline.trips', {})).as_of, operation:'skyline.inventory.sold', payload:{flight_id:'PC2453-2027-04-06', cabin:'economy', seats:1}});
    await finish.click(); await redeem.waitFor();
    check('A request that never arrived is not sent on a changed account: the page says nothing was booked and shows the review again', (await added(before12c)).length === 0 &&
      (await page.locator('.toast.bad').textContent()).includes('Nothing was booked') && new URL(page.url()).searchParams.get('flights') === TWO);

    await page.route('**/api/call', route => route.request().postDataJSON().name === 'skyline.book' ? route.abort('aborted') : route.continue());
    await redeem.click(); await finish.waitFor(); await page.unroute('**/api/call'); quiet();
    await page.getByRole('button', {name:'Check without booking'}).click(); await page.locator('.toast.good', {hasText:'Nothing was booked.'}).waitFor();
    await page.goto(REVIEW(TWO)); await redeem.waitFor();
    check('A member who no longer wants it can check without booking and then book as usual', (await added(before12c)).length === 0 && await finish.count() === 0);

    // 12d. The booking goes through and the reads after it fail: it stays booked and is not offered again.
    let lost = false;
    await page.route('**/api/call', async route => {
      if (lost) return route.abort('aborted'); // every read after the write fails until the route is lifted
      const name = route.request().postDataJSON().name, response = await route.fetch();
      if (name === 'skyline.book') lost = true;
      await route.fulfill({response});
    });
    await redeem.click(); await page.locator('.toast.good, .notice.bad:not([hidden])').first().waitFor();
    check('A booking that went through is reported as booked although the account could not be read again', await page.locator('.toast.good', {hasText:'Your flight reward is booked.'}).count() === 1 &&
      new URL(page.url()).pathname === '/trips' && await redeem.count() === 0);
    await page.unroute('**/api/call'); quiet();
    const made12d = await added(before12c); await page.locator('a[href="/trips/' + made12d[0].id + '"]').first().waitFor({timeout:15000});
    check('It was booked once and the page lists it when reads work again', made12d.length === 1);
    check('No script errors and no failed requests during the whole run', errors.length === 0 && failed.length === 0);
    if (errors.length || failed.length) throw Error(JSON.stringify({errors, failed}));

    // 13. The read-only profile on a fresh run: the same pages without the controls that change anything.
    const roDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skyline-browser-ro-'));
    readOnly = await start({app:'skyline', registry, run:'browser-test-ro', stateDir:roDir, profile:'scenario'});
    const ro = await (await browser.newContext({viewport:{width:1280, height:800}})).newPage();
    await ro.goto(readOnly.accessUrl); await ro.locator('main h1').waitFor({state:'attached'});
    const booking = (await readOnly.client.call('skyline.trips', {})).trips.find(t => t.status === 'ticketed');
    await ro.goto(readOnly.url + '/trips/' + booking.id); await ro.locator('.ref-bar').waitFor();
    const noActions = await ro.getByRole('link', {name:'Change seats'}).count() === 0 && await ro.getByRole('link', {name:'Cancel booking'}).count() === 0;
    const f = booking.flights[0];
    await ro.goto(readOnly.url + '/flights?from=' + f.origin + '&to=' + f.dest + '&date=' + f.departs_at.slice(0, 10) + '&pax=1&cabin=economy'); await ro.locator('a.fare').first().click();
    await ro.getByText('Booking is not open in this view.').waitFor();
    check('The scenario profile shows no Book, Change seats or Cancel', noActions && await ro.getByRole('button', {name:'Redeem points and book'}).count() === 0);
    report.passed = true;
  } catch (e) { report.error = String(e && e.stack || e); process.exitCode = 1; }
  finally {
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    await browser?.close(); await infra?.close().catch(() => {}); await host?.close(); await readOnly?.close();
    console.log(report.passed ? 'Skyline browser checks passed: ' + checks.length : 'Skyline browser checks FAILED after ' + checks.length + ' checks\n' + report.error);
  }
})();
