'use strict';
// Browser acceptance for the National Airspace Monitor pages on the shared Web Host. From the repository root:
//   node apps/national-airspace-monitor/tests/browser.test.cjs
// Needs the full checkout and Playwright. Uses Playwright's Chromium, else a local Chrome (PALE_CHROME, or
// /usr/bin/google-chrome, chromium, chromium-browser). Real clicks and form entry; every write is then checked in the
// App state through a separate Infra MCP connection. Screenshots and a JSON report go to
// .artifacts/web/national-airspace-monitor/ (PALE_WEB_REPORT_DIR overrides).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }
let chromium;
try { ({ chromium } = require(require.resolve('playwright', { paths: [root] }))); } catch { try { ({ chromium } = require('playwright')); } catch { console.log('SKIP: run `npm ci` first (Playwright)'); process.exit(0); } }
const { start } = require(path.join(root, 'runtime/web/server.cjs')), { Client } = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web/national-airspace-monitor'));
const APP = 'national-airspace-monitor', T = n => APP + '.' + n, ME = 'nam-traveler-lena';
// The basemap extent (see gui/README.md): longitude -125 to -66, latitude 37 +/- 1231 * 59 / 2048 / 2.
const HALF = 1231 * 59 / 2048 / 2, NORTH = 37 + HALF, SOUTH = 37 - HALF;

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
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nam-browser-')), checks = [], sequences = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); console.log('ok - ' + name); };
  const browser = await launch();
  let host, infra, other, step = 0;
  try {
    host = await start({ app: APP, registry: path.join(pkg, 'registry.json'), stateDir, run: 'browser-' + APP });
    infra = new Client(APP, 'infra', host.run, stateDir, 'nam-web-inspector', { registry: host.registry }); await infra.initialize();
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const me = async () => (await data()).travelers.find(t => t.account_id === ME);
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [], requests = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', r => requests.push(r.url()));
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const settle = async () => { await page.waitForTimeout(150); await idle(); };
    const shot = name => page.screenshot({ path: path.join(out, `${String(++step).padStart(2, '0')}-${name}.png`), fullPage: false });
    const status = () => page.locator('#status').textContent();
    const seq = (workflow, start, action, result) => sequences.push({ workflow, start, action, result });
    const go = async hash => { await page.goto(host.url + '/' + hash); await settle(); };
    const ev = async event => infra.call('env.apply_event', { expected_version: (await infra.call('env.snapshot')).version, event });

    // National status: the USGS basemap from the package, the credit line, and airports placed by coordinates.
    await page.goto(host.accessUrl); await settle();
    record('Basemap image loads from the package', await page.locator('img.basemap').evaluate(i => i.complete && i.naturalWidth === 2048 && i.naturalHeight === 1231 && new URL(i.src).pathname === '/usgs-basemap-conus.png'));
    record('Basemap credit line is shown', (await page.locator('#map-credit').textContent()).startsWith('Basemap: USGS National Map (USGSTopo), U.S. Geological Survey'));
    const den = JSON.parse(fs.readFileSync(path.join(pkg, 'dataset/corpus.json'), 'utf8')).airports.find(a => a.code === 'DEN');
    const pos = await page.locator('.marker[data-airport=DEN]').evaluate(m => [parseFloat(m.style.left), parseFloat(m.style.top)]);
    record('DEN marker is placed by its catalog coordinates', Math.abs(pos[0] - (den.lon + 125) / 59 * 100) < 0.01 && Math.abs(pos[1] - (NORTH - den.lat) / (NORTH - SOUTH) * 100) < 0.01);
    record('Active airports are marked by their event kind', await page.locator('.marker.active.kind-ground_stop[data-airport=DEN]').count() === 1);
    record('Airports off the map are listed, not placed', (await page.locator('#off-map').innerText()).includes('HNL') && (await page.locator('#off-map').innerText()).includes('SFA') && await page.locator('.marker[data-airport=HNL], .marker[data-airport=SFA]').count() === 0);
    record('Last updated time is shown', (await page.locator('#last-updated').textContent()).includes('2026-12-06 17:21Z'));
    await shot('national-status');
    // Type filter through the form.
    for (const k of ['ground_stop', 'ground_delay_program', 'airspace_flow_program', 'delay', 'deicing']) await page.locator(`input[name=types][value=${k}]`).uncheck();
    await page.getByRole('button', { name: 'Apply' }).click(); await settle();
    record('Type filter keeps only closures', page.url().includes('types=closure') && await page.locator('#status-list .event-row').count() === await page.locator('#status-list .event-row.kind-closure').count() && await page.locator('#status-list .event-row').count() > 0);
    record('Closure rows show the scope and the verbatim reason', (await page.locator('[data-event-id="cl-ewr-20261206-2"]').first().innerText()).includes('General aviation only') && (await page.locator('[data-event-id="cl-ewr-20261206-2"] .verbatim').first().textContent()) === 'Closed TO TRANSIENT GA ACFT EXC 24HRS PPR 973-624-1660');
    seq('filter by type', 'National status', 'Untick all types except Closure, Apply', (await page.locator('#status-list .event-row').count()) + ' closure rows');
    await shot('closures-only');

    // Marker to airport page, then an advisory from that page.
    await go('#/');
    await page.locator('.marker[data-airport=DEN]').click(); await settle();
    record('Marker opens the airport page', page.url().endsWith('#/airports/DEN') && (await page.locator('.page-title').textContent()).startsWith('DEN'));
    await shot('airport-den');
    await page.locator('#airport-advisories a', { hasText: 'GROUND STOP' }).first().click(); await settle();
    record('Advisory opens from the airport page with its verbatim text', page.url().includes('#/advisories/nam-adv-') && (await page.locator('#advisory-text').textContent()).length > 50);
    seq('open an advisory from an airport', 'DEN airport page', 'Click the ground stop advisory', page.url().split('#')[1]);
    await shot('advisory');
    await page.goBack(); await settle();
    record('Back returns to the airport page', page.url().endsWith('#/airports/DEN'));

    // Follow and unfollow.
    await page.locator('[data-action="follows.add"]').click(); await settle();
    record('Follow writes through MCP', (await me()).follows.some(f => f.airport === 'DEN') && await page.locator('[data-action="follows.remove"]').isVisible());
    await page.reload(); await settle();
    record('Reload restores the airport page with its follow state', page.url().endsWith('#/airports/DEN') && await page.locator('[data-action="follows.remove"]').isVisible());
    await page.getByRole('link', { name: 'Followed airports', exact: true }).click(); await settle();
    await page.locator('[data-follow=DEN] [data-action="follows.remove"]').click(); await settle();
    record('Unfollow from the list writes through MCP', !(await me()).follows.some(f => f.airport === 'DEN') && await page.locator('[data-follow=DEN]').count() === 0);
    seq('follow and unfollow', 'DEN airport page', 'Follow this airport; reload; Followed airports, Unfollow', 'follow added then removed');
    await page.getByLabel('Airport code to follow').fill('XYZ'); await page.getByRole('button', { name: 'Follow', exact: true }).click(); await settle();
    record('Following an unknown airport is refused and explained', (await page.locator('#status[data-error=true]').count()) === 1 && (await status()).includes('XYZ'));
    seq('follow an unknown airport (error path)', 'Followed airports', 'Follow XYZ', await status());

    // Search by airport and date.
    await page.getByRole('link', { name: 'Search', exact: true }).click(); await settle();
    await page.getByLabel('Airport code').fill('ewr'); await page.getByLabel('From date (UTC)').fill('2026-12-01'); await page.getByLabel('To date (UTC)').fill('2026-12-06');
    await page.getByRole('button', { name: 'Search', exact: true }).click(); await settle();
    const found = await page.locator('#event-results .event-row').count();
    record('Search by airport and date lists the events', page.url().includes('airport=EWR') && page.url().includes('from=2026-12-01') && found > 0 && (await page.locator('#event-results .event-row').allInnerTexts()).every(t => t.startsWith('EWR')));
    seq('search by airport and date', 'Search', 'EWR, 2026-12-01 to 2026-12-06', found + ' events');
    await shot('search');

    // Trip create, invalid input, edit, delete.
    await page.getByRole('link', { name: 'Saved trips', exact: true }).click(); await settle();
    await page.getByRole('link', { name: 'Add a trip' }).click(); await settle();
    const leg = page.locator('.leg-row').first();
    await page.getByLabel('Trip name').fill('Denver ski weekend');
    await leg.getByLabel('From').fill('EWR'); await leg.getByLabel('To').fill('DEN');
    await leg.getByLabel('Departure date').fill('2026-12-06'); await leg.getByLabel('Departure time (local)').fill('08:00');
    await leg.getByLabel('Arrival date').fill('2026-12-06'); await leg.getByLabel('Arrival time (local)').fill('05:30');
    await page.getByRole('button', { name: 'Save trip' }).click(); await settle();
    const before = (await me()).trips.length;
    record('A leg arriving before it departs is refused and explained', (await status()).includes('arrival is not after the departure') && page.url().endsWith('#/account/trips/new'));
    seq('invalid trip (error path)', 'Add a trip', 'EWR 08:00 to DEN 05:30 same day, Save trip', await status());
    await leg.getByLabel('Arrival time (local)').fill('10:10');
    await page.getByRole('button', { name: 'Save trip' }).click(); await settle();
    const made = (await me()).trips.at(-1);
    record('Trip create writes through MCP with local offsets', (await me()).trips.length === before + 1 && made.name === 'Denver ski weekend' && made.legs[0].depart === '2026-12-06T08:00:00-05:00' && made.legs[0].arrive === '2026-12-06T10:10:00-07:00');
    record('The new trip page shows the DEN ground stop on arrival', page.url().endsWith('#/account/trips/' + made.trip_id) && (await page.locator('.leg .matches').innerText()).includes('Ground stop at DEN'));
    seq('create a trip', 'Saved trips, Add a trip', 'EWR to DEN, Dec 6 08:00 to 10:10, Save trip', made.trip_id + ' with ' + (await page.locator('.leg .matches li').count()) + ' matching events');
    await shot('trip-created');
    await page.getByRole('link', { name: 'Edit trip' }).click(); await settle();
    await page.getByLabel('Trip name').fill('Denver ski weekend (moved)');
    await page.locator('.leg-row').first().getByLabel('Departure date').fill('2026-12-20'); await page.locator('.leg-row').first().getByLabel('Arrival date').fill('2026-12-20');
    await page.getByRole('button', { name: 'Add another leg' }).click();
    const back = page.locator('.leg-row').nth(1);
    await back.getByLabel('From').fill('DEN'); await back.getByLabel('To').fill('EWR');
    await back.getByLabel('Departure date').fill('2026-12-23'); await back.getByLabel('Departure time (local)').fill('08:00');
    await back.getByLabel('Arrival date').fill('2026-12-23'); await back.getByLabel('Arrival time (local)').fill('13:45');
    await page.getByRole('button', { name: 'Save trip' }).click(); await settle();
    const edited = (await me()).trips.find(t => t.trip_id === made.trip_id);
    record('Trip edit writes through MCP', edited.name === 'Denver ski weekend (moved)' && edited.legs.length === 2 && edited.legs[0].depart === '2026-12-20T08:00:00-05:00' && edited.legs[1].depart === '2026-12-23T08:00:00-07:00');
    seq('edit a trip', 'Trip page, Edit trip', 'Rename, move to Dec 20, add DEN to EWR leg, Save trip', edited.legs.length + ' legs');
    await page.locator('[data-action="trips.delete"]').click(); await settle();
    record('Trip delete writes through MCP and returns to the list', !(await me()).trips.some(t => t.trip_id === made.trip_id) && page.url().endsWith('#/account/trips'));
    seq('delete a trip', 'Trip page', 'Delete trip', 'trip removed');

    // Preferences.
    await go('#/account/preferences');
    await page.getByLabel('Deicing').uncheck(); await page.getByLabel('Minimum delay in minutes').fill('45');
    await page.getByRole('button', { name: 'Save preferences' }).click(); await settle();
    const prefs = (await me()).preferences;
    record('Preferences write through MCP', !prefs.event_types.includes('deicing') && prefs.min_delay_min === 45);
    await page.getByLabel('Minimum delay in minutes').fill('900');
    await page.getByRole('button', { name: 'Save preferences' }).click(); await settle();
    record('An out of range threshold is refused and explained', (await status()).includes('0 to 600') && (await me()).preferences.min_delay_min === 45);
    seq('preferences', 'Alert preferences', 'Untick Deicing, threshold 45, Save; then 900', 'saved; 900 refused: ' + await status());

    // A scenario event issues a ground stop at EWR (followed); the alert shows and is acknowledged.
    assert.equal((await ev(JSON.parse(fs.readFileSync(path.join(pkg, 'examples/scenario.json'), 'utf8')))).status, 'committed');
    await page.locator('.nm-mast a', { hasText: 'Alerts' }).click(); await settle();
    const fresh = page.locator('.alert-row:not(.read)').first();
    record('The scenario ground stop creates a visible alert', (await fresh.innerText()).includes('Ground stop at EWR'));
    await shot('alerts');
    const id = await fresh.getAttribute('data-alert-id');
    await fresh.locator('[data-action="alerts.acknowledge"]').click(); await settle();
    record('Acknowledge writes through MCP', !!(await me()).alerts.find(a => a.alert_id === id).acknowledged_at && (await page.locator(`[data-alert-id="${id}"]`).getAttribute('class')).includes('read'));
    seq('acknowledge an alert', 'Alert history after the EWR ground stop event', 'Acknowledge', id + ' acknowledged');
    await go('#/');
    record('The run event shows on the map and list', await page.locator('.marker.kind-ground_stop[data-airport=EWR]').count() === 1 && await page.locator('#status-list [data-event-id="gs-ewr-20261206-1"]').count() === 1);

    // Stale form: another client changes the account; the page reports the conflict instead of overwriting.
    await go('#/airports/BOS');
    other = new Client(APP, 'agent', host.run, stateDir, 'nam-other', { registry: host.registry }); await other.initialize();
    const snap = await infra.call('env.snapshot');
    assert.equal((await other.call(T('follows.add'), { airport: 'ORD', expected_version: snap.version, request_id: 'other-1' })).status, 'committed');
    const followsBOS = (await me()).follows.some(f => f.airport === 'BOS');
    await page.locator(followsBOS ? '[data-action="follows.remove"]' : '[data-action="follows.add"]').click(); await settle();
    record('Stale write is refused and explained', (await status()).includes('changed since it was loaded') && (await me()).follows.some(f => f.airport === 'BOS') === followsBOS);
    seq('stale form conflict', 'BOS airport page loaded before another change', followsBOS ? 'Unfollow' : 'Follow', await status());
    await shot('stale-conflict');
    await page.locator('[data-conflict] button').click(); await settle();
    await page.locator(followsBOS ? '[data-action="follows.remove"]' : '[data-action="follows.add"]').click(); await settle();
    record('After refresh the write goes through', (await me()).follows.some(f => f.airport === 'BOS') !== followsBOS);

    // Advisories by day and the planned list, from the navigation.
    await page.getByRole('link', { name: 'Advisories', exact: true }).click(); await settle();
    record('Advisories list the current day', (await page.locator('#advisory-count').textContent()).includes('2026-12-06') && await page.locator('[data-advisory-id="nam-adv-20261206-901"]').count() === 1);
    await page.getByRole('link', { name: 'Previous day' }).click(); await settle();
    record('Previous day opens 2026-12-05', page.url().includes('date=2026-12-05') && (await page.locator('[data-advisory-id]').count()) > 0);
    await page.getByRole('link', { name: 'Planned events', exact: true }).click(); await settle();
    record('Planned events list the operations plan items', (await page.locator('[data-planned-id]').count()) > 0);

    await page.setViewportSize({ width: 390, height: 844 }); await go('#/');
    record('Phone width has no horizontal scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('status-phone');
    record('No page errors', errors.length === 0);
    record('No request leaves the local Host', requests.every(u => u.startsWith(host.url)));
    record('The page never loads the dataset file', !requests.some(u => /corpus\.json|travelers\.json|dataset\//.test(u)));
    const report = { app: APP, passed: true, checks, sequences };
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
    console.log(`PASS ${checks.length} browser checks; screenshots in ${out}`);
  } finally {
    await browser.close();
    await Promise.allSettled([infra?.close(), other?.close(), host?.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
main().catch(e => { console.error(e); process.exit(1); });
