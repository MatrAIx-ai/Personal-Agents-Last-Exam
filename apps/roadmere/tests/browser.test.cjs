'use strict';
// Browser acceptance for the Roadmere Car Rental pages on the shared Web Host. From the repository root:
//   node apps/roadmere/tests/browser.test.cjs
// Needs the full checkout and Playwright. Uses Playwright's Chromium, else a local Chrome (PALE_CHROME, or
// /usr/bin/google-chrome, chromium, chromium-browser). Real clicks and form entry; every write is then checked in
// App state through a separate Infra MCP connection. Every write control is double-clicked and must change state
// once. Screenshots and a JSON report go to .artifacts/web/roadmere/ (PALE_WEB_REPORT_DIR overrides).
// Seed: the default frequent renter (Jordan Hale), virtual time 2026-12-01 09:00 America/New_York.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }
let chromium;
try { ({ chromium } = require(require.resolve('playwright', { paths: [root] }))); } catch { try { ({ chromium } = require('playwright')); } catch { console.log('SKIP: run `npm ci` first (Playwright)'); process.exit(0); } }
spawnSync(process.execPath, [path.join(pkg, 'scripts/build-history.cjs')]);
const { start } = require(path.join(root, 'runtime/web/server.cjs')), { Client } = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web/roadmere'));
const APP = 'roadmere', T = n => APP + '.' + n;
// Text that must never appear on a page: internal ids, field keys, data labels, raw dates, location codes and empty values.
const INTERNAL = /reservation-\d|ledger-\d|driver-[a-z]|evt-|\b[a-z]+_[a-z_]+\b|synthetic|provenance|derived|roadmere\.[a-z]|WAS-UNION|\d{4}-\d{2}-\d{2}|\bnull\b|undefined|NaN/;
const CARD = { card_number: '4111 1111 1111 1111', card_expiry: '09/29', card_cvv: '123' };
const TRIP = 'pd=2026-12-18&pt=10:00&rd=2026-12-21&rt=10:00&age=40';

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
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roadmere-browser-')), checks = [], sequences = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); console.log('ok - ' + name); };
  const browser = await launch();
  let host, infra, other, step = 0;
  try {
    host = await start({ app: APP, registry: path.join(pkg, 'registry.json'), stateDir, run: 'browser-' + APP });
    infra = new Client(APP, 'infra', host.run, stateDir, 'roadmere-web-inspector', { registry: host.registry }); await infra.initialize();
    other = new Client(APP, 'agent', host.run, stateDir, 'roadmere-other', { registry: host.registry }); await other.initialize();
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [], requests = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', r => requests.push(r.url()));
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const settle = async () => { await page.waitForTimeout(200); await idle(); };
    const shot = name => page.screenshot({ path: path.join(out, `${String(++step).padStart(2, '0')}-${name}.png`), fullPage: false });
    const status = async () => (await page.locator('#status').isVisible()) ? page.locator('#status').textContent() : '';
    const isError = async () => (await page.locator('#status').getAttribute('data-error')) === 'true';
    const seq = (workflow, startAt, action, result) => sequences.push({ workflow, start: startAt, action, result });
    const go = async hash => { await page.goto(host.url + '/' + hash); await settle(); };
    const clean = async label => { const text = await page.locator('main').innerText(); const hit = text.match(INTERNAL); record(`${label}: no internal ids, field keys, raw dates or data labels on the page${hit ? ' (found ' + hit[0] + ')' : ''}`, !hit); };
    const ev = async event => infra.call('env.apply_event', { expected_version: (await infra.call('env.snapshot')).version, event });
    const car = cls => page.locator(`article.car-card[data-class="${cls}"]`);
    const fillCard = async scope => { for (const [k, v] of Object.entries(CARD)) await page.locator(`${scope} input[name=${k}]`).fill(v); };
    const added = (before, after) => after.reservations.filter(r => !before.reservations.some(x => x.id === r.id));
    const find = (d, code) => d.reservations.find(r => r.code === code);

    // Home, favicon, logo, missing photograph.
    await page.goto(host.accessUrl); await settle();
    record('Home shows the search form at Washington DC Union Station', (await page.locator('#loc option').allInnerTexts()).join('|').startsWith('Washington DC Union Station'));
    record('Favicon is declared and served', (await page.locator('link[rel=icon]').getAttribute('href')) === '/favicon.svg' && (await page.request.get(host.url + '/favicon.svg')).status() === 200);
    record('Logo image loads', await page.locator('.logo img').evaluate(i => i.complete && i.naturalWidth > 0));
    record('Missing photograph is stated, not drawn', (await page.locator('.hero .photo-gap').textContent()) === 'Photo not included');
    record('Every navigation entry is visible: Book a Car, My Reservations, Roadmere Rewards', (await page.locator('nav[aria-label=Main] a').allInnerTexts()).join('|') === 'Book a Car|My Reservations|Roadmere Rewards');
    record('Driver\'s age is filled from the account holder\'s date of birth', (await page.locator('#age').inputValue()) === '40');
    await clean('Home');
    await shot('home');

    // 1. Search Dec 18 to 21 and book ICAR on Pay Later with GPS (quote with extras, checkout).
    await page.locator('#pd').fill('2026-12-18'); await page.locator('#rd').fill('2026-12-21');
    await page.getByRole('button', { name: 'View Vehicles' }).click(); await settle();
    record('Search opens the results page for Dec 18 to 21', page.url().includes('#/results?') && page.url().includes('pd=2026-12-18') && page.url().includes('rd=2026-12-21'));
    record('Results list 11 car classes, each with "Photo not included"', await page.locator('article.car-card').count() === 11 && await page.locator('article.car-card .car-photo .photo-gap').count() === 11);
    const icar = await car('ICAR').innerText();
    record('Medium Sedan shows Pay Now $59/day, $200.02 and Pay Later $63/day, $213.46 (the crawled 3-day totals)', icar.includes('$59') && icar.includes('$200.02') && icar.includes('$63') && icar.includes('$213.46'));
    await clean('Results');
    await shot('results-dec-18');
    await page.getByRole('link', { name: 'Trucks' }).click(); await settle();
    record('Vehicle type filter Trucks shows the Standard Pickup only', await page.locator('article.car-card').count() === 1 && await car('SPAR').count() === 1);
    await page.getByRole('link', { name: 'All vehicles' }).click(); await settle();
    await page.locator('select[name=sort]').selectOption('price'); await settle();
    record('Sort by price puts the Standard Pickup ($183.05 Pay Now) first', (await page.locator('article.car-card').first().getAttribute('data-class')) === 'SPAR');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(100);
    record('Results page is scrolled down before navigating', await page.evaluate(() => window.scrollY > 300));
    await car('ICAR').getByRole('link', { name: 'Pay Later' }).click(); await settle();
    record('Navigation scrolls to the top', await page.evaluate(() => window.scrollY === 0));
    record('Quote shows the itemized Pay Later total $213.46 with the $1.59 fee and 12% tax', (await page.locator('#price-details').innerText()).includes('$213.46') && (await page.locator('#price-details').innerText()).includes('$1.59') && await page.locator('input[name=rate][value=paylater]').isChecked());
    await page.locator('input[name=x_GPS]').check(); await settle();
    const quoteText = await page.locator('#price-details').innerText();
    record('Adding GPS Navigation adds $51.00 and the total becomes $270.58', quoteText.includes('GPS Navigation') && quoteText.includes('$51.00') && quoteText.includes('$270.58') && page.url().includes('ext=GPS'));
    await clean('Quote');
    await shot('quote-extras');
    await page.getByRole('link', { name: 'Continue to Checkout' }).click(); await settle();
    record('Checkout fills the driver from the account holder', (await page.locator('input[name=first_name]').inputValue()) === 'Jordan' && (await page.locator('input[name=last_name]').inputValue()) === 'Hale');
    await page.locator('input[name=license]').fill('DC-5530192-X');
    await page.getByRole('link', { name: 'My Reservations', exact: true }).click(); await settle();
    await page.goBack(); await settle();
    record('Typed license number is kept after opening My Reservations and pressing Back', (await page.locator('input[name=license]').inputValue()) === 'DC-5530192-X');
    await page.locator('input[name=license]').fill('DC-5530192');
    await page.getByRole('button', { name: 'Book Now' }).click(); await settle();
    record('Booking without a card gives a visible error and changes nothing', (await status()).includes('card number') && await isError() && (await data()).reservations.length === 20);
    await fillCard('#checkout-form');
    await clean('Checkout');
    await shot('checkout');
    let before = await data();
    await page.getByRole('button', { name: 'Book Now' }).dblclick(); await settle();
    let after = await data();
    let created = added(before, after);
    record('Double press on Book Now makes one reservation', created.length === 1);
    const codeA = created[0].code;
    record('Pay Later ICAR with GPS: $270.58 due at the counter, nothing prepaid', created[0].rate_type === 'paylater' && created[0].total_cents === 27058 && created[0].prepaid_cents === 0 && created[0].extras.length === 1);
    record('Confirmation page shows the confirmation number and a visible message', page.url().includes('#/confirmation') && (await page.locator('#confirmation').innerText()).includes(codeA) && (await status()).includes(codeA));
    seq('search to booking, Pay Later with an extra', 'Home, frequent renter', 'Dates Dec 18 to 21, View Vehicles, Pay Later on Medium Sedan, add GPS Navigation, Continue to Checkout, enter a card, double-click Book Now', `Confirmation ${codeA}: $270.58 due at the counter`);
    await clean('Confirmation');
    await shot('confirmation');
    await page.reload(); await settle();
    record('Reload keeps the confirmation page', (await page.locator('#confirmation').innerText()).includes(codeA));
    await page.goBack(); await settle();
    record('Back returns to checkout', page.url().includes('#/checkout'));
    await page.goForward(); await settle();
    record('Forward returns to the confirmation', page.url().includes('#/confirmation'));

    // 2. Pay Now not offered on Dec 22 for two SUV classes; Pay Now booking of the Midsize SUV 2WD.
    await go('#/results?pd=2026-12-22&pt=10:00&rd=2026-12-25&rt=10:00&age=40&type=suvs');
    for (const c of ['SFAR', 'FRAR']) record(`${c === 'SFAR' ? 'Standard 5 Passenger 2WD SUV' : '7 Passenger Std 2WD SUV'} on Dec 22 says Pay Now is not offered, with no Pay Now link`,
      (await car(c).innerText()).includes('Pay Now is not offered') && await car(c).getByRole('link', { name: 'Pay Now' }).count() === 0 && await car(c).getByRole('link', { name: 'Pay Later' }).count() === 1);
    seq('Pay Now not offered', 'Results Dec 22 to 25, SUVs', 'Look for Pay Now on the two 2WD SUV classes', 'Pay Now is not offered for these dates; Pay Later only');
    await shot('pay-now-not-offered');
    await car('IFAR').getByRole('link', { name: 'Pay Now' }).click(); await settle();
    record('Quote for Pay Now shows the prepaid amount', (await page.locator('#price-details').innerText()).includes('Paid now by card'));
    await page.getByRole('link', { name: 'Continue to Checkout' }).click(); await settle();
    await fillCard('#checkout-form');
    before = await data();
    await page.getByRole('button', { name: 'Book Now' }).dblclick(); await settle();
    after = await data(); created = added(before, after);
    record('Double press books one Pay Now reservation, prepaid in full ($328.67)', created.length === 1 && created[0].rate_type === 'paynow' && created[0].prepaid_cents === 32867 && created[0].due_at_counter_cents === 0);
    const codeB = created[0].code;
    seq('search to booking, Pay Now', 'Results Dec 22 to 25, SUVs', 'Pay Now on Midsize SUV 2WD, Continue to Checkout, enter a card, double-click Book Now', `Confirmation ${codeB}: $328.67 paid by card`);

    // 3. My Reservations and lookup.
    await page.getByRole('link', { name: 'My Reservations', exact: true }).click(); await settle();
    const upText = await page.locator('#upcoming').innerText();
    record('My Reservations lists both new reservations as upcoming', [codeA, codeB].every(c => upText.includes(c)));
    record('Past rentals list the 20 completed rentals', await page.locator('#past tbody tr').count() === 20);
    await page.locator('input[name=code]').fill(codeA.toLowerCase()); await page.locator('input[name=last]').fill('Nobody');
    await page.getByRole('button', { name: 'Find Reservation' }).click(); await settle();
    record('Lookup with a wrong last name says so', (await page.locator('#lookup-result').innerText()).includes('No reservation matches'));
    seq('find a reservation (wrong last name)', 'My Reservations', `Enter ${codeA} and Nobody, Find Reservation`, 'No reservation matches that confirmation number and last name.');
    await page.locator('input[name=last]').fill('hale'); await page.getByRole('button', { name: 'Find Reservation' }).dblclick(); await settle();
    record('Lookup with the right last name shows the reservation', (await page.locator('#lookup-result').innerText()).includes(codeA));
    seq('find a reservation', 'My Reservations', `Enter ${codeA.toLowerCase()} and hale, double-click Find Reservation`, 'The reservation ' + codeA);
    await clean('My Reservations');
    await shot('my-reservations');

    // 4. Modify the Pay Later reservation: return one day later (double press on Confirm Changes).
    await page.locator(`#upcoming .res-card[data-code="${codeA}"]`).getByRole('link', { name: 'Modify' }).click(); await settle();
    await page.getByRole('button', { name: 'Review Changes' }).click(); await settle();
    record('Reviewing unchanged details says there is nothing to change', (await page.locator('#modify-problem').innerText()).includes('Nothing to change'));
    await page.locator('input[name=new_rd]').fill('2026-12-22');
    await page.getByRole('button', { name: 'Review Changes' }).click(); await settle();
    const prev = await page.locator('#modify-preview').innerText();
    record('Modify preview shows the current and the new total, due at the counter', prev.includes('$270.58') && prev.includes('Due at the counter'));
    await clean('Modify');
    await shot('modify-preview');
    before = await data();
    await page.getByRole('button', { name: 'Confirm Changes' }).dblclick(); await settle();
    after = await data();
    let a = find(after, codeA);
    record('Double press on Confirm Changes makes one change under the same code', a.changes.length === 1 && a.return_at === '2026-12-22T10:00' && a.code === codeA && after.ledger.length === before.ledger.length + 1);
    record('The change message is visible', (await status()).includes(`Reservation ${codeA} changed`));
    seq('modify', 'Modify page for ' + codeA, 'Return date Dec 22, Review Changes, double-click Confirm Changes', `${await status()}`);

    // 5. A rate change from Infra moves the clock to Dec 3 and shows in search; existing reservations keep their price.
    assert.equal((await ev({ event_id: 'evt-web-1', at: '2026-12-03T09:00:00-05:00', operation: 'roadmere.rate.changed', payload: { location_id: 'WAS-UNION', pickup_date: '2026-12-26', class_code: 'ICAR', pay_now_total_cents: 25000, pay_later_total_cents: 26500 } })).status, 'committed');
    await go('#/results?pd=2026-12-26&pt=10:00&rd=2026-12-29&rt=10:00&age=40&type=cars');
    record('After the rate change event, Medium Sedan on Dec 26 shows $250.00 and $265.00', (await car('ICAR').innerText()).includes('$250.00') && (await car('ICAR').innerText()).includes('$265.00'));
    seq('rate change shown in search', 'Results Dec 26, after a rate change event', 'Read the Medium Sedan prices', '$250.00 Pay Now, $265.00 Pay Later');

    // 6. Cancel the Pay Now reservation more than 24 hours after booking: $100 fee (double press).
    await go('#/manage/cancel?code=' + codeB);
    const cp = await page.locator('#cancel-preview').innerText();
    record('Cancel preview: $328.67 prepaid, $100.00 fee, $228.67 back to the card', cp.includes('$328.67') && (await page.locator('#cancel-fee').innerText()).includes('$100.00') && (await page.locator('#cancel-refund').innerText()).includes('$228.67'));
    await clean('Cancel');
    await shot('cancel-preview');
    before = await data();
    await page.getByRole('button', { name: 'Cancel Reservation' }).dblclick(); await settle();
    after = await data(); const b = find(after, codeB);
    record('Double press on Cancel Reservation cancels once with the $100.00 fee', b.status === 'cancelled' && b.refund.fee_cents === 10000 && b.refund.refund_cents === 22867 && after.ledger.filter(l => l.reservation_code === codeB && l.kind === 'points_clawback').length === 1);
    record('Cancellation message is visible', (await status()).includes(`Reservation ${codeB} cancelled`) && (await status()).includes('$100.00'));
    seq('cancel Pay Now', 'Cancel page for ' + codeB + ' on Dec 3', 'Double-click Cancel Reservation', await status());
    await go('#/manage/modify?code=' + codeB);
    record('A cancelled reservation cannot be modified and offers no form', (await page.locator('#cannot').innerText()).includes('cancelled and cannot be changed') && await page.locator('#modify-form').count() === 0);
    seq('modify a cancelled reservation', 'Modify page for ' + codeB, 'Look for the change form', 'This reservation is cancelled and cannot be changed.');

    // 7. Stale page: checkout is loaded, then another agent books over MCP.
    await go(`#/checkout?pd=2026-12-27&pt=10:00&rd=2026-12-30&rt=10:00&age=40&cls=ICAR&rate=paynow`);
    await page.locator('input[name=phone]').fill('202-555-0199');
    await fillCard('#checkout-form');
    const snap = await infra.call('env.snapshot');
    const mcp = await other.call(T('reservations.create'), { pickup_location_code: 'WAS-UNION', dropoff_location_code: 'WAS-UNION', pickup_at: '2026-12-11T09:00', return_at: '2026-12-14T09:00', driver_age: 40, car_class_code: 'EXAR', rate_type: 'paylater', extras: [],
      driver: { first_name: 'Jordan', last_name: 'Hale', email: 'jordan.hale@example.com', phone: '', license_number: '' }, card_number: '4000 0000 0000 0002', card_expiry: '10/28', card_cvv: '321', expected_version: snap.version, request_id: 'other-1' });
    assert.equal(mcp.status, 'committed');
    const count = (await data()).reservations.length;
    await page.getByRole('button', { name: 'Book Now' }).click(); await settle();
    record('Stale page write is refused and explained', (await status()).includes('changed since it was loaded') && (await data()).reservations.length === count && await page.locator('[data-conflict]').count() === 1);
    await shot('stale-conflict');
    await page.locator('[data-conflict] button').click(); await settle();
    record('After Refresh the typed phone number and card number are still there', (await page.locator('input[name=phone]').inputValue()) === '202-555-0199' && (await page.locator('input[name=card_number]').inputValue()) === CARD.card_number);
    await page.getByRole('button', { name: 'Book Now' }).dblclick(); await settle();
    after = await data();
    record('After Refresh the booking goes through once', after.reservations.length === count + 1);
    const codeD = added({ reservations: after.reservations.slice(0, count) }, after)[0].code;
    await page.getByRole('link', { name: 'My Reservations', exact: true }).click(); await settle();
    record('The reservation made over MCP shows in My Reservations', (await page.locator('#upcoming').innerText()).includes(mcp.reservation.code));
    seq('book on a stale page', 'Checkout for Medium Sedan Pay Now Dec 27, loaded before an MCP booking', 'Book Now, Refresh, double-click Book Now', `Refused with the conflict message, typed details kept, then booked once (${codeD})`);

    // 8. Location closed and a vehicle swap, both from Infra.
    assert.equal((await ev({ event_id: 'evt-web-2', at: '2026-12-05T09:00:00-05:00', operation: 'roadmere.location.closed', payload: { location_id: 'WAS-UNION', closed_from: '2026-12-27T00:00:00-05:00', closed_until: '2026-12-28T00:00:00-05:00', reason: 'water main repair' } })).status, 'committed');
    assert.equal((await ev({ event_id: 'evt-web-3', at: '2026-12-05T10:00:00-05:00', operation: 'roadmere.vehicle.swapped', payload: { confirmation_code: null, account_id: 'roadmere-frequent', location_id: 'WAS-UNION', pickup_date: '2026-12-18', from_class: 'ICAR', to_class: 'SCAR', reason: 'fleet balancing' } })).status, 'committed');
    await page.reload(); await settle();
    record('The closure shows on the reservation inside it, with the fee-free cancel', (await page.locator(`.res-card[data-code="${codeD}"]`).innerText()).includes('water main repair') && (await page.locator(`.res-card[data-code="${codeD}"]`).innerText()).includes('without a cancellation fee'));
    record('The vehicle swap shows on the reservation as an upgrade at no extra cost', (await page.locator(`.res-card[data-code="${codeA}"]`).innerText()).includes('from Medium Sedan to Standard 2/4 Door') && (await page.locator(`.res-card[data-code="${codeA}"]`).innerText()).includes('no extra cost'));
    await clean('My Reservations after events');
    await shot('reservations-after-events');
    await go('#/results?pd=2026-12-27&pt=10:00&rd=2026-12-29&rt=10:00&age=40');
    record('Search inside the closure says the location is closed and lists no cars', (await page.locator('#closed').innerText()).includes('is closed') && await page.locator('article.car-card').count() === 0);
    seq('closed location', 'Results Dec 27, after a closure event', 'Search Dec 27 to 29', await page.locator('#closed').innerText());
    await go('#/manage/cancel?code=' + codeD);
    record('Cancel preview inside the closure waives the $100.00 fee', (await page.locator('#cancel-fee').innerText()).includes('$0.00') && (await page.locator('#cancel-preview').innerText()).includes('location is closed'));
    before = await data();
    await page.getByRole('button', { name: 'Cancel Reservation' }).dblclick(); await settle();
    after = await data();
    record('Double press cancels the closed-location reservation once with no fee', find(after, codeD).status === 'cancelled' && find(after, codeD).refund.fee_cents === 0 && after.ledger.length === before.ledger.length + 1);
    seq('cancel inside a closure', 'Cancel page for ' + codeD + ' after the closure event', 'Double-click Cancel Reservation', 'Cancelled with no fee; full prepaid amount back to the card');

    // 9. Errors are readable and do not replace the page.
    await go('#/results?pd=20261-12-18&pt=10:00&rd=2026-12-21&rt=10:00&age=40');
    record('A five-digit year gives a readable message and keeps the search form', (await page.locator('#search-problem').innerText()).includes('four-digit year') && await page.locator('#search-form').count() === 1);
    await go('#/');
    await page.locator('#age').fill('19'); await page.getByRole('button', { name: 'View Vehicles' }).click(); await settle();
    record('A driver under 20 gets a readable message and stays on the search page', (await status()).includes('at least 20') && await isError() && !page.url().includes('results'));
    await go('#/results?pd=2026-12-31&pt=10:00&rd=2027-01-02&rt=10:00&age=40');
    record('A date with no rates says no vehicles are available', (await page.locator('#no-cars').innerText()).includes('No vehicles are available'));
    await go('#/quote?pd=2026-12-22&pt=10:00&rd=2026-12-25&rt=10:00&age=40&cls=SFAR&rate=paynow');
    record('A Pay Now quote where Pay Now is not offered explains it in plain words', (await page.locator('#quote-problem').innerText()).includes('Pay Now is not offered') && !(await page.locator('#quote-problem').innerText()).match(/\d{4}-\d{2}/) && await page.locator('input[name=rate][value=paynow]').isDisabled());

    // 10. Account page.
    await page.getByRole('link', { name: 'Roadmere Rewards', exact: true }).click(); await settle();
    const acct = await data();
    record('Account shows the points balance', (await page.locator('#points-balance').innerText()).includes(acct.account.points_balance.toLocaleString('en-US')));
    record('Points activity lists every ledger entry with plain labels', await page.locator('#ledger tbody tr').count() === acct.ledger.length);
    seq('account', 'Any page', 'Open Roadmere Rewards', `${acct.account.points_balance.toLocaleString('en-US')} points, ${acct.ledger.length} activity rows`);
    await clean('Account');
    await shot('account');

    // 11. Narrow screens: no sideways scroll; tables become stacked rows that wrap between words.
    await page.setViewportSize({ width: 390, height: 844 });
    for (const hash of ['#/', '#/results?' + TRIP, '#/quote?' + TRIP + '&cls=ICAR&rate=paylater&ext=GPS:1', '#/checkout?' + TRIP + '&cls=ICAR&rate=paylater', '#/manage', '#/manage/modify?code=' + codeA, '#/account']) {
      await go(hash);
      record(`Phone width ${hash.split('?')[0]}: no horizontal scroll`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    }
    await go('#/manage');
    record('Table cells break only between words', await page.locator('#past td').first().evaluate(td => getComputedStyle(td).wordBreak === 'normal' && getComputedStyle(td).overflowWrap !== 'anywhere' && getComputedStyle(td).display === 'block'));
    await shot('manage-phone');
    await go('#/results?' + TRIP);
    await shot('results-phone');
    record('No page errors', errors.length === 0);
    record('No request leaves the local Host', requests.every(u => u.startsWith(host.url)));
    record('The page never loads the dataset files', !requests.some(u => /snapshot\.json|history\.json|dataset\//.test(u)));
    const report = { app: APP, passed: true, viewport: '1440 x 900, phone 390 x 844', seed: 'fixtures/seed-frequent.json at 2026-12-01T09:00:00-05:00', checks, sequences };
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(`PASS ${checks.length} browser checks; screenshots in ${path.relative(root, out) || out}`);
  } finally {
    await browser.close();
    await Promise.allSettled([infra?.close(), other?.close(), host?.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
main().catch(e => { console.error(e); process.exit(1); });
