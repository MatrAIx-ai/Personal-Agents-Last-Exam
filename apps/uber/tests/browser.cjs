'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {chromium} = require('playwright');
const {start} = require('../../../runtime/web/server.cjs');
const {Client} = require('../../../runtime/client.cjs');
const {instant} = require('../src/domain.cjs');
const {scenarios} = require('../examples/replay.cjs');
const app = path.resolve(__dirname, '..'), registry = path.join(app, 'registry.json'), out = path.resolve(app, '../../.artifacts/uber/browser');
const initialTime = require('../fixtures/clock.json').initial_time;
const at = s => instant(initialTime, s);
const pilot = process.argv.includes('--pilot');
async function main() {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uber-browser-'));
  const browser = await chromium.launch({headless: true});
  const report = {schema: 'uber.browser-evidence.v2', captured_at: new Date().toISOString(),
    app_version: require('../app.json').version, runtime_version: require('../../../runtime/package.json').version,
    location_fixture: pilot ? 'chicago-pilot' : 'minimal', browser: browser.version(), scenarios: [], passed: false};
  try {
    for (const scenario of scenarios) {
      const run = 'browser-' + scenario.id;
      let host, infra, context;
      try {
        host = await start({app: 'uber', registry, stateDir, run});
        infra = new Client('uber', 'infra', run, stateDir, 'uber-browser-inspector', {registry}); await infra.initialize();
        const snapshot = () => infra.call('env.snapshot');
        if (pilot) {
          const r = await infra.call('env.load_seed', {expected_version: (await snapshot()).version, request_id: 'pilot', virtual_now: initialTime, data: require('../fixtures/chicago-pilot.json')}); assert.equal(r.status, 'ready', JSON.stringify(r));
        }
        let clockSeq = 0;
        async function advance(seconds) {
          const s = await snapshot(), virtual_now = at(seconds);
          if (Date.parse(s.snapshot.virtual_now) === Date.parse(virtual_now)) return;
          const result = await infra.call('env.advance_time', {expected_version: s.version, virtual_now, request_id: 'clock-' + ++clockSeq}); assert.equal(result.status, 'committed', JSON.stringify(result));
        }
        context = await browser.newContext({viewport: {width: 1365, height: 920}});
        const externalRequests = [];
        await context.route('**/*', async route => {
          const url = new URL(route.request().url());
          if (['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) return route.continue();
          externalRequests.push(url.origin); await route.abort('blockedbyclient');
        });
        const page = await context.newPage(); page.setDefaultTimeout(12000);
        const errors = []; page.on('pageerror', e => errors.push(e.message));
        await page.goto(host.accessUrl); await page.getByRole('heading', {name: 'Get a ride'}).waitFor();
        const prefix = (pilot ? 'pilot-' : '') + scenario.id;
        const screenshots = [], captures = [];
        async function shot(label) {
          await page.waitForFunction(() => document.querySelector('#map').dataset.basemap === 'chicago');
          // Retry scenarios revisit a screen; unique filenames preserve both attempts.
          const file = prefix + '-' + String(captures.length + 1).padStart(2, '0') + '-' + label + '.png';
          await page.screenshot({path: path.join(out, file), fullPage: true}); screenshots.push(file);
          const observed = await snapshot();
          captures.push({file, label, sequence: captures.length + 1, viewport: page.viewportSize(),
            virtual_now: observed.snapshot.virtual_now, version: observed.version,
            trips: observed.snapshot.data.trips.map(t => ({id: t.id, status: t.status, receipt_id: t.receipt_id})),
            receipts: observed.snapshot.data.receipts.map(r => ({id: r.id, amount_cents: r.amount_cents}))});
        }
        await shot('01-select');
        let currentTrip, lostResponse = false;
        if (scenario.id === 'completed') {
          await page.route('**/api/call', async route => {
            const request = route.request().postDataJSON();
            if (!lostResponse && request.name === 'uber.rides.request') { lostResponse = true; await route.fetch(); await route.abort('failed'); }
            else await route.continue();
          });
        }
        for (const [i, step] of scenario.steps.entries()) {
          if (step.event) {
            const payload = {...step.event.payload}; if (payload.trip_id) payload.trip_id = currentTrip;
            const result = await infra.call('env.apply_event', {expected_version: (await snapshot()).version,
              event: {event_id: 'browser-event-' + i, at: at(step.at_s), operation: step.event.operation, payload}});
            assert.equal(result.status, 'committed', JSON.stringify(result));
            await page.waitForFunction(version => document.querySelector('#app').dataset.version === version, result.version.epoch + ':' + result.version.revision);
            if (payload.status) await page.locator('[data-testid=ride-status][data-status="' + payload.status + '"]').waitFor();
            if (payload.status === 'matched') await shot('03-matched');
            if (payload.status === 'in_progress') await shot('04-in-progress');
            if (payload.status === 'unavailable') await shot('unavailable');
            continue;
          }
          // Passenger clicks consume the current virtual instant; external events control progression.
          if (step.tool !== 'uber.rides.request') await advance(step.tool === 'uber.rides.cancel_preview' && scenario.id === 'paid-cancellation' ? 150 : step.at_s);
          if (step.tool === 'uber.quotes.create') {
            if (await page.getByRole('button', {name: 'Try again', exact: true}).count()) await page.getByRole('button', {name: 'Try again', exact: true}).click();
            await page.getByRole('button', {name: 'Search', exact: true}).click();
            await page.getByRole('heading', {name: 'Choose a ride'}).waitFor();
            assert.equal(await page.locator('[data-testid=quote-price]').innerText(), '$12.23');
            assert.equal(await page.locator('[data-testid=fare-total]').innerText(), '$12.23');
            await shot('02-quote');
          } else if (step.tool === 'uber.rides.request') {
            await page.getByRole('button', {name: 'Confirm ride', exact: true}).click();
            await page.locator('[data-testid=ride-status][data-status=requested]').waitFor();
            currentTrip = (await snapshot()).snapshot.data.trips.at(-1).id;
            await page.reload(); await page.locator('[data-testid=ride-status][data-status=requested]').waitFor();
            await shot('requested-after-reload');
          } else if (step.tool === 'uber.rides.cancel_preview') {
            if (scenario.id === 'paid-cancellation') {
              // Preview at the free boundary, then cross it while the dialog stays open.
              await page.getByRole('button', {name: 'Cancel ride', exact: true}).click();
              await page.locator('#cancel-dialog[open]').waitFor();
              await advance(151);
              await page.getByRole('button', {name: 'Cancel for free', exact: true}).click();
              await page.locator('#cancel-error:not([hidden])').waitFor();
              assert.equal((await snapshot()).snapshot.data.receipts.length, 0);
              await shot('stale-cancel-rejected');
              await page.getByRole('button', {name: 'Keep ride', exact: true}).click();
            }
            await page.getByRole('button', {name: 'Cancel ride', exact: true}).click(); await page.locator('#cancel-dialog[open]').waitFor();
            assert.match(await page.locator('#cancel-copy').innerText(), scenario.id === 'free-cancellation' ? /free/ : /\$5.00/);
            await shot('04-cancel-preview');
          } else if (step.tool === 'uber.rides.cancel') {
            await page.locator('#confirm-cancel').click(); await page.locator('#cancel-dialog').waitFor({state: 'hidden'});
            await page.locator('[data-testid=ride-status][data-status=cancelled]').waitFor();
          }
        }
        const final = (await snapshot()).snapshot.data;
        assert.deepEqual(final.trips.map(t => t.status), scenario.expected.statuses);
        assert.deepEqual(final.receipts.map(r => r.amount_cents), scenario.expected.receipts_cents);
        assert.equal(final.receipts.length, 1);
        for (const receipt of final.receipts) assert.equal(receipt.fare_breakdown.lines.reduce((sum, l) => sum + l.amount_cents, 0), receipt.amount_cents);
        await shot('05-receipt');
        await page.getByRole('button', {name: 'Activity', exact: true}).click(); await page.getByRole('heading', {name: 'Activity', exact: true}).waitFor();
        assert.equal(await page.locator('[data-trip-id]').count(), final.trips.length);
        await page.reload(); await page.locator('[data-trip-id]').first().waitFor();
        assert.equal(await page.locator('[data-trip-id]').count(), final.trips.length);
        await shot('06-activity');
        await page.locator('[data-trip-id]').first().click(); await page.getByRole('region', {name: 'Receipt', exact: true}).waitFor();
        await page.setViewportSize({width: 390, height: 844}); await shot('07-mobile');
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
        if (pilot && scenario.id === 'completed') {
          await page.setViewportSize({width: 1365, height: 920});
          await page.getByRole('button', {name: 'Book another ride', exact: true}).click();
          const destination = final.locations.find(l => !['osm-way-508746580', 'osm-way-202372249'].includes(l.id));
          await page.getByLabel('Dropoff location', {exact: true}).fill('No such pilot destination');
          await page.waitForTimeout(1500); // Cross a polling interval without silently substituting a default.
          const beforeQuotes = (await snapshot()).snapshot.data.quotes.length;
          await page.getByRole('button', {name: 'Search', exact: true}).click();
          await page.locator('#notice:not([hidden])').waitFor();
          assert.equal((await snapshot()).snapshot.data.quotes.length, beforeQuotes);
          await shot('unselected-destination-rejected');
          await page.getByLabel('Dropoff location', {exact: true}).fill(destination.name);
          await page.locator('[data-location-id="' + destination.id + '"]').click();
          await page.getByRole('button', {name: 'Search', exact: true}).click();
          await page.getByRole('heading', {name: 'Choose a ride'}).waitFor();
          const quote = (await snapshot()).snapshot.data.quotes.at(-1);
          assert.equal(quote.destination_id, destination.id);
          const route = final.routes.find(r => r.origin_id === quote.origin_id && r.destination_id === destination.id);
          assert.equal(quote.distance_m, route.distance_m);
          assert.equal(quote.fare_cents, require('../src/domain.cjs').price(final.config, route));
          assert.equal(await page.locator('[data-testid=fare-total]').innerText(), '$' + (quote.fare_cents / 100).toFixed(2));
          await shot('08-pilot-destination');
        }
        // The page never gets an Infra API and cannot download hidden fixtures.
        const denied = await page.evaluate(async () => (await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({name: 'env.snapshot', arguments: {}})})).status);
        assert.equal(denied, 403);
        assert.deepEqual(errors, []);
        assert.deepEqual(externalRequests, [], 'All browser requests must remain on the local host');
        const observed = await snapshot(), stateFile = prefix + '-state.json';
        fs.writeFileSync(path.join(out, stateFile), JSON.stringify({run_id: run, version: observed.version,
          virtual_now: observed.snapshot.virtual_now, account_id: final.account_id,
          locations_count: final.locations.length, routes_count: final.routes.length,
          quotes: observed.snapshot.data.quotes, trips: observed.snapshot.data.trips, receipts: observed.snapshot.data.receipts}, null, 2) + '\n');
        report.scenarios.push({id: scenario.id, passed: true, locations: final.locations.length, routes: final.routes.length,
          statuses: final.trips.map(t => t.status), receipts_cents: final.receipts.map(r => r.amount_cents),
          reload_persisted: true, mobile_no_overflow: true, lost_write_response_recovered: scenario.id === 'completed' ? lostResponse : null,
          stale_cancel_rejected: scenario.id === 'paid-cancellation', infra_request_http_status: denied,
          external_requests: externalRequests, browser_errors: errors, run_id: run, account_id: final.account_id,
          state_file: stateFile, screenshots, captures});
        console.log(prefix + ': PASS (browser actions, MCP inspection, reload, mobile)');
      } finally { await context?.close(); await infra?.close(); await host?.close(); }
    }
    report.passed = true;
  } finally { await browser.close(); fs.rmSync(stateDir, {recursive: true, force: true}); }
  fs.writeFileSync(path.join(out, pilot ? 'pilot-report.json' : 'report.json'), JSON.stringify(report, null, 2) + '\n');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
