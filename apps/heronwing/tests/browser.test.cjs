'use strict';
// Browser acceptance for the Heronwing Airways pages on the shared Web Host. From the repository root:
//   node apps/heronwing/tests/browser.test.cjs
// Needs the full checkout and Playwright. Uses Playwright's Chromium, else a local Chrome (PALE_CHROME, or
// /usr/bin/google-chrome, chromium, chromium-browser). Real clicks and form entry; every write is then checked in
// App state through a separate Infra MCP connection. Every write control is double-clicked and must change state
// once. Screenshots and a JSON report go to .artifacts/web/heronwing/ (PALE_WEB_REPORT_DIR overrides).
// Seed: the default credit user (Sam Whitfield), virtual time 2026-12-01 09:00 America/New_York.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }
let chromium;
try { ({ chromium } = require(require.resolve('playwright', { paths: [root] }))); } catch { try { ({ chromium } = require('playwright')); } catch { console.log('SKIP: run `npm ci` first (Playwright)'); process.exit(0); } }
spawnSync(process.execPath, [path.join(pkg, 'scripts/build-history.cjs')]);
const { start } = require(path.join(root, 'runtime/web/server.cjs')), { Client } = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web/heronwing'));
const APP = 'heronwing', T = n => APP + '.' + n;
// Text that must never appear on a page: internal ids, flight keys, field keys, data labels and empty values.
const INTERNAL = /booking-\d|ledger-\d|traveler-[a-z]|seg-\d|\d{4}-\d{2}-\d{2}\||[a-z]+_[a-z_]+|synthetic|provenance|derived|heronwing\.[a-z]|\bnull\b|undefined|NaN/;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CARD = { card_number: '4111 1111 1111 1111', card_expiry: '09/29', card_cvv: '123' };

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
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'heronwing-browser-')), checks = [], sequences = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); console.log('ok - ' + name); };
  const browser = await launch();
  let host, infra, other, step = 0;
  try {
    host = await start({ app: APP, registry: path.join(pkg, 'registry.json'), stateDir, run: 'browser-' + APP });
    infra = new Client(APP, 'infra', host.run, stateDir, 'heronwing-web-inspector', { registry: host.registry }); await infra.initialize();
    other = new Client(APP, 'agent', host.run, stateDir, 'heronwing-other', { registry: host.registry }); await other.initialize();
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
    const clean = async label => { const text = await page.locator('main').innerText(); const hit = text.match(INTERNAL); record(`${label}: no internal ids, field keys or data labels on the page${hit ? ' (found ' + hit[0] + ')' : ''}`, !hit); };
    const ev = async event => infra.call('env.apply_event', { expected_version: (await infra.call('env.snapshot')).version, event });
    const fareLink = (num, cabin) => page.locator(`article.flight-card[data-flight="${num}"]`).getByRole('link', { name: new RegExp('^' + esc(cabin) + ' on ' + esc(num) + ',') });
    const fillCard = async scope => { for (const [k, v] of Object.entries(CARD)) await page.locator(`${scope} input[name=${k}]`).fill(v); };
    const newBookings = (before, after) => after.bookings.filter(b => !before.bookings.some(x => x.id === b.id));

    // Home, favicon, logo, missing photograph.
    await page.goto(host.accessUrl); await settle();
    record('Home shows the search form with Atlanta to New York JFK', (await page.locator('#from').inputValue()) === 'ATL' && (await page.locator('#to').inputValue()) === 'JFK');
    record('Favicon is declared and served', (await page.locator('link[rel=icon]').getAttribute('href')) === '/favicon.svg' && (await page.request.get(host.url + '/favicon.svg')).status() === 200);
    record('Logo image loads', await page.locator('.logo img').evaluate(i => i.complete && i.naturalWidth > 0));
    record('Missing photograph is stated, not drawn', (await page.locator('.photo-gap').textContent()) === 'Photo not included');
    record('Every navigation entry is visible: Book, My Trips, Flight Status, Heronwing Miles', (await page.locator('nav[aria-label=Main] a').allInnerTexts()).join('|') === 'Book|My Trips|Flight Status|Heronwing Miles');
    await clean('Home');
    await shot('home');

    // 1. Search Dec 16 and book Main Cabin on HWA 2420 with travel credit plus card.
    await page.locator('#date').fill('2026-12-16');
    await page.getByRole('button', { name: 'Find Flights' }).click(); await settle();
    record('Search opens the results page for Dec 16', page.url().includes('#/results?') && page.url().includes('date=2026-12-16'));
    const card2420 = page.locator('article.flight-card[data-flight="HWA 2420"]');
    const text2420 = await card2420.innerText();
    record('HWA 2420 shows Main Cabin $144, Extra Legroom $219 and First Class $274, with miles prices', text2420.includes('$144') && text2420.includes('$219') && text2420.includes('$274') && text2420.includes('14,400 miles'));
    record('Results show the Lowest Fare and Nonstop tags', text2420.includes('Lowest Fare') && text2420.includes('Nonstop'));
    record('Results never show a data label', !/synthetic|derived|real data|crawl/i.test(await page.locator('main').innerText()));
    await clean('Results');
    await shot('results-dec-16');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(100);
    record('Results page is scrolled down before navigating', await page.evaluate(() => window.scrollY > 300));
    await fareLink('HWA 2420', 'Main Cabin').click(); await settle();
    record('Navigation scrolls to the top', await page.evaluate(() => window.scrollY === 0));
    record('Booking page shows the trip and the fare rule', (await page.locator('#trip-summary').innerText()).includes('Refundable as travel credit'));
    record('The account holder fills passenger 1', (await page.locator('input[name=p0_first]').inputValue()) === 'Sam' && (await page.locator('input[name=p0_last]').inputValue()) === 'Whitfield');
    record('Travel credit is preselected from the preferences and the card box is shown for the rest', await page.locator('input[name=payment][value=travel_credit]').isChecked() && await page.locator('#book-form .card-box').isVisible());
    // Typed text survives a visit to another page and Back.
    await page.locator('input[name=phone]').fill('470-555-0177');
    await page.getByRole('link', { name: 'My Trips', exact: true }).click(); await settle();
    await page.goBack(); await settle();
    record('Typed phone number is kept after opening My Trips and pressing Back', (await page.locator('input[name=phone]').inputValue()) === '470-555-0177');
    await fillCard('#book-form');
    await clean('Booking');
    await shot('booking');
    let before = await data();
    await page.getByRole('button', { name: 'Complete Purchase' }).dblclick(); await settle();
    let after = await data();
    let created = newBookings(before, after);
    record('Double press on Complete Purchase makes one booking', created.length === 1);
    const codeA = created[0].code;
    record('Travel credit $115.00 used and the card pays $29.00', created[0].travel_credit_used_cents === 11500 && created[0].card_charged_cents === 2900 && after.account.travel_credit_cents === 0);
    record('Confirmation page shows the confirmation number and a visible message', page.url().includes('#/confirmation') && (await page.locator('#confirmation').innerText()).includes(codeA) && (await status()).includes(codeA));
    seq('book with travel credit plus card', 'Home, credit seed', 'Search ATL to JFK Dec 16, choose Main Cabin on HWA 2420, keep travel credit, enter a card, double-click Complete Purchase', `Confirmation ${codeA}: $115.00 travel credit and $29.00 card`);
    await clean('Confirmation');
    await shot('confirmation');
    await page.reload(); await settle();
    record('Reload keeps the confirmation page', (await page.locator('#confirmation').innerText()).includes(codeA));
    await page.goBack(); await settle();
    record('Back returns to the booking page', page.url().includes('#/book'));
    await page.goForward(); await settle();
    record('Forward returns to the confirmation', page.url().includes('#/confirmation'));

    // 2. Sold-out cabin is shown, not offered.
    await go('#/results?trip=oneway&from=ATL&to=JFK&date=2026-12-10&adults=1&children=0');
    const so = page.locator('article.flight-card[data-flight="HWA 2420"] .fare-cell').nth(1);
    record('Extra Legroom on HWA 2420, Dec 10 shows Sold out with no link', (await so.innerText()).includes('Sold out') && await so.locator('a').count() === 0);
    seq('sold-out cabin', 'Results ATL to JFK Dec 10', 'Look for a link on Extra Legroom, HWA 2420', 'Shown as Sold out, no link');
    await shot('sold-out');

    // 3. Book with miles: Main Cabin on HWA 2378, Dec 16.
    await go('#/results?trip=oneway&from=ATL&to=JFK&date=2026-12-16&adults=1&children=0');
    await fareLink('HWA 2378', 'Main Cabin').click(); await settle();
    await page.locator('input[name=payment][value=miles]').check();
    record('Choosing miles hides the card box', !(await page.locator('#book-form .card-box').isVisible()));
    before = await data();
    await page.getByRole('button', { name: 'Complete Purchase' }).dblclick(); await settle();
    after = await data(); created = newBookings(before, after);
    record('Double press on a miles booking makes one booking for 14,400 miles', created.length === 1 && created[0].miles_used === 14400 && after.account.miles_balance === before.account.miles_balance - 14400);
    const codeB = created[0].code;
    seq('book with miles', 'Results ATL to JFK Dec 16', 'Main Cabin on HWA 2378, choose Heronwing Miles, double-click Complete Purchase', `Confirmation ${codeB}, 14,400 miles`);

    // 4. Insufficient miles: First Class on HWA 2420, Dec 17.
    await go('#/results?trip=oneway&from=ATL&to=JFK&date=2026-12-17&adults=1&children=0');
    await fareLink('HWA 2420', 'First Class').click(); await settle();
    await page.locator('input[name=payment][value=miles]').check();
    before = await data();
    await page.getByRole('button', { name: 'Complete Purchase' }).click(); await settle();
    after = await data();
    record('Too few miles: visible error and no change', (await status()).includes('Not enough Heronwing Miles') && await isError() && after.bookings.length === before.bookings.length && after.account.miles_balance === before.account.miles_balance);
    seq('insufficient miles', 'Booking page for First Class on HWA 2420, Dec 17', 'Choose Heronwing Miles, Complete Purchase', await status());
    await shot('insufficient-miles');

    // 5. Round trip by card: First Class Dec 14 HWA 2771 out, Dec 16 HWA 1480 back.
    await go('#/');
    await page.locator('#trip').selectOption('roundtrip');
    record('Round trip shows the return date', await page.locator('#ret').isVisible());
    await page.locator('#date').fill('2026-12-14'); await page.locator('#ret').fill('2026-12-16');
    await page.getByRole('button', { name: 'Find Flights' }).click(); await settle();
    record('Round trip starts with the departing flight', (await page.locator('.page-title').innerText()).includes('Select departing flight'));
    await fareLink('HWA 2771', 'First Class').click(); await settle();
    record('Then the return flight from JFK on Dec 16, with the departing choice shown', (await page.locator('.page-title').innerText()).includes('Select return flight: JFK to ATL') && (await page.locator('#chosen-out').innerText()).includes('HWA 2771'));
    await shot('results-return');
    await fareLink('HWA 1480', 'First Class').click(); await settle();
    await page.locator('input[name=payment][value=card]').check();
    await fillCard('#book-form');
    before = await data();
    await page.getByRole('button', { name: 'Complete Purchase' }).dblclick(); await settle();
    after = await data(); created = newBookings(before, after);
    record('Double press books one round trip for $781.00 by card', created.length === 1 && created[0].segments.length === 2 && created[0].card_charged_cents === 78100 && created[0].payment_method === 'card');
    const codeC = created[0].code;
    seq('search and book with card (round trip)', 'Home', 'Round Trip Dec 14 to Dec 16, First Class on HWA 2771 then HWA 1480, card, double-click Complete Purchase', `Confirmation ${codeC}, $781.00 card`);

    // 6. My Trips and lookup.
    await page.getByRole('link', { name: 'My Trips', exact: true }).click(); await settle();
    const upText = await page.locator('#upcoming').innerText();
    record('My Trips lists the three new trips as upcoming', [codeA, codeB, codeC].every(code => upText.includes(code)));
    record('Past trips list the 6 flown trips and the cancelled one', await page.locator('#past tbody tr').count() === 7);
    await page.locator('input[name=code]').fill(codeA.toLowerCase()); await page.locator('input[name=last]').fill('Nobody');
    await page.getByRole('button', { name: 'Find Trip' }).click(); await settle();
    record('Lookup with a wrong last name says so', (await page.locator('#lookup-result').innerText()).includes('No trip matches'));
    seq('find a trip (wrong last name)', 'My Trips', `Enter ${codeA} and Nobody, Find Trip`, 'No trip matches that confirmation number and last name.');
    await page.locator('input[name=last]').fill('Whitfield'); await page.getByRole('button', { name: 'Find Trip' }).dblclick(); await settle();
    record('Lookup with the right last name shows the trip', (await page.locator('#lookup-result').innerText()).includes(codeA));
    seq('find a trip', 'My Trips', `Enter ${codeA.toLowerCase()} and Whitfield, double-click Find Trip`, 'The trip ' + codeA);
    await clean('My Trips');
    await shot('my-trips');

    // 7. Change HWA 2420 to HWA 2380 on Dec 16: $80.00 more by card (double press).
    await go('#/trips/change?code=' + codeA);
    await fillCard('#change-card');
    await clean('Change');
    await shot('change');
    const changeBtn = page.getByRole('button', { name: /^Change to HWA 2380 at 11:30 am/ });
    before = await data();
    await changeBtn.dblclick(); await settle();
    after = await data();
    let a = after.bookings.find(b => b.code === codeA);
    record('Double press on Choose makes one change', a.changes.length === 1 && a.segments[0].flight_number === 'HWA 2380');
    record('The $80.00 difference is charged to the card, with a visible message', a.card_charged_cents === 2900 + 8000 && (await status()).includes('charged $80.00'));
    seq('change a flight with a fare difference', 'Change page for ' + codeA, 'Enter a card, double-click Choose on HWA 2380 11:30 am', '$80.00 charged to the card');

    // 8. Cancel Main Cabin: refund as travel credit (double press).
    await page.locator(`#upcoming .trip-card[data-code="${codeA}"]`).getByRole('link', { name: 'Cancel trip' }).click(); await settle();
    record('Refund preview for Main Cabin: $224.00 issued as travel credit', (await page.locator('#refund-credit-issued').innerText()).includes('$224.00') && await page.locator('#refund-card').count() === 0);
    await clean('Cancel');
    await shot('cancel-preview-main');
    before = await data();
    await page.getByRole('button', { name: 'Cancel this trip' }).dblclick(); await settle();
    after = await data(); a = after.bookings.find(b => b.code === codeA);
    record('Double press on Cancel this trip cancels once and issues $224.00 travel credit', a.status === 'cancelled' && a.refund.travel_credit_issued_cents === 22400 && after.account.travel_credit_cents === 22400 && after.ledger.filter(l => l.booking_code === codeA && l.kind === 'travel_credit_issued' && l.created_at === a.cancelled_at).length === 1);
    record('Cancellation message is visible', (await status()).includes('cancelled') && (await status()).includes('$224.00 issued as travel credit'));
    seq('cancel Main Cabin', 'Cancel page for ' + codeA, 'Double-click Cancel this trip', a.refund.summary);

    // 9. Cancel First Class: refund to the card.
    await go('#/trips/cancel?code=' + codeC);
    record('Refund preview for First Class: $781.00 back to the card', (await page.locator('#refund-card').innerText()).includes('$781.00'));
    await shot('cancel-preview-first');
    await page.getByRole('button', { name: 'Cancel this trip' }).dblclick(); await settle();
    after = await data(); const c = after.bookings.find(b => b.code === codeC);
    record('First Class trip cancelled once with $781.00 back to the card', c.status === 'cancelled' && c.refund.card_refund_cents === 78100 && after.ledger.filter(l => l.booking_code === codeC && l.kind === 'card_refund').length === 1);
    seq('cancel First Class', 'Cancel page for ' + codeC, 'Double-click Cancel this trip', c.refund.summary);

    // 10. Change of a cancelled trip is refused on the page.
    await go('#/trips/change?code=' + codeA);
    record('A cancelled trip cannot be changed and offers no Choose button', (await page.locator('#cannot').innerText()).includes('cancelled and cannot be changed') && await page.getByRole('button', { name: /^Change to/ }).count() === 0);
    seq('change a cancelled trip', 'Change page for ' + codeA + ' after cancelling', 'Look for a flight to choose', 'This trip is cancelled and cannot be changed.');

    // 11. Stale page: the booking page is loaded, then an MCP booking changes the account.
    await go('#/results?trip=oneway&from=ATL&to=JFK&date=2026-12-18&adults=1&children=0');
    await fareLink('HWA 2771', 'Main Cabin').click(); await settle();
    await page.locator('input[name=payment][value=card]').check();
    await page.locator('input[name=phone]').fill('470-555-0100');
    await fillCard('#book-form');
    const snap = await infra.call('env.snapshot');
    const mcp = await other.call(T('bookings.create'), { trip_type: 'oneway', outbound: { from_code: 'ATL', to_code: 'JFK', date: '2026-12-18', flight_number: 'HWA 2420', fare_product_id: 'main' }, return_leg: null, adults: 1, children: 0,
      passengers: [{ pax_type: 'adult', first_name: 'Sam', last_name: 'Whitfield', dob: '1979-03-03', gender: 'Male', loyalty_number: null }], contact_email: 'sam.whitfield@example.com', payment_method: 'card',
      card_number: '4000 0000 0000 0002', card_expiry: '10/28', card_cvv: '321', expected_version: snap.version, request_id: 'other-1' });
    assert.equal(mcp.status, 'committed');
    const count = (await data()).bookings.length;
    await page.getByRole('button', { name: 'Complete Purchase' }).click(); await settle();
    record('Stale page write is refused and explained', (await status()).includes('changed since it was loaded') && (await data()).bookings.length === count && await page.locator('[data-conflict]').count() === 1);
    await shot('stale-conflict');
    await page.locator('[data-conflict] button').click(); await settle();
    record('After Refresh the typed phone number and card number are still there', (await page.locator('input[name=phone]').inputValue()) === '470-555-0100' && (await page.locator('input[name=card_number]').inputValue()) === CARD.card_number && await page.locator('input[name=payment][value=card]').isChecked());
    await page.getByRole('button', { name: 'Complete Purchase' }).dblclick(); await settle();
    after = await data();
    record('After Refresh the booking goes through once', after.bookings.length === count + 1);
    const codeD = after.bookings.at(-1).code;
    await page.getByRole('link', { name: 'My Trips', exact: true }).click(); await settle();
    record('The booking made over MCP shows in My Trips', (await page.locator('#upcoming').innerText()).includes(mcp.booking.code));
    seq('book by card on a stale page', 'Booking page for Main Cabin on HWA 2771, Dec 18, loaded before an MCP booking', 'Choose card, Complete Purchase, Refresh, double-click Complete Purchase', `Refused with the conflict message, typed details kept, then booked once (${codeD})`);

    // 12. Events: a significant schedule change on the miles trip and an airline cancellation of HWA 2771 on Dec 18.
    assert.equal((await ev({ event_id: 'evt-web-1', at: '2026-12-01T10:00:00-05:00', operation: 'heronwing.flight.schedule_changed', payload: { flight_number: 'HWA 2378', service_date: '2026-12-16', new_depart_local: '21:10', new_arrive_local: '23:30' } })).status, 'committed');
    assert.equal((await ev({ event_id: 'evt-web-2', at: '2026-12-01T10:05:00-05:00', operation: 'heronwing.flight.cancelled', payload: { flight_number: 'HWA 2771', service_date: '2026-12-18', reason: 'weather' } })).status, 'committed');
    await page.reload(); await settle();
    const tripB = await page.locator(`.trip-card[data-code="${codeB}"]`).innerText();
    record('Schedule change shows on the trip with the new times and the free change notice', tripB.includes('9:10 pm to 11:30 pm (2h 20m') && tripB.includes('was 5:55 pm to 8:24 pm') && tripB.includes('significant change'));
    record('Airline cancellation shows on the trip', (await page.locator(`.trip-card[data-code="${codeD}"]`).innerText()).includes('Flight cancelled by Heronwing'));
    await clean('My Trips after events');
    await shot('trips-after-events');
    // Flight status after the schedule change.
    await page.getByRole('link', { name: 'Flight Status', exact: true }).click(); await settle();
    await page.locator('input[name=flight]').fill('2378'); await page.locator('input[name=date]').fill('2026-12-16');
    await page.getByRole('button', { name: 'Check Status' }).click(); await settle();
    const st = await page.locator('#status-result').innerText();
    record('Flight Status shows Schedule changed with the new and original times', st.includes('Schedule changed') && st.includes('9:10 pm') && st.includes('Originally 5:55 pm'));
    seq('flight status after a schedule change', 'Flight Status, after the HWA 2378 Dec 16 schedule change event', 'Enter 2378 and Dec 16, 2026, Check Status', 'Schedule changed: departs 9:10 pm, originally 5:55 pm');
    await clean('Flight Status');
    await shot('flight-status');
    await page.getByRole('link', { name: 'Route', exact: true }).click(); await settle();
    await page.locator('input[name=date]').fill('2026-12-18'); await page.getByRole('button', { name: 'Check Status' }).click(); await settle();
    record('Flight Status by route marks HWA 2771 on Dec 18 as Cancelled', (await page.locator('.status-card[data-flight="HWA 2771"]').innerText()).includes('Cancelled'));
    // Free change after the airline cancellation.
    await go('#/trips/change?code=' + codeD);
    record('Change page offers a free move after the airline cancellation', (await page.locator('#free-change').innerText()).includes('no charge') && await page.locator('#change-card').count() === 0);
    before = await data();
    await page.getByRole('button', { name: /^Change to HWA 8792 at 8:55 pm/ }).dblclick(); await settle();
    after = await data(); const d = after.bookings.find(b => b.code === codeD);
    record('Free move made once, nothing charged', d.changes.length === 1 && d.changes[0].free_change && d.card_charged_cents === before.bookings.find(b => b.code === codeD).card_charged_cents && d.segments[0].flight_number === 'HWA 8792');
    seq('free change after an airline cancellation', 'Change page for ' + codeD + ' after the HWA 2771 cancellation event', 'Double-click Choose on HWA 8792 8:55 pm', 'Moved at no charge');
    // Refund to the original form after the significant change on the miles trip.
    await go('#/trips/cancel?code=' + codeB);
    record('Significant change: the miles trip refunds its miles in full', (await page.locator('#refund-preview').innerText()).includes('significant schedule change') && (await page.locator('#refund-miles').innerText()).includes('14,400 miles'));

    // 13. Errors are readable and do not replace the page.
    await go('#/results?trip=oneway&from=ATL&to=JFK&date=20261-12-16&adults=1&children=0');
    record('A five-digit year gives a readable message and keeps the search form', (await page.locator('#search-problem').innerText()).includes('four-digit year') && await page.locator('#search-form').count() === 1);
    await go('#/trips/change?code=' + codeB);
    await page.locator('input[name=new_date]').fill('2027-01-10');
    await page.getByRole('button', { name: 'Show flights' }).click(); await settle();
    record('A date with no bookable flight says so', (await page.locator('#no-options').innerText()).includes('No other'));

    // 14. Account page.
    await page.getByRole('link', { name: 'Heronwing Miles', exact: true }).click(); await settle();
    const acct = await data();
    record('Account shows the miles and travel credit balances', (await page.locator('#miles-balance').innerText()).includes(acct.account.miles_balance.toLocaleString('en-US')) && (await page.locator('#credit-balance').innerText()).includes('$' + (acct.account.travel_credit_cents / 100).toFixed(2)));
    record('Account activity lists every ledger entry with plain labels', await page.locator('#ledger tbody tr').count() === acct.ledger.length);
    seq('account', 'Any page', 'Open Heronwing Miles', `${acct.account.miles_balance.toLocaleString('en-US')} miles, $${(acct.account.travel_credit_cents / 100).toFixed(2)} travel credit, ${acct.ledger.length} activity rows`);
    await clean('Account');
    await shot('account');

    // 15. Narrow screens: no sideways scroll; tables become stacked rows that wrap between words.
    await page.setViewportSize({ width: 390, height: 844 });
    for (const hash of ['#/', '#/results?trip=oneway&from=ATL&to=JFK&date=2026-12-16&adults=1&children=0', '#/trips', '#/status', '#/account', '#/trips/cancel?code=' + codeB]) {
      await go(hash);
      record(`Phone width ${hash.split('?')[0]}: no horizontal scroll`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    }
    await go('#/account');
    record('Table cells break only between words', await page.locator('#ledger td').first().evaluate(td => getComputedStyle(td).wordBreak === 'normal' && getComputedStyle(td).overflowWrap !== 'anywhere' && getComputedStyle(td).display === 'block'));
    await shot('account-phone');
    await go('#/results?trip=oneway&from=ATL&to=JFK&date=2026-12-16&adults=1&children=0');
    await shot('results-phone');
    record('No page errors', errors.length === 0);
    record('No request leaves the local Host', requests.every(u => u.startsWith(host.url)));
    record('The page never loads the dataset files', !requests.some(u => /snapshot\.json|history\.json|dataset\//.test(u)));
    const report = { app: APP, passed: true, viewport: '1440 x 900, phone 390 x 844', seed: 'fixtures/seed-credit.json at 2026-12-01T09:00:00-05:00', checks, sequences };
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(`PASS ${checks.length} browser checks; screenshots in ${path.relative(root, out) || out}`);
  } finally {
    await browser.close();
    await Promise.allSettled([infra?.close(), other?.close(), host?.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
main().catch(e => { console.error(e); process.exit(1); });
