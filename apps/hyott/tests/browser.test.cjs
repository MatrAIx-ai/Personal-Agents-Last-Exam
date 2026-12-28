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
  let host, infra, other, step = 0;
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
    record('Home shows the search panel and 80 destinations', (await page.locator('.dest-list li').count()) === 80);
    record('Signed-in member line shows the generated account', (await page.locator('.member-line').innerText()).includes('Marcus Bell'));
    await shot('home');
    await page.getByLabel('Destination city').selectOption('chicago');
    await page.getByLabel('Check-in date').fill('2027-01-13');
    await page.getByRole('button', { name: 'Search' }).click(); await settle();
    record('Search opens Chicago results for Jan 13, 2027', page.url().includes('#/results?city=chicago&check_in=2027-01-13') && (await page.locator('.result').count()) === 9);
    const usualRow = page.locator(`.result[data-property-id="${USUAL}"]`);
    record('The usual hotel shows its recorded rate and points', (await usualRow.innerText()).includes('$113') && (await usualRow.innerText()).includes('4,500 pts'));
    record('No hotel photograph is shown; image slots say so', (await page.locator('.photo.none').first().innerText()).includes('Photo not included') && (await page.locator('img').count()) === 1);
    seq('search', 'Home', 'Destination Chicago, check-in Jan 13, 2027, Search', `${await page.locator('.result').count()} results`);
    await shot('results-chicago');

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

    await page.setViewportSize({ width: 390, height: 844 }); await go('#/results?city=chicago&check_in=2027-01-13');
    record('Phone width has no horizontal scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('results-phone');
    record('No page errors', errors.length === 0);
    record('No request leaves the local Host', requests.every(u => u.startsWith(host.url)));
    record('The page never loads the dataset files', !requests.some(u => /rates\.json|hotels\.json|dataset\//.test(u)));
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ app: 'hyott', passed: true, checks, sequences }, null, 2));
    console.log(`PASS ${checks.length} browser checks; screenshots in ${out}`);
  } finally {
    await browser.close();
    await Promise.allSettled([infra?.close(), other?.close(), host?.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
main().catch(e => { console.error(e); process.exit(1); });
