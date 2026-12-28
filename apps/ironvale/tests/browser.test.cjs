'use strict';
// Browser acceptance for the Ironvale Rail pages on the shared Web Host. From the repository root:
//   node apps/ironvale/tests/browser.test.cjs
// Needs the full checkout and Playwright. Uses Playwright's Chromium, else a local Chrome (PALE_CHROME, or
// /usr/bin/google-chrome, chromium, chromium-browser). Real clicks and form entry; every write is then checked in
// App state through a separate Infra MCP connection. Every write control is double-clicked and must change state
// once. Screenshots and a JSON report go to .artifacts/web/ironvale/ (PALE_WEB_REPORT_DIR overrides).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }
let chromium;
try { ({ chromium } = require(require.resolve('playwright', { paths: [root] }))); } catch { try { ({ chromium } = require('playwright')); } catch { console.log('SKIP: run `npm ci` first (Playwright)'); process.exit(0); } }
spawnSync(process.execPath, [path.join(pkg, 'scripts/build-history.cjs')]);
const { start } = require(path.join(root, 'runtime/web/server.cjs')), { Client } = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web/ironvale'));
const APP = 'ironvale', T = n => APP + '.' + n;
// Text that must never appear on a page: internal ids, train keys, field keys and data labels.
const INTERNAL = /booking-\d|ledger-\d|traveler-[a-z]|\d{4}-\d{2}-\d{2}\.\d+\.\d+|[a-z]+_[a-z_]+|synthetic|provenance|derived|ironvale\.[a-z]/;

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
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ironvale-browser-')), checks = [], sequences = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); console.log('ok - ' + name); };
  const browser = await launch();
  let host, infra, other, step = 0;
  try {
    host = await start({ app: APP, registry: path.join(pkg, 'registry.json'), stateDir, run: 'browser-' + APP });
    infra = new Client(APP, 'infra', host.run, stateDir, 'ironvale-web-inspector', { registry: host.registry }); await infra.initialize();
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
    const seq = (workflow, startAt, action, result) => sequences.push({ workflow, start: startAt, action, result });
    const go = async hash => { await page.goto(host.url + '/' + hash); await settle(); };
    const clean = async label => { const text = await page.locator('main').innerText(); const hit = text.match(INTERNAL); record(`${label}: no internal ids or field keys on the page`, !hit); };
    const ev = async event => infra.call('env.apply_event', { expected_version: (await infra.call('env.snapshot')).version, event });

    // Home and favicon.
    await page.goto(host.accessUrl); await settle();
    record('Home shows the search form with New York Penn Station to Washington Union Station', (await page.locator('#from').inputValue()) === 'NYP' && (await page.locator('#to').inputValue()) === 'WAS');
    record('Favicon is declared and served', (await page.locator('link[rel=icon]').getAttribute('href')) === '/favicon.svg' && (await page.request.get(host.url + '/favicon.svg')).status() === 200);
    record('Logo image loads', await page.locator('.logo img').evaluate(i => i.complete && i.naturalWidth > 0));
    record('Missing photograph is stated, not drawn', (await page.locator('.photo-gap').textContent()) === 'Photo not included');
    await clean('Home');
    await shot('home');

    // Search Dec 18 and pick train 2103 Business.
    await page.locator('#date').fill('2026-12-18');
    await page.getByRole('button', { name: 'Find Trains' }).click(); await settle();
    record('Search opens the results page', page.url().includes('#/results?') && page.url().includes('date=2026-12-18'));
    const row2103 = page.locator('tr.train-row[data-train="2103"]');
    record('Train 2103 shows Business at $78 and 2,808 points', (await row2103.innerText()).includes('$78') && (await row2103.innerText()).includes('2,808 pts'));
    record('Results never show a data label', !/synthetic|derived|real data/i.test(await page.locator('main').innerText()));
    await clean('Results');
    await shot('results-dec-18');
    // Scroll to the bottom, then navigate: the new page starts at the top.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await page.waitForTimeout(100);
    record('Results page is scrolled down before navigating', await page.evaluate(() => window.scrollY > 300));
    await row2103.getByRole('link', { name: /^Business on train 2103/ }).click(); await settle();
    record('Navigation scrolls to the top', await page.evaluate(() => window.scrollY === 0));
    record('Checkout shows the trip and the fare rule', (await page.locator('#trip-summary').innerText()).includes('Refundable to the original form of payment'));
    record('The account holder fills passenger 1', (await page.locator('input[name=passenger]').first().inputValue()) === 'Jordan Avery');
    record('eVoucher is preselected from the preferences (eVoucher before card)', await page.locator('input[name=payment][value=evoucher]').isChecked());
    await clean('Checkout');
    await shot('checkout');
    const before = await data();
    await page.getByRole('button', { name: 'Book trip' }).dblclick(); await settle();
    let after = await data();
    const created = after.bookings.filter(b => !before.bookings.some(x => x.id === b.id));
    record('Double press on Book trip makes one booking', created.length === 1);
    const code = created[0].code;
    record('Booking paid by eVoucher: $78.00 taken from the balance', after.account.evoucher_cents === before.account.evoucher_cents - 7800 && created[0].payment_method === 'evoucher');
    record('Confirmation page shows the reservation number and a visible message', page.url().includes('#/confirmation') && (await page.locator('#confirmation').innerText()).includes(code) && (await status()).includes(code));
    seq('book the usual train', 'Home, commuter seed', 'Search Dec 18, choose Business on 2103, keep eVoucher, double-click Book trip', 'Reservation ' + code + ', eVoucher $78.00');
    await clean('Confirmation');
    await shot('confirmation');

    // Reload, back and forward keep the page.
    await page.reload(); await settle();
    record('Reload keeps the confirmation page', (await page.locator('#confirmation').innerText()).includes(code));
    await page.goBack(); await settle();
    record('Back returns to checkout', page.url().includes('#/checkout'));
    await page.goForward(); await settle();
    record('Forward returns to the confirmation', page.url().includes('#/confirmation'));

    // My Trips and lookup.
    await page.getByRole('link', { name: 'My Trips', exact: true }).click(); await settle();
    record('My Trips lists the new trip as upcoming', (await page.locator('#upcoming').innerText()).includes(code));
    record('Past trips include the 45 travelled trips and the cancelled one', await page.locator('#past tbody tr').count() === 46);
    await page.reload(); await settle();
    record('Reload on My Trips keeps the page', page.url().includes('#/trips') && await page.locator('#upcoming').count() === 1);
    await page.locator('input[name=code]').fill(code.toLowerCase()); await page.locator('input[name=last]').fill('Nobody');
    await page.getByRole('button', { name: 'Find Trip' }).click(); await settle();
    record('Lookup with a wrong last name says so', (await page.locator('#lookup-result').innerText()).includes('No reservation matches'));
    await page.locator('input[name=last]').fill('Avery'); await page.getByRole('button', { name: 'Find Trip' }).dblclick(); await settle();
    record('Lookup with the right last name shows the trip', (await page.locator('#lookup-result').innerText()).includes(code));
    seq('find a reservation (wrong last name)', 'My Trips', 'Enter the code and Nobody', 'No reservation matches that reservation number and last name.');
    seq('find a reservation', 'My Trips', 'Enter the code and Avery, double-click Find Trip', 'The trip ' + code);
    await clean('My Trips');
    await shot('my-trips');

    // Change to the cheaper 5:10 AM train (double press).
    await page.locator(`.trip-card[data-code="${code}"]`).first().getByRole('link', { name: 'Change trip' }).click(); await settle();
    const changeBtn = page.getByRole('button', { name: /Change to Business on train 2101 at 5:10 AM/ });
    await clean('Change');
    await shot('change');
    await changeBtn.dblclick(); await settle();
    after = await data();
    let mine = after.bookings.find(b => b.code === code);
    record('Double press on Choose makes one change', mine.changes.length === 1 && mine.legs[0].train_number === 2101);
    record('The $16.00 difference goes back to the eVoucher with a visible message', after.account.evoucher_cents === before.account.evoucher_cents - 6200 && (await status()).includes('$16.00 returned'));
    seq('change train', 'Change page for ' + code, 'Double-click Choose on Business 2101 5:10 AM', '$16.00 returned to the eVoucher');

    // Cancel with the refund preview (double press).
    await page.locator(`#upcoming .trip-card[data-code="${code}"]`).getByRole('link', { name: 'Cancel trip' }).click(); await settle();
    const previewText = await page.locator('#refund-preview').innerText();
    record('Refund preview shows the eVoucher refund', previewText.includes('Back to your eVoucher balance') && previewText.includes('$62.00'));
    await clean('Cancel');
    await shot('cancel-preview');
    const ledgerBefore = (await data()).ledger.length;
    await page.getByRole('button', { name: 'Cancel this trip' }).dblclick(); await settle();
    after = await data();
    mine = after.bookings.find(b => b.code === code);
    record('Double press on Cancel this trip cancels once', mine.status === 'cancelled' && after.ledger.length === ledgerBefore + 2);
    record('Applied refund equals the preview', mine.refund.evoucher_refunded_cents === 6200 && after.account.evoucher_cents === before.account.evoucher_cents);
    record('Cancellation message is visible', (await status()).includes('cancelled') && (await status()).includes('$62.00'));
    seq('cancel', 'Cancel page for ' + code, 'Double-click Cancel this trip', mine.refund.summary);

    // Insufficient points: Private Rooms on the 6:03 AM Multiple Trains row, paid with points.
    await go('#/results?from=NYP&to=WAS&date=2026-12-18&adults=1&children=0');
    await page.locator('tr.train-row[data-train="0"]').first().getByRole('link', { name: /^Private Rooms/ }).click(); await settle();
    await page.locator('input[name=payment][value=points]').check();
    const pointsBefore = (await data()).account.points_balance;
    await page.getByRole('button', { name: 'Book trip' }).click(); await settle();
    record('Too few points: visible error and no change', (await status()).includes('Not enough Ironvale Rewards points') && (await page.locator('#status').getAttribute('data-error')) === 'true' && (await data()).account.points_balance === pointsBefore);
    seq('insufficient points', 'Checkout for Private Rooms on the 6:03 AM Multiple Trains, Dec 18', 'Choose points, Book trip', await status());
    await shot('insufficient-points');
    // A points booking that the balance covers: Coach on train 111, Dec 18.
    await go('#/results?from=NYP&to=WAS&date=2026-12-18&adults=1&children=0');
    await page.locator('tr.train-row[data-train="111"]').getByRole('link', { name: /^Coach/ }).click(); await settle();
    await page.locator('input[name=payment][value=points]').check();
    const pBefore = await data();
    await page.getByRole('button', { name: 'Book trip' }).dblclick(); await settle();
    const pAfter = await data(), pNew = pAfter.bookings.filter(b => !pBefore.bookings.some(x => x.id === b.id));
    record('Double press on a points booking makes one booking for 2,952 points', pNew.length === 1 && pAfter.account.points_balance === pBefore.account.points_balance - 2952 && page.url().includes('#/confirmation'));
    seq('book with points', 'Results Dec 18', 'Coach on train 111, choose points, double-click Book trip', 'Reservation ' + pNew[0].code + ', 2,952 points');
    // Sold out is shown, not offered.
    await go('#/results?from=NYP&to=WAS&date=2026-12-06&adults=1&children=0');
    record('Sold-out fares are shown as Sold out with no link', await page.locator('td.fare .sold').count() > 0 && await page.locator('td.fare:has(.sold) a').count() === 0);
    seq('sold-out fare', 'Results Dec 6', 'Look for a link on a sold-out fare', 'Shown as Sold out, no link');
    // A date without trains.
    await go('#/results?from=NYP&to=WAS&date=2026-12-03&adults=1&children=0');
    record('A date without trains says so', (await page.locator('#no-trains').innerText()).includes('No trains found'));

    // An independent MCP change shows in the GUI, and a stale page is refused.
    await go('#/');
    await page.locator('#date').fill('2026-12-23'); await page.getByRole('button', { name: 'Find Trains' }).click(); await settle();
    await page.locator('tr.train-row[data-train="111"]').getByRole('link', { name: /^Coach/ }).click(); await settle();
    await page.locator('input[name=payment][value=card]').check();
    await page.locator('input[name=card]').fill('4111 1111 1111 1111');
    other = new Client(APP, 'agent', host.run, stateDir, 'ironvale-other', { registry: host.registry }); await other.initialize();
    const t2105 = (await other.call(T('trains.search'), { from: 'NYP', to: 'WAS', date: '2026-12-23' })).trains.find(t => t.train_number === 2105);
    const snap = await infra.call('env.snapshot');
    const mcp = await other.call(T('bookings.create'), { train_key: t2105.train_key, fare_id: 'business', adults: 1, children: 0, passenger_names: ['Jordan Avery'], contact_email: 'jordan.avery@example.com', payment_method: 'card', card_number: '4000000000000002', expected_version: snap.version, request_id: 'other-1' });
    assert.equal(mcp.status, 'committed');
    const count = (await data()).bookings.length;
    await page.getByRole('button', { name: 'Book trip' }).click(); await settle();
    record('Stale page write is refused and explained', (await status()).includes('changed since it was loaded') && (await data()).bookings.length === count && await page.locator('[data-conflict]').count() === 1);
    await shot('stale-conflict');
    await page.locator('[data-conflict] button').click(); await settle();
    await page.locator('input[name=payment][value=card]').check(); await page.locator('input[name=card]').fill('4111 1111 1111 1111');
    await page.getByRole('button', { name: 'Book trip' }).dblclick(); await settle();
    record('After refresh the booking goes through once', (await data()).bookings.length === count + 1);
    await page.getByRole('link', { name: 'My Trips', exact: true }).click(); await settle();
    record('The booking made over MCP shows in My Trips', (await page.locator('#upcoming').innerText()).includes(mcp.booking.code));
    seq('book by card on a stale page', 'Checkout for 111 Coach, Dec 23, loaded before an MCP booking', 'Choose card, Book trip, Refresh, double-click Book trip', 'Refused with the conflict message, then booked once by card');

    // Operator events reach the trips on the page.
    const t111 = (await data()).bookings.find(b => b.status === 'confirmed' && b.legs[0].train_number === 111 && b.depart_date === '2026-12-23');
    assert.equal((await ev({ event_id: 'evt-web-1', at: '2026-12-02T08:00:00-05:00', operation: 'ironvale.train.cancelled', payload: { train_number: 111, service_date: '2026-12-23', reason: 'operator' } })).status, 'committed');
    assert.equal((await ev({ event_id: 'evt-web-2', at: '2026-12-02T08:05:00-05:00', operation: 'ironvale.train.delayed', payload: { train_number: 2105, service_date: '2026-12-23', delay_minutes: 20, estimated_departure: '07:15', estimated_arrival: '10:10', reason: 'equipment' } })).status, 'committed');
    await page.reload(); await settle();
    record('Operator cancellation shows on the trip', (await page.locator(`.trip-card[data-code="${t111.code}"]`).innerText()).includes('Train cancelled by Ironvale Rail'));
    record('Delay shows with the new times', (await page.locator(`.trip-card[data-code="${mcp.booking.code}"]`).innerText()).includes('Delayed 20 min: departs 7:15 AM, arrives 10:10 AM'));
    await clean('My Trips after events');
    await shot('trips-after-events');
    await page.locator(`.trip-card[data-code="${t111.code}"]`).getByRole('link', { name: 'Cancel trip' }).click(); await settle();
    record('Operator-cancelled Coach trip refunds to the card', (await page.locator('#refund-preview').innerText()).includes('Back to your card'));
    await page.getByRole('button', { name: 'Cancel this trip' }).dblclick(); await settle();
    const refunded = (await data()).bookings.find(b => b.code === t111.code);
    record('Card refund applied once', refunded.status === 'cancelled' && refunded.refund.card_refund_cents === refunded.total_cents && refunded.refund.operator_cancelled);
    seq('operator cancellation', 'My Trips after the train 111 cancellation event', 'Cancel trip, double-click Cancel this trip', refunded.refund.summary);

    // Account page.
    await page.getByRole('link', { name: 'Ironvale Rewards', exact: true }).click(); await settle();
    const acct = await data();
    record('Account shows the points and eVoucher balances', (await page.locator('#points-balance').innerText()).includes(acct.account.points_balance.toLocaleString('en-US')) && (await page.locator('#evoucher-balance').innerText()).includes('$' + (acct.account.evoucher_cents / 100).toFixed(2)));
    record('Account activity lists every ledger entry with plain labels', await page.locator('#ledger tbody tr').count() === acct.ledger.length);
    seq('account', 'Any page', 'Open Ironvale Rewards', `${acct.account.points_balance.toLocaleString('en-US')} points, $${(acct.account.evoucher_cents / 100).toFixed(2)} eVoucher, ${acct.ledger.length} activity rows`);
    await clean('Account');
    await shot('account');

    // Narrow screens: no sideways scroll, tables become word-safe stacked rows.
    await page.setViewportSize({ width: 390, height: 844 });
    for (const hash of ['#/', '#/results?from=NYP&to=WAS&date=2026-12-18&adults=1&children=0', '#/trips', '#/account']) {
      await go(hash);
      record(`Phone width ${hash.split('?')[0]}: no horizontal scroll`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    }
    record('Table cells break only between words', await page.locator('#ledger td').first().evaluate(td => getComputedStyle(td).wordBreak === 'normal' && getComputedStyle(td).display === 'block'));
    await shot('account-phone');
    await go('#/results?from=NYP&to=WAS&date=2026-12-18&adults=1&children=0');
    await shot('results-phone');
    record('No page errors', errors.length === 0);
    record('No request leaves the local Host', requests.every(u => u.startsWith(host.url)));
    record('The page never loads the dataset files', !requests.some(u => /snapshot\.json|history\.json|dataset\//.test(u)));
    const report = { app: APP, passed: true, checks, sequences };
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log(`PASS ${checks.length} browser checks; screenshots in ${out}`);
  } finally {
    await browser.close();
    await Promise.allSettled([infra?.close(), other?.close(), host?.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
main().catch(e => { console.error(e); process.exit(1); });
