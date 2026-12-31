'use strict';
// Real launcher + automatic Infra driver + browser rider + independent Agent MCP.
// Each city/scenario runs twice against the same reset baseline. No business writes
// are made through Agent MCP by this test: rider mutations use actual page controls.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {spawn} = require('node:child_process');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const {Client} = require('../../../runtime/client.cjs');
const {cities, citySeed} = require('../src/cities.cjs');
const app = path.resolve(__dirname, '..');
const out = path.resolve(app, '../../.artifacts/lyft/city-scenarios');
const initialTime = require('../fixtures/clock.json').initial_time;
const scenarioIds = ['completed', 'free-cancellation', 'paid-cancellation', 'unavailable-retry'];
const completeHistory = ['requested', 'matched', 'arriving', 'arrived', 'in_progress', 'completed'];
const money = cents => '$' + (cents / 100).toFixed(2);
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const write = (file, value) => fs.writeFileSync(path.join(out, file), JSON.stringify(value, null, 2) + '\n');
async function until(read, predicate, label) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    const value = await read();
    if (predicate(value)) return value;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error('Timed out: ' + label);
}
async function stop(child) {
  if (!child || child.exitCode !== null) return;
  const done = new Promise(resolve => child.once('exit', resolve));
  child.kill('SIGTERM');
  const timer = setTimeout(() => child.kill('SIGKILL'), 5000);
  await done; clearTimeout(timer);
}
async function runCase(browser, stateDir, city, scenario, entry) {
  const run = city.id + '-' + scenario;
  const seed = citySeed(city.id), origin = seed.locations[0], destination = seed.locations[1];
  const route = seed.routes.find(r => r.origin_id === origin.id && r.destination_id === destination.id);
  let child, infra, agent, context, stderr = '';
  try {
    child = spawn(process.execPath, [path.join(app, 'scripts/serve.cjs'), '--city', city.id,
      '--scenario', scenario, '--run', run, '--state-dir', stateDir, '--step-ms', '350'],
    {stdio: ['ignore', 'pipe', 'pipe']});
    child.stderr.on('data', bytes => { stderr += bytes; });
    const url = await new Promise((resolve, reject) => {
      let output = '';
      const timer = setTimeout(() => reject(Error('Launcher timeout: ' + stderr)), 20000);
      child.stdout.on('data', bytes => {
        output += bytes; const match = output.match(/Open (http:\/\/[^\s]+)/);
        if (match) { clearTimeout(timer); resolve(match[1]); }
      });
      child.once('error', error => { clearTimeout(timer); reject(error); });
      child.once('exit', code => { clearTimeout(timer); reject(Error('Launcher exited ' + code + ': ' + stderr)); });
    });
    const options = {registry: path.join(app, 'registry.json')};
    infra = new Client('lyft', 'infra', run, stateDir, 'matrix-inspector', options); await infra.initialize();
    agent = new Client('lyft', 'agent', run, stateDir, 'matrix-reader', options); await agent.initialize();
    const snapshot = () => infra.call('env.snapshot');
    const baseline = (await snapshot()).snapshot;
    assert.deepEqual(baseline.data, seed);
    assert.equal(baseline.virtual_now, initialTime);
    const denied = await agent.call('env.reset', {expected_version: (await snapshot()).version});
    assert.equal(denied.status, 'permission_denied');
    entry.run_id = run; entry.locations = seed.locations.length; entry.routes = seed.routes.length;
    entry.origin_id = origin.id; entry.destination_id = destination.id;
    entry.initial_data_sha256 = hash(seed); entry.agent_cannot_reset = true;
    let firstState;
    for (let iteration = 1; iteration <= 2; iteration++) {
      const result = {iteration, passed: false, checks: [], captures: []}; entry.replays.push(result);
      const check = (name, condition) => { assert.ok(condition, run + ': ' + name); result.checks.push(name); };
      if (iteration === 2) {
        const before = await snapshot();
        const reset = await infra.call('env.reset', {expected_version: before.version});
        assert.equal(reset.status, 'ready');
        const restored = (await snapshot()).snapshot;
        assert.deepEqual(restored.data, baseline.data); assert.equal(restored.virtual_now, baseline.virtual_now);
        check('Reset restores the exact city seed, empty records and initial clock', true);
      }
      context = await browser.newContext({viewport: {width: 1365, height: 920}});
      const errors = [], external = [], mapResponses = [], riderWrites = [];
      await context.route('**/*', request => {
        const host = new URL(request.request().url()).hostname;
        if (['127.0.0.1', 'localhost', '[::1]'].includes(host)) return request.continue();
        external.push(host); return request.abort('blockedbyclient');
      });
      const page = await context.newPage(); page.setDefaultTimeout(20000);
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => {
        const pathname = new URL(response.url()).pathname;
        if (response.ok() && pathname.startsWith(city.map_path + '/')) mapResponses.push(pathname);
      });
      page.on('request', request => {
        if (new URL(request.url()).pathname !== '/api/call' || request.method() !== 'POST') return;
        const payload = request.postDataJSON();
        if (['lyft.quotes.create', 'lyft.rides.request', 'lyft.rides.cancel'].includes(payload.name)) riderWrites.push(payload.name);
      });
      let lostResponse = false;
      if (scenario === 'completed') await page.route('**/api/call', async request => {
        if (!lostResponse && request.request().postDataJSON().name === 'lyft.rides.request') {
          lostResponse = true; await request.fetch(); await request.abort('failed');
        } else await request.continue();
      });
      async function shot(label) {
        if (iteration !== 1) return;
        const observed = await snapshot();
        const file = run + '-' + String(result.captures.length + 1).padStart(2, '0') + '-' + label + '.png';
        await page.screenshot({path: path.join(out, file), fullPage: true});
        result.captures.push({file, label, viewport: page.viewportSize(), version: observed.version,
          virtual_now: observed.snapshot.virtual_now,
          trips: observed.snapshot.data.trips.map(t => ({id: t.id, status: t.status})),
          receipts_cents: observed.snapshot.data.receipts.map(r => r.amount_cents)});
      }
      await page.goto(url); await page.getByRole('heading', {name: 'Where are you going?', exact: true}).waitFor();
      check('GUI and Agent MCP identify the selected city', (await page.locator('.city').innerText()) === city.name &&
        (await agent.call('lyft.view.get')).city.id === city.id);
      for (const [label, place] of [['Pickup location', origin], ['Dropoff location', destination]]) {
        await page.getByLabel(label, {exact: true}).fill(place.name);
        await page.locator('[data-location-id="' + place.id + '"]').click();
      }
      async function book(label) {
        await page.getByRole('button', {name: 'See rides', exact: true}).click();
        await page.getByRole('heading', {name: 'Choose a ride', exact: true}).waitFor();
        const quote = (await agent.call('lyft.view.get')).quotes.at(-1);
        check(label + ': quote uses the selected directed city route', quote.origin_id === origin.id &&
          quote.destination_id === destination.id && quote.distance_m === route.distance_m && quote.duration_s === Math.ceil(route.baseline_duration_s));
        await page.locator('.fare-details summary').click();
        await page.locator('[data-testid=fare-total]').waitFor();
        check(label + ': displayed price matches MCP and fare components',
          await page.locator('[data-testid=quote-price]').innerText() === money(quote.fare_cents) &&
          await page.locator('[data-testid=fare-total]').innerText() === money(quote.fare_cents) &&
          quote.fare_breakdown.lines.reduce((sum, line) => sum + line.amount_cents, 0) === quote.fare_cents);
        await page.waitForFunction(() => /(mi|ft).*min drive/.test(document.querySelector('#map-caption').textContent));
        await shot(label + '-quote');
        await page.locator('#confirm-ride').click();
        await page.getByRole('button', {name:'Confirm and request',exact:true}).click();
        return quote;
      }
      let quote = await book('first');
      if (scenario === 'unavailable-retry') {
        await page.locator('[data-testid=ride-status][data-status=unavailable]').waitFor();
        const failed = (await agent.call('lyft.rides.list')).items;
        check('Unavailable attempt is uncharged and has no receipt', failed.length === 1 && failed[0].receipt_id === null &&
          failed[0].payment_status === 'not_charged' && (await agent.call('lyft.view.get')).receipts.length === 0);
        await shot('unavailable');
        await page.reload(); await page.locator('[data-testid=ride-status][data-status=unavailable]').waitFor();
        const restoredSupply = await until(snapshot, s => s.snapshot.data.supply_available, 'driver restores supply');
        // Infra can restore supply between the reload and the next browser poll.
        // Wait for the observed page version, as for the cancellation boundary;
        // do not bypass the app's stale-version rejection or retry a rejected write.
        await page.waitForFunction(version => document.querySelector('#app').dataset.version === version,
          restoredSupply.version.epoch + ':' + restoredSupply.version.revision);
        check('Browser observes restored supply before requesting the retry quote', true);
        await page.getByRole('button', {name: 'Try again', exact: true}).click();
        const originalQuote = quote;
        quote = await book('retry');
        check('Retry creates a new quote for the same selected route', quote.id !== originalQuote.id && quote.route_id === originalQuote.route_id);
      }
      if (scenario.endsWith('cancellation')) {
        const paid = scenario === 'paid-cancellation';
        const boundary = await until(snapshot, s => {
          const trip = s.snapshot.data.trips.at(-1), matched = trip?.history.find(h => h.status === 'matched');
          return trip?.status === 'arriving' && matched && Date.parse(s.snapshot.virtual_now) ===
            Date.parse(matched.at) + (seed.config.free_cancel_s + (paid ? 1 : 0)) * 1000;
        }, 'driver pauses at the cancellation boundary');
        await page.waitForFunction(version => document.querySelector('#app').dataset.version === version,
          boundary.version.epoch + ':' + boundary.version.revision);
        await page.getByRole('button', {name: 'Cancel ride', exact: true}).click();
        await page.locator('#cancel-dialog[open]').waitFor();
        const preview = await agent.call('lyft.rides.cancel_preview', {id: boundary.snapshot.data.trips[0].id});
        check('Cancellation boundary and explicit fee preview agree', preview.preview.fee_cents === (paid ? 500 : 0) &&
          (paid ? (await page.locator('#cancel-copy').innerText()).includes('$5.00') : /free/.test(await page.locator('#cancel-copy').innerText())));
        await shot('cancel-preview');
        await page.locator('#confirm-cancel').click();
        await page.locator('[data-testid=ride-status][data-status=cancelled]').waitFor();
      } else await page.locator('[data-testid=ride-status][data-status=completed]').waitFor();
      await page.getByRole('region', {name: 'Receipt', exact: true}).waitFor();
      const observed = (await snapshot()).snapshot, final = observed.data;
      const expectedStatuses = scenario.endsWith('cancellation') ? ['cancelled'] : scenario === 'unavailable-retry' ? ['unavailable', 'completed'] : ['completed'];
      assert.deepEqual(final.trips.map(t => t.status), expectedStatuses);
      const expectedHistories = scenario.endsWith('cancellation') ? [['requested', 'matched', 'arriving', 'cancelled']] :
        scenario === 'unavailable-retry' ? [['requested', 'unavailable'], completeHistory] : [completeHistory];
      assert.deepEqual(final.trips.map(t => t.history.map(h => h.status)), expectedHistories);
      check('Automatic Infra driver produces the complete expected status sequence', true);
      assert.equal(final.receipts.length, 1);
      const receipt = final.receipts[0], expectedCents = scenario === 'free-cancellation' ? 0 : scenario === 'paid-cancellation' ? 500 : quote.fare_cents;
      assert.equal(receipt.amount_cents, expectedCents);
      assert.equal(receipt.payment_status, expectedCents ? 'succeeded' : 'not_charged');
      assert.equal(receipt.kind, scenario.endsWith('cancellation') ? 'cancellation' : 'trip');
      assert.deepEqual((await agent.call('lyft.rides.list')).items, final.trips);
      for (const trip of final.trips) assert.deepEqual((await agent.call('lyft.rides.get', {id: trip.id})).trip, trip);
      assert.deepEqual((await agent.call('lyft.receipts.get', {id: receipt.id})).receipt, receipt);
      check('Exactly one settlement; GUI receipt and independent MCP records agree',
        (await page.getByRole('region', {name: 'Receipt', exact: true}).innerText()).includes(receipt.id) &&
        await page.locator('[data-testid=fare-total]').innerText() === money(expectedCents));
      if (scenario === 'completed') check('Lost booking response retries without a duplicate trip or charge', lostResponse && final.trips.length === 1);
      await page.waitForFunction(id => document.querySelector('#map').dataset.basemap === id, city.id);
      check('Correct city road graphics and route geometry loaded locally', mapResponses.includes(city.map_path + '/topo.jpg') &&
        mapResponses.includes(city.map_path + '/' + origin.id + '.json'));
      await shot('receipt');
      await page.reload(); await page.getByRole('region', {name: 'Receipt', exact: true}).waitFor();
      await page.getByRole('button', {name: 'Ride history', exact: true}).click();
      await page.locator('[data-trip-id]').first().waitFor(); await page.reload();
      await page.locator('[data-trip-id]').first().waitFor();
      const ids = await page.locator('[data-trip-id]').evaluateAll(nodes => nodes.map(n => n.dataset.tripId));
      assert.deepEqual(ids.sort(), final.trips.map(t => t.id).sort());
      await page.locator('[data-trip-id="' + receipt.trip_id + '"]').click();
      await page.getByRole('region', {name: 'Receipt', exact: true}).waitFor();
      check('Reload and Activity preserve every trip and reopen the same receipt',
        (await page.getByRole('region', {name: 'Receipt', exact: true}).innerText()).includes(receipt.id));
      await page.setViewportSize({width: 390, height: 844}); await shot('mobile-history-receipt');
      check('Mobile receipt has no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      check('No browser errors or nonlocal requests', errors.length === 0 && external.length === 0);
      const settled = (await snapshot()).snapshot;
      assert.deepEqual(settled.data, final); assert.equal(settled.virtual_now, observed.virtual_now);
      const state = {data: final, virtual_now: observed.virtual_now};
      if (iteration === 1) firstState = state;
      else { assert.deepEqual(state, firstState); check('Reset replay reproduces identical full business data and virtual time', true); }
      const stateFile = run + '-replay-' + iteration + '-state.json';
      write(stateFile, {city_id: city.id, scenario, iteration, initial_data_sha256: entry.initial_data_sha256,
        final_data_sha256: hash(final), virtual_now: observed.virtual_now, account_id: final.account_id,
        selected_route: route, config: final.config, quotes: final.quotes, trips: final.trips, receipts: final.receipts});
      Object.assign(result, {passed: true, state_file: stateFile, final_data_sha256: hash(final), virtual_now: observed.virtual_now,
        statuses: expectedStatuses, receipt_cents: expectedCents, rider_writes: riderWrites, browser_errors: errors, external_requests: external});
      await context.close(); context = null;
    }
    assert.equal(stderr, ''); entry.passed = true; entry.reset_replay_identical = true;
  } catch (error) {
    entry.error = error.stack || String(error); entry.launcher_stderr = stderr;
    if (context) {
      const page = context.pages()[0];
      if (page && !page.isClosed()) {
        entry.failure_body = await page.locator('body').innerText().catch(() => 'Unavailable');
        entry.failure_capture = run + '-failure.png';
        await page.screenshot({path: path.join(out, entry.failure_capture), fullPage: true}).catch(() => {});
      }
    }
  } finally { await context?.close(); await agent?.close(); await infra?.close(); await stop(child); }
}
async function main() {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lyft-city-scenarios-'));
  const browser = await chromium.launch({headless: true});
  const report = {schema: 'lyft.city-scenarios.v1', started_at: new Date().toISOString(),
    app_version: require('../app.json').version, runtime_version: require('../../../runtime/package.json').version,
    browser: browser.version(), passed: false, expected_cases: cities().length * scenarioIds.length, repetitions_per_case: 2,
    execution: 'Actual city launcher with automatic Infra driver; browser rider actions; independent Agent MCP reads; empty-history pilot baseline.',
    cases: cities().flatMap(city => scenarioIds.map(scenario => ({city_id: city.id, scenario, passed: false, replays: []})))};
  let cursor = 0;
  async function worker() {
    while (cursor < report.cases.length) {
      const entry = report.cases[cursor++];
      await runCase(browser, stateDir, cities().find(c => c.id === entry.city_id), entry.scenario, entry);
      write('report.json', report);
      console.log((entry.passed ? 'PASS ' : 'FAIL ') + entry.city_id + ' / ' + entry.scenario + ' / reset replay ' + (entry.reset_replay_identical ? 'identical' : 'incomplete'));
      if (!entry.passed) console.error(entry.error);
    }
  }
  try {
    const workers = Math.min(5, Math.max(2, Math.floor((os.availableParallelism?.() || os.cpus().length) / 4)));
    await Promise.all(Array.from({length: workers}, worker));
    report.passed_cases = report.cases.filter(c => c.passed).length;
    report.passed_replays = report.cases.reduce((sum, c) => sum + c.replays.filter(r => r.passed).length, 0);
    report.passed = report.expected_cases === 40 && report.passed_cases === report.expected_cases && report.passed_replays === 2 * report.expected_cases;
  } finally {
    await browser.close(); fs.rmSync(stateDir, {recursive: true, force: true});
    report.finished_at = new Date().toISOString(); write('report.json', report);
  }
  assert.ok(report.passed, 'All 40 city/scenario pairs and 80 executions must pass; see ' + path.join(out, 'report.json'));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
