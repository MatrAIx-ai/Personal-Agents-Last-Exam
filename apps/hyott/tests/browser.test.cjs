'use strict';
// Browser acceptance for the Hyott pages on the shared Web Host. From the repository root:
//   node apps/hyott/tests/browser.test.cjs
// Needs the full checkout and Playwright. Uses Playwright's Chromium, or a local Chrome when that is missing
// (PALE_CHROME overrides the path). Real clicks and form entry; every write is checked in App state through a
// separate Infra MCP connection. Screenshots and a JSON report go to .artifacts/web/hyott/ (PALE_WEB_REPORT_DIR
// overrides).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }
let chromium;
try { ({ chromium } = require(require.resolve('playwright', { paths: [root] }))); } catch { console.log('SKIP: run `npm ci` first (Playwright)'); process.exit(0); }
const { start } = require(path.join(root, 'runtime/web/server.cjs')), { Client } = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web/hyott'));
const USUAL = 'hyott-house-chicago-schaumburg';
const day2 = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

async function launch() {
  try { return await chromium.launch({ headless: true }); }
  catch (e) {
    const exe = process.env.PALE_CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => fs.existsSync(f));
    if (!exe) { if (/Executable doesn't exist/.test(e.message)) { console.log('SKIP: run `npx playwright install chromium` first'); process.exit(0); } throw e; }
    return chromium.launch({ headless: true, executablePath: exe });
  }
}

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hyott-browser-')), checks = [], sequences = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); console.log('ok - ' + name); };
  const browser = await launch();
  let host, infra, other, reader, step = 0;
  try {
    host = await start({ app: 'hyott', registry: path.join(pkg, 'registry.json'), stateDir, run: 'browser-hyott' });
    infra = new Client('hyott', 'infra', host.run, stateDir, 'hyott-web-inspector', { registry: host.registry }); await infra.initialize();
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const ev = async event => infra.call('env.apply_event', { expected_version: (await infra.call('env.snapshot')).version, event });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [], requests = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', r => requests.push(r.url()));
    const settle = async () => { await page.waitForTimeout(150); await page.locator('#app[aria-busy=false]').waitFor(); };
    const shot = name => page.screenshot({ path: path.join(out, `${String(++step).padStart(2, '0')}-${name}.png`), fullPage: false });
    const status = () => page.locator('#status').textContent();
    const seq = (workflow, startState, action, result) => sequences.push({ workflow, start: startState, action, result });
    const go = async hash => { await page.goto(host.url + '/' + hash); await settle(); };

    // Home and search.
    await page.goto(host.accessUrl); await settle();
    const photosJson = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/src/photos/photos.json'), 'utf8'));
    const locations = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/src/maps/locations.json'), 'utf8')).hotels;
    reader = new Client('hyott', 'agent', host.run, stateDir, 'hyott-reader', { registry: host.registry }); await reader.initialize();
    const search = async args => (await reader.call('hyott.hotels.search', { limit: 100, ...args })).results.map(r => r.property_id);
    // Every <img> on screen has loaded (lazy ones are scrolled to first).
    const imagesLoaded = async scope => page.evaluate(async sel => {
      const imgs = [...document.querySelectorAll(sel + ' img')];
      for (const i of imgs) { i.loading = 'eager'; if (!i.complete) await new Promise(r => { i.onload = i.onerror = r; }); }
      return imgs.every(i => i.naturalWidth > 0);
    }, scope);
    const photoCount = Object.keys(photosJson.photos).length, coverCount = Object.keys(photosJson.covers).length;
    const cardSrcs = await page.locator('.dest-grid li img').evaluateAll(n => n.map(i => i.getAttribute('src')));
    record(`Home shows the search panel and 80 destination cards, each with its own picture (${coverCount} photos, the rest the city's map)`, (await page.locator('.dest-grid li').count()) === 80
      && cardSrcs.length === 80 && new Set(cardSrcs).size === 80 && (await page.locator('.dest-grid img[data-card="photo"]').count()) === coverCount && await imagesLoaded('.dest-grid'));
    record('Signed-in member line shows the generated account', (await page.locator('.member-line').innerText()).includes('Marcus Bell'));
    await shot('home');
    await page.getByLabel('Destination city').selectOption('chicago');
    await page.getByLabel('Check-in date').fill('2027-01-13');
    await page.getByRole('button', { name: 'Search' }).click(); await settle();
    record('Search opens Chicago results for Jan 13, 2027', page.url().includes('#/results?city=chicago&check_in=2027-01-13') && (await page.locator('.result').count()) === 9);
    const usualRow = page.locator(`.result[data-property-id="${USUAL}"]`);
    record('The usual hotel shows its recorded rate and points', (await usualRow.innerText()).includes('$113') && (await usualRow.innerText()).includes('4,500 pts'));
    const srcs = await page.locator('.result .photo img').evaluateAll(n => n.map(i => i.getAttribute('src')));
    const cityViews = await page.locator('.result [data-photo="city"]').count(), cityTags = await page.locator('.result [data-photo="city"] .photo-tag').allInnerTexts();
    const rowIds = await page.locator('.result').evaluateAll(n => n.map(x => x.dataset.propertyId));
    const withPhoto = rowIds.filter(id => photosJson.photos[id]);
    record('Each result shows its own bundled photo or says "No photo"; photos of the city say "City view"', srcs.length === withPhoto.length && new Set(srcs).size === srcs.length && await imagesLoaded('.results')
      && (await page.locator('.result .photo.none').count()) === rowIds.length - withPhoto.length
      && cityTags.length === cityViews && cityTags.every(t => t === 'City view') && cityViews === withPhoto.filter(id => photosJson.photos[id].kind === 'city').length);
    record(`Bundled photos: ${photoCount} of 790 hotels, all different files with author, licence and source`, new Set(Object.values(photosJson.photos).map(p => p.source)).size === photoCount
      && Object.values(photosJson.photos).every(p => p.author && p.licence && p.licence_url && p.source && fs.existsSync(path.join(pkg, 'gui/src', p.file))));
    seq('search', 'Home', 'Destination Chicago, check-in Jan 13, 2027, Search', `${await page.locator('.result').count()} results`);
    await shot('results-chicago');

    // Filters: brand, award category and availability (the fields the data has), each the same as the MCP search.
    await go('#/results?city=new-york-city&check_in=2027-02-10');
    const nyAll = await search({ city: 'new-york-city', check_in: '2027-02-10' });
    const brand = (await page.getByLabel('Brand').locator('option').allInnerTexts()).find(t => /^Hyott Place /.test(t));
    await page.getByLabel('Brand').selectOption({ label: brand }); await settle();
    const brandIds = await page.locator('.result').evaluateAll(n => n.map(x => x.dataset.propertyId));
    record('The brand filter lists the same hotels as the MCP search for that brand', brandIds.length > 0 && brandIds.length < nyAll.length && JSON.stringify(brandIds) === JSON.stringify(await search({ city: 'new-york-city', check_in: '2027-02-10', tier: 'Hyott Place' })) && brand.includes(`(${brandIds.length})`));
    await page.getByLabel('Brand').selectOption(''); await settle();
    await page.getByLabel('Award category').selectOption('4'); await settle();
    const catIds = await page.locator('.result').evaluateAll(n => n.map(x => x.dataset.propertyId));
    record('The award category filter lists the same hotels as the MCP search', catIds.length > 0 && JSON.stringify(catIds) === JSON.stringify(await search({ city: 'new-york-city', check_in: '2027-02-10', category: 4 })));
    await page.getByLabel('Available only').check(); await settle();
    const availIds = await page.locator('.result').evaluateAll(n => n.map(x => x.dataset.propertyId));
    record('Available only combines with the category filter', JSON.stringify(availIds) === JSON.stringify(await search({ city: 'new-york-city', check_in: '2027-02-10', category: 4, available_only: true })) && page.url().includes('category=4') && page.url().includes('available=1'));
    seq('filters', 'Results, New York City, Feb 10, 2027', `Brand ${brand}, then Award category 4 and Available only`, `${brandIds.length}, then ${catIds.length}, then ${availIds.length} hotels, each list equal to the MCP search`);
    await shot('results-filters');
    await page.getByRole('button', { name: 'Clear filters' }).first().click(); await settle();
    record('Clear filters shows every hotel again', (await page.locator('.result').count()) === nyAll.length);

    // Map view: the USGS basemap of the city with a numbered marker per hotel with a recorded location.
    await page.locator('[data-view="map"]').click(); await settle();
    const mapOk = await page.locator('.map img').evaluate(i => i.complete && i.naturalWidth === 720 && i.getAttribute('src') === '/maps/new-york-city.jpg');
    const nyPlaced = nyAll.filter(id => locations[id]);
    const pins = await page.locator('.map .pin[data-pin]').evaluateAll(n => n.map(x => ({ id: x.dataset.pin, left: parseFloat(x.style.left), top: parseFloat(x.style.top), box: x.getBoundingClientRect().toJSON() })));
    const overlap = pins.some((p, i) => pins.some((o, j) => j > i && Math.abs(p.box.x - o.box.x) < p.box.width - 1 && Math.abs(p.box.y - o.box.y) < p.box.height - 1));
    record('Map view shows the city basemap and one marker per located hotel, inside the map, none covering another', mapOk && pins.length === nyPlaced.length && !overlap && pins.every(p => p.left >= 0 && p.left <= 100 && p.top >= 0 && p.top <= 100)
      && (await page.locator('.map .pin.center').count()) === 1 && Number(await page.locator('[data-placed]').getAttribute('data-placed')) === nyPlaced.length);
    await shot('results-map');
    if (pins.length) {
      await page.locator(`.map .pin[data-pin="${pins[0].id}"]`).click(); await settle();
      record('A map marker opens its hotel', page.url().includes('#/property/' + pins[0].id));
    }
    seq('map view', 'Results, New York City, Feb 10, 2027', 'Map', `USGS basemap with ${pins.length} numbered hotel markers (the hotels with a recorded location) and the city center${pins.length ? '; clicking a marker opens its hotel' : ''}`);

    // Property photo with its credit, and the location map.
    await go(`#/property/${USUAL}?city=chicago&check_in=2027-01-13`);
    const usualPhoto = photosJson.photos[USUAL];
    const creditText = usualPhoto ? await page.locator('.prop-head figcaption').innerText() : '';
    record(usualPhoto ? 'The property page shows its photo with author, licence and source' : 'The property page says "No photo" where its photo would be', usualPhoto
      ? await imagesLoaded('.prop-head') && creditText.includes(usualPhoto.author) && creditText.includes(usualPhoto.licence) && (await page.locator('.prop-head figcaption a').evaluateAll(n => n.map(a => a.href))).includes(usualPhoto.source)
      : (await page.locator('.prop-head .photo.none').innerText()) === 'No photo');
    record('The property page shows the location map', await imagesLoaded('.location') && (await page.locator('.location .pin.center').count()) === 1 && (await page.locator('.location .pin.here').count()) === (locations[USUAL] ? 1 : 0));
    await go('#/credits');
    record('The credits page lists every bundled photo with its licence and names the map source', (await page.locator('table.credits tbody tr').count()) === photoCount && (await page.locator('.page').innerText()).includes('USGS The National Map'));

    await go('#/results?city=little-rock&check_in=2027-01-13');
    record('Little Rock returns zero results with the real reason', (await page.locator('[data-empty]').innerText()).includes('returned no properties for Little Rock'));
    seq('zero-supply city', 'Results', 'Search Little Rock, Jan 13', (await page.locator('[data-empty] p').first().innerText()));
    await shot('little-rock-zero');
    await go('#/results?city=chicago&check_in=2027-01-20');
    record('An unsampled date lists the sampled dates instead of inventing rates', (await page.locator('[data-empty]').innerText()).includes('Sampled dates'));

    // Points unavailable property.
    await go('#/property/hyott-place-albuquerque-uptown?city=albuquerque&check_in=2027-01-16');
    record('Points-unavailable property refuses points with the retest reason', (await page.locator('[data-refusal="points_unavailable"]').first().innerText()).includes('6,000 points'));
    seq('points unavailable', 'Property page, Albuquerque Uptown, Jan 16', 'Open rates', await page.locator('[data-refusal="points_unavailable"]').first().innerText());
    await shot('points-unavailable');

    // Book the usual hotel: cash, Member Rate.
    await usualRowGo();
    async function usualRowGo() { await go('#/results?city=chicago&check_in=2027-01-13'); await page.locator(`.result[data-property-id="${USUAL}"] h3 a`).click(); await settle(); }
    record('Property page lists the cash rate plans', (await page.locator('table.rates tbody tr').count()) === 2);
    await shot('property-rates');
    await page.locator('tr', { hasText: 'Member Rate' }).locator('[data-book]').click(); await settle();
    record('Checkout shows the total excluding taxes', (await page.locator('dd.total').innerText()) === '$113');
    await page.getByLabel('Last 4 digits').fill('4417');
    await shot('checkout');
    await page.locator('[data-action="reservations.create"]').click(); await settle();
    let d = await data();
    const cashRes = d.reservations.at(-1);
    record('Booking writes through MCP and opens the confirmation', cashRes.status === 'upcoming' && cashRes.totals.total_cash_cents === 11300 && page.url().includes('#/confirmation/' + cashRes.reservation_id));
    seq('book with cash', 'Property page, Jan 13', 'Member Rate Select, card last 4, Book now', `reservation ${cashRes.confirmation_code}, $113, ${cashRes.rate_plan}`);
    await shot('confirmation');
    await page.reload(); await settle();
    record('Reload keeps the confirmation page', (await page.locator('.page-title').innerText()) === 'Your stay is booked');

    // Points + Cash and points bookings.
    await go(`#/property/${USUAL}?city=chicago&check_in=2027-01-13`);
    await page.locator('.award[data-option="points_cash"] a').click(); await settle();
    await page.getByLabel('Last 4 digits').fill('4417');
    await page.locator('[data-action="reservations.create"]').click(); await settle();
    d = await data();
    record('Points + Cash booking deducts 2,250 points', d.reservations.at(-1).totals.total_points === 2250 && d.ledger.at(-1).points === -2250);
    seq('book with Points + Cash', 'Property page', 'Points + Cash, Book with points', `reservation ${d.reservations.at(-1).confirmation_code}, 2,250 pts + $70`);
    await go(`#/property/${USUAL}?city=chicago&check_in=2027-01-13`);
    await page.locator('.award[data-option="points"] a').click(); await settle();
    await page.locator('[data-action="reservations.create"]').click(); await settle();
    d = await data();
    const ptsRes = d.reservations.at(-1);
    record('Points booking deducts 4,500 points', ptsRes.totals.total_points === 4500 && ptsRes.payment === 'points');
    seq('book with points', 'Property page', 'Free Night Award, Book with points', `reservation ${ptsRes.confirmation_code}, 4,500 pts`);

    // Manage: wrong last name, then find.
    await go('#/manage');
    await page.getByLabel('Confirmation number').fill(cashRes.confirmation_code);
    await page.getByLabel('Guest last name').fill('Smith');
    await page.getByRole('button', { name: 'Find reservation' }).click(); await settle();
    record('Wrong last name finds nothing', (await page.locator('[data-refusal="not_found"]').count()) === 1);
    seq('lookup with wrong last name', 'Manage reservations', `Confirmation ${cashRes.confirmation_code}, last name Smith`, await page.locator('[data-refusal="not_found"]').innerText());
    await page.getByLabel('Guest last name').fill('Bell');
    await page.getByRole('button', { name: 'Find reservation' }).click(); await settle();
    record('Confirmation number and last name find the reservation', (await page.locator('.find ~ .res-card').first().innerText()).includes(cashRes.confirmation_code));
    await shot('manage');

    // Modify with preview.
    await go('#/manage/modify/' + cashRes.reservation_id);
    await page.getByLabel('Rate plan').selectOption('Standard Rate');
    await page.locator('[data-action="reservations.modify_preview"]').click(); await page.locator('[data-difference]').waitFor();
    record('Modify preview shows the $26 difference', (await page.locator('[data-difference]').getAttribute('data-difference')) === '2600');
    await shot('modify-preview');
    await page.locator('[data-action="reservations.modify"]').click(); await settle();
    d = await data();
    record('Modify writes through MCP under the same confirmation number', d.reservations.find(r => r.reservation_id === cashRes.reservation_id).totals.total_cash_cents === 13900 && d.reservations.find(r => r.reservation_id === cashRes.reservation_id).confirmation_code === cashRes.confirmation_code);
    seq('modify', 'Change reservation', 'Rate plan Standard Rate, Preview, Confirm change', '$139, difference +$26, same confirmation number');

    // Stale page: another client changes the account; the page reports the conflict instead of overwriting.
    await go('#/manage/cancel/' + ptsRes.reservation_id);
    other = new Client('hyott', 'agent', host.run, stateDir, 'hyott-other', { registry: host.registry }); await other.initialize();
    const snap = await infra.call('env.snapshot');
    assert.equal((await other.call('hyott.reservations.modify', { reservation_id: cashRes.reservation_id, rate_plan: 'Member Rate', expected_version: snap.version, request_id: 'other-1' })).status, 'committed');
    await page.locator('[data-action="reservations.cancel"]').click(); await settle();
    record('Stale write is refused and explained', (await status()).includes('changed since it was loaded') && (await data()).reservations.find(r => r.reservation_id === ptsRes.reservation_id).status === 'upcoming');
    seq('stale version', 'Cancel page loaded before another change', 'Cancel this reservation', await status());
    await shot('stale-conflict');
    await page.locator('[data-conflict] button').click(); await settle();
    record('An independent MCP change shows after refresh', (await page.locator('[data-charge]').count()) === 1);
    await page.locator('[data-action="reservations.cancel"]').click(); await settle();
    d = await data();
    record('Cancel writes through MCP and returns the points', d.reservations.find(r => r.reservation_id === ptsRes.reservation_id).status === 'cancelled' && d.ledger.at(-1).kind === 'returned' && d.ledger.at(-1).points === 4500);
    seq('cancel', 'Cancel reservation (points stay)', 'Cancel this reservation', 'cancelled, 4,500 points returned');

    // Closed property (Infra event): search shows it closed; the flagged stay can move at the booked total.
    assert.equal((await ev({ event_id: 'web-close-1', at: '2027-01-07T12:00:00-06:00', operation: 'hyott.property.closed', payload: { property_id: USUAL, closed_from: '2027-01-10', closed_until: '2027-01-20', reason: 'renovation' } })).status, 'committed');
    await go('#/results?city=chicago&check_in=2027-01-13');
    record('Closed property shows as closed without rates', (await page.locator(`.result[data-property-id="${USUAL}"] .price`).innerText()).includes('Closed'));
    await shot('closed-property');
    await go('#/manage');
    record('The affected reservation is flagged', (await page.locator('[data-flag="property_closed"]').count()) >= 1);
    await go('#/manage/modify/' + cashRes.reservation_id);
    await page.getByLabel('Move to property').selectOption('hyott-centric-the-loop-chicago');
    await page.locator('[data-action="reservations.modify_preview"]').click(); await page.locator('[data-difference]').waitFor();
    await page.locator('[data-action="reservations.modify"]').click(); await settle();
    d = await data();
    const moved = d.reservations.find(r => r.reservation_id === cashRes.reservation_id);
    record('Move after closure keeps the booked total', moved.property_id === 'hyott-centric-the-loop-chicago' && moved.totals.total_cash_cents === 11300);
    seq('closed property', 'Reservation flagged by hyott.property.closed', 'Move to Hyott Centric The Loop Chicago, Preview, Confirm', 'moved at $113 (booked total)');

    // Account and navigation.
    await page.getByLabel('Main').getByRole('link', { name: 'My Account' }).click(); await settle();
    record('Account shows the points balance from App state', Number(await page.locator('[data-balance]').getAttribute('data-balance')) === (await data()).member.points_balance);
    record('Account lists past stays and points activity', (await page.locator('.res-card').count()) >= 24 && (await page.locator('.ledger tbody tr').count()) >= 25);
    await shot('account');
    await page.getByLabel('Main').getByRole('link', { name: 'Hyott Rewards' }).click(); await settle();
    record('Program page shows the award chart', (await page.locator('table.chart').count()) === 3);
    await page.goBack(); await settle();
    record('Back returns to the previous page', page.url().endsWith('#/account'));

    // Review points 13 to 21: form messages, lost connection, success messages, preview binding, room change,
    // scroll on Back, star ratings, texts without tool names.
    const inView = async loc => { const b = await loc.boundingBox(); const v = page.viewportSize(); return !!b && b.y >= 0 && b.y + b.height <= v.height; };
    const LOOP = 'hyott-centric-the-loop-chicago';
    await page.setViewportSize({ width: 1280, height: 800 });
    await go(`#/property/${LOOP}?city=chicago&check_in=2027-01-13`);
    await page.locator('table.rates tr', { hasText: 'Member Rate' }).locator('[data-book]').click(); await settle();
    await page.getByLabel('Saved guest').selectOption('');
    await page.getByLabel('First name').fill('Ana'); await page.getByLabel('Last name').fill('   '); await page.getByLabel('Email').fill('');
    await page.getByLabel('Last 4 digits').fill('12a4');
    const before = (await data()).reservations.length;
    await page.locator('[data-action="reservations.create"]').click(); await page.waitForTimeout(200);
    record('Checkout names each wrong field next to it and stays on the page', (await page.locator('.field-msg').count()) === 3 && page.url().includes('#/checkout') && (await data()).reservations.length === before);
    record('The checkout message is in view at 1280 px', await inView(page.locator('.form-msg')));
    seq('booking form errors', 'Review & book', 'Last name of spaces, empty email, card "12a4", Book now', (await page.locator('.field-msg').allInnerTexts()).join(' | '));
    await shot('checkout-field-errors');
    await page.getByLabel('Last name').fill('Reyes'); await page.getByLabel('Email').fill('ana.reyes@example.com'); await page.getByLabel('Last 4 digits').fill('1234');
    await page.route('**/api/call', route => route.request().postData().includes('reservations.create') ? route.abort('internetdisconnected') : route.continue());
    await page.locator('[data-action="reservations.create"]').click(); await page.waitForTimeout(300);
    record('A lost connection says so next to the button, without false success', (await page.locator('.form-msg').innerText()).includes('connection to Hyott was lost') && (await data()).reservations.length === before);
    await shot('checkout-connection-lost');
    await page.unroute('**/api/call');
    await page.locator('[data-action="reservations.create"]').click(); await settle();
    d = await data();
    const loopRes = d.reservations.at(-1);
    record('Retry after the lost connection books once', d.reservations.length === before + 1 && loopRes.guest.last_name === 'Reyes');
    await page.waitForTimeout(1200);
    record('"Your stay is booked." stays on screen after the page loads', (await page.locator('[data-flash]').innerText()) === 'Your stay is booked.' && (await status()) === 'Your stay is booked.');
    seq('lost connection and retry', 'Review & book', 'Book now with the connection cut, then Book now again', `one reservation ${loopRes.confirmation_code}; message "Your stay is booked." kept`);

    await go('#/manage/modify/' + loopRes.reservation_id);
    await page.getByLabel('Rate plan').selectOption('Standard Rate');
    await page.locator('[data-action="reservations.modify_preview"]').click(); await page.locator('[data-difference]').waitFor();
    await page.getByLabel('New check-in').fill('2027-03-31'); await page.waitForTimeout(400);
    record('Changing the form removes the preview and its Confirm button', (await page.locator('[data-action="reservations.modify"]').count()) === 0 && (await page.locator('[data-preview="none"]').count()) === 1);
    await page.getByLabel('Rate plan').selectOption('Member Rate');
    await page.locator('[data-action="reservations.modify_preview"]').click(); await page.locator('[data-difference]').waitFor();
    const shown = await page.locator('table.compare').innerText();
    await page.locator('[data-action="reservations.modify"]').click(); await settle();
    d = await data();
    const changed = d.reservations.find(r => r.reservation_id === loopRes.reservation_id);
    record('Confirm saves exactly the previewed change', changed.check_in === '2027-03-31' && changed.rate_plan === 'Member Rate' && shown.includes(day2(changed.check_in)) && shown.includes('$' + changed.totals.total_cash_cents / 100));
    record('"Reservation changed." stays on screen', (await page.locator('[data-flash]').innerText()) === 'Reservation changed.');
    seq('modify preview binding', 'Change reservation', 'Preview Standard Rate, change date to Mar 31 (preview removed), Member Rate, Preview, Confirm', `saved ${changed.check_in}, ${changed.rate_plan}, $${changed.totals.total_cash_cents / 100}, as previewed`);
    await go('#/manage/modify/' + loopRes.reservation_id);
    await page.locator('[data-action="reservations.modify_preview"]').click(); await page.locator('[data-difference]').waitFor();
    await page.locator('[data-action="reservations.modify"]').click(); await page.waitForTimeout(300);
    record('A refused Confirm change is explained next to the button, in view at 1280 px', (await page.locator('.confirm-box .form-msg').innerText()).includes('same as the current reservation') && await inView(page.locator('.confirm-box .form-msg')));
    await shot('modify-refused-in-view');

    // Room change on a night with several recorded room types (Boston, Feb 10, 2027).
    const snapB = await infra.call('env.snapshot');
    const boston = await other.call('hyott.reservations.create', { property_id: 'hyott-regency-boston', check_in: '2027-02-10', city: 'boston', payment: 'cash', rate_plan: 'Member Rate', room: '1 King', card: { brand: 'Visa', last4: '4417' }, expected_version: snapB.version, request_id: 'other-boston' });
    assert.equal(boston.status, 'committed');
    await go('#/manage/modify/' + boston.reservation.reservation_id);
    const roomCount = await page.locator('select[name="room"] option').count();
    await page.getByLabel('Room', { exact: true }).selectOption('2 Queen');
    await page.getByLabel('Rate plan').selectOption('Member Rate');
    await page.locator('[data-action="reservations.modify_preview"]').click(); await page.locator('[data-difference]').waitFor();
    await page.locator('[data-action="reservations.modify"]').click(); await settle();
    const bostonNow = (await data()).reservations.find(r => r.reservation_id === boston.reservation.reservation_id);
    record('The room can be changed (16 recorded room types)', roomCount === 16 && bostonNow.room === '2 Queen' && bostonNow.totals.room_total_cents === 20100);
    seq('change room', 'Change reservation, Hyott Regency Boston, Feb 10', 'Room 2 Queen, Member Rate, Preview, Confirm', `room ${bostonNow.room}, $${bostonNow.totals.room_total_cents / 100}`);

    // Back keeps the place in a long list; ratings show half stars.
    await go('#/results?city=new-york-city&check_in=2027-02-10');
    await page.evaluate(() => window.scrollTo(0, 1400)); await page.waitForTimeout(200);
    const y0 = await page.evaluate(() => window.scrollY);
    const deep = page.locator('.result').nth(20).locator('h3 a'); await deep.scrollIntoViewIfNeeded(); const y1 = await page.evaluate(() => window.scrollY);
    await deep.click(); await settle();
    await page.goBack(); await settle();
    record('Back from a hotel returns to the same place in the results', y0 > 0 && Math.abs((await page.evaluate(() => window.scrollY)) - y1) < 40);
    await go('#/results?city=san-jose&check_in=2027-01-13');
    const half = page.locator('.result .stars[aria-label="Rated 4.5 out of 5"]').first();
    record('A 4.5 rating shows four and a half stars', (await half.locator('.on.w90').count()) === 1);
    const texts = [];
    for (const h of ['#/manage', '#/account', '#/manage/modify/' + cashRes.reservation_id, `#/property/${USUAL}?city=chicago&check_in=2027-01-13`, '#/results?city=chicago&check_in=2027-01-13']) { await go(h); texts.push(await page.locator('main').innerText()); }
    record('No tool name or event id in page texts', !texts.some(t => /hyott\.[a-z]+\.[a-z_]+|\bweb-close-1\b|\bev-\d/.test(t)));

        await page.setViewportSize({ width: 390, height: 844 }); await go('#/results?city=chicago&check_in=2027-01-13');
    record('Phone width has no horizontal scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('results-phone');
    // Review points 12 and 17: the clock passes the Jan 13 stays and the search form keeps working.
    await page.setViewportSize({ width: 1280, height: 800 });
    const snapT = await infra.call('env.snapshot');
    assert.equal((await infra.call('env.advance_time', { expected_version: snapT.version, virtual_now: '2027-02-01T09:00:00-06:00', request_id: 'web-clock-1' })).status, 'committed');
    await go('#/account');
    const moveRes = (await other.call('hyott.reservations.list', {})).reservations.find(r => r.reservation_id === cashRes.reservation_id);
    record('After the clock passes check-out the stay reads as completed with its points posted', moveRes.status === 'completed' && moveRes.earning.posted === true
      && (await page.locator(`.res-card[data-reservation-id="${cashRes.reservation_id}"] .badge`).innerText()) === 'Completed' && (await page.locator(`.res-card[data-reservation-id="${cashRes.reservation_id}"] .actions`).count()) === 0);
    await go('#/manage/cancel/' + cashRes.reservation_id);
    record('A completed stay can no longer be cancelled', (await page.locator('[data-refusal="not_upcoming"]').count()) === 1);
    await shot('stay-completed');
    await go('#/');
    const dateValue = await page.getByLabel('Check-in date').inputValue();
    await page.getByRole('button', { name: 'Search' }).click(); await settle();
    record('After the clock passes Jan 13 the search form is prefilled with a future date and searches', dateValue >= '2027-02-01' && page.url().includes('#/results?city=chicago&check_in=' + dateValue) && (await page.locator('.result').count()) > 0);
    seq('clock passes the stay', 'Clock 2027-02-01 (Infra advance_time)', 'Open My Account, then Search from home', `stay ${cashRes.confirmation_code} completed, points posted; search date ${dateValue}`);
    // The completed state is stored by the next write.
    await go(`#/property/${LOOP}?city=chicago&check_in=2027-03-31`);
    await page.locator('table.rates [data-book]').first().click(); await settle();
    await page.getByLabel('Last 4 digits').fill('4417');
    await page.locator('[data-action="reservations.create"]').click(); await settle();
    d = await data();
    record('The next write stores the completed stay and its earned points', d.reservations.find(r => r.reservation_id === cashRes.reservation_id).status === 'completed' && d.ledger.some(e => e.kind === 'earned' && e.reservation_id === cashRes.reservation_id && e.origin === 'app'));
    await page.setViewportSize({ width: 390, height: 844 });
    for (const h of ['#/account', '#/program']) {
      await go(h);
      const split = await page.evaluate(() => [...document.querySelectorAll('.badge, .chart td, .ledger td:nth-child(3), .ledger td:nth-child(4), .member-chip')].filter(n => { const r = document.createRange(); r.selectNodeContents(n); return new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size > 1; }).map(n => n.textContent));
      record(`No word or number splits at 390 px on ${h}`, split.length === 0 && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    }
    await shot('account-phone');
    // The only expected browser error is the request this test cut on purpose (lost connection check).
    const expected = errors.filter(e => /ERR_INTERNET_DISCONNECTED/.test(e));
    record('No page errors other than the one cut request', expected.length === 1 && errors.length === 1);
    record('No request leaves the local Host', requests.every(u => u.startsWith(host.url)));
    record('The page never loads the dataset files', !requests.some(u => /rates\.json|hotels\.json|dataset\//.test(u)));
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ app: 'hyott', passed: true, checks, sequences }, null, 2));
    console.log(`PASS ${checks.length} browser checks; screenshots in ${out}`);
  } finally {
    await browser.close();
    await Promise.allSettled([infra?.close(), other?.close(), reader?.close(), host?.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
main().catch(e => { console.error(e); process.exit(1); });
