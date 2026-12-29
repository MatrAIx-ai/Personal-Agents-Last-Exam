'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {chromium, expect: baseExpect} = require('playwright/test');
const expect = baseExpect.configure({timeout:20000});
const root = path.resolve(__dirname, '../../..');
const app = path.join(root, 'apps/transitwallet');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {prepare} = require(path.join(root, 'runtime/prepare.cjs'));
const {digestTree} = require(path.join(root, 'runtime/verify.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));

async function main() {
  const viewport = {width: 1280, height: 900};
  const output = path.resolve(process.argv[2] || path.join(root, '.artifacts/transitwallet-gui'));
  fs.mkdirSync(output, {recursive: true});
  const registry = prepare(app);
  let browser;
  const run = 'transitwallet-browser';
  const stateDir = path.join(registry.root, 'state');
  let host, infra;
  const snapshots = [], pageErrors = [];
  try {
    browser = await chromium.launch({
      executablePath: process.env.TRANSITWALLET_CHROMIUM || undefined,
      args: ['--disable-background-networking', '--disable-component-update', '--disable-sync',
        '--disable-breakpad', '--no-pings', '--metrics-recording-only',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1']
    });
    host = await start({app: 'transitwallet', registry: registry.registry, stateDir, run});
    infra = new Client('transitwallet', 'infra', run, stateDir, 'transitwallet-browser-checks', {
      registry: registry.registry
    });
    await infra.initialize();
    const page = await browser.newPage({serviceWorkers:"block",viewport, timezoneId: 'Pacific/Honolulu', reducedMotion: 'reduce'});
    const local = new URL(host.url);
    assert.ok(['127.0.0.1','localhost','[::1]'].includes(local.hostname));
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin === local.origin) return route.continue();
      pageErrors.push('Unexpected non-Host request');
      return route.abort();
    });
    await page.routeWebSocket('**/*', socket => socket.close());
    page.on('pageerror', error => pageErrors.push(error.message));
    const read = async () => (await infra.call('env.snapshot')).snapshot.data;
    const capture = async (name, detail) => {
      const result = await infra.call('env.snapshot');
      await page.screenshot({path: path.join(output, name + '.png'), fullPage: true});
      snapshots.push({file: name + '.png', detail, version: result.version, time: result.snapshot.virtual_now});
    };
    const nav = label => page.getByRole('navigation').getByRole('button', {name: label, exact: true}).click();
    const button = name => page.getByRole('button', {name, exact: true});
    const status = text => expect(page.getByRole('status')).toContainText(text);
    const text = value => expect(page.getByText(value, {exact: false}).first()).toBeVisible();
    const service = async title => {
      await nav('Find a ride');
      await button('Browse all rides').click();
      await page.getByRole('heading', {name: title, exact: true}).waitFor();
      await page.locator('section').filter({has: page.getByRole('heading', {name: title, exact: true})})
        .getByRole('button', {name: 'View service'}).click();
    };
    const hold = async title => {
      await service(title);
      await button('Hold for free').click();
      await status('Free hold placed');
      await nav('Upcoming trips');
      await button('Preview fare').waitFor();
    };
    const book = async () => {
      await button('Preview fare').click();
      await button('Confirm and pay').click();
      await status('Booking confirmed');
    };
    const load = async (data, time) => {
      const expected_version = (await infra.call('env.snapshot')).version;
      const result = await infra.call('env.load_seed', {
        expected_version, data, binding: require(path.join(app, 'fixtures/binding.json')), virtual_now: time
      });
      assert.equal(result.status, 'ready', JSON.stringify(result));
      await button('Refresh').click();
      await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false');
    };
    let eventNo = 0;
    const event = async (operation, payload, at) => {
      const snap = await infra.call('env.snapshot');
      const result = await infra.call('env.apply_event', {expected_version: snap.version, event: {
        event_id: 'browser-event-' + ++eventNo, operation, payload, at: at ?? snap.snapshot.virtual_now
      }});
      assert.equal(result.status, 'committed', JSON.stringify(result));
    };

    await page.goto(host.accessUrl);
    await text('No upcoming bookings');
    await nav('Find a ride');
    await text('Where to?');
    await expect(page.locator('.option')).toHaveCount(0);
    await capture('planner','Nia opens the pickup and destination form.');
    await button('Browse all rides').click();
    await expect(page.locator('.option')).toHaveCount(12);
    await button('Clear').click();
    await expect(button('Browse all rides')).toBeVisible();
    await page.getByLabel('Pickup').fill('Civic Interchange');
    await page.setViewportSize({width:390,height:844});
    await button('Refresh').click();
    await expect(page.locator('main')).toHaveAttribute('aria-busy','false');
    await expect(page.getByLabel('Pickup')).toHaveValue('Civic Interchange');
    await page.getByLabel('Destination').fill('Elm Clinic');
    await page.getByLabel('Travel date').fill('2027-02-09');
    await button('Schedule').click();
    await expect(page.locator('#ride-results')).toBeInViewport({ratio:1});
    await expect(page.locator('.option')).toContainText('8:05 AM UTC-06:00');
    await button('View service').click();
    await button('All services').click();
    await expect(page.locator('.option')).toHaveCount(1);
    await page.setViewportSize(viewport);
    await expect(page.locator('.option')).toHaveCount(1);
    await capture('search','Nia · filter the February departures.');
    await button('View service').click();
    await page.reload();
    await text('Metro Access dispatcher');
    await capture('ride','Nia · route and booking terms.');
    await page.goBack();
    await expect(page.locator('.option')).toHaveCount(1);
    await page.goForward();
    await text('Seats available');
    await page.goto(host.url+'/wallet');
    await text('Journey/Action');
    await page.getByLabel('From',{exact:true}).fill('2026-10-01');
    await button('Show transactions').click();
    await capture('wallet','Nia · running balances after date filtering.');
    await nav('Notifications');
    await expect(page.locator('article')).toHaveCount(42);
    await event('record.add',{id:'notice-lift',source_actor_id:'person-metro',body:'Lift maintenance tomorrow.'});
    await button('Refresh').click();
    await text('Lift maintenance tomorrow.');
    await capture('notices','Nia · incoming provider message.');
    await page.goto(host.url+'/unknown');
    await text('Page not found');
    await nav('Upcoming trips');
    await load(require(path.join(app,'fixtures/minimal.json')),require(path.join(app,'fixtures/clock.json')).initial_time);
    await text('No upcoming bookings');
    await capture('01-empty', 'An empty upcoming trip list and the funded starting wallet.');
    await service('Wide Early');
    await text('Fits current equipment');
    await capture('02-service', 'Service detail with fare, equipment fit and reservation deadlines.');
    // Core commits, but the browser never receives the reply. Retry the same request.
    await page.route('**/api/call', async route => {
      const response = await route.fetch();
      assert.equal((await response.json()).status, 'committed');
      await route.abort();
    }, {times: 1});
    await button('Hold for free').click();
    await status('may have gone through');
    await expect(page.getByRole('status')).toBeInViewport({ratio:1});
    await button('Hold for free').click();
    await status('No money was debited');
    assert.equal((await read()).bookings.length, 1);
    await nav('Upcoming trips');
    await text('Free hold');
    assert.equal((await read()).ledger.length, 1);
    await capture('03-free-hold', 'A persisted free hold with no change to the wallet.');
    await button('Preview fare').click();
    await expect(page.getByRole('dialog')).toContainText('$18.00');
    await expect(page.getByRole('dialog')).not.toContainText('null');
    await capture('04-fare-quote', 'The actual quote before committing a debit.');
    await button('Confirm and pay').click();
    await status('Booking confirmed');
    assert.equal((await read()).ledger.at(-1).kind, 'debit');
    await capture('05-paid', 'Confirmed reservation and authoritative wallet debit.');
    await page.reload();
    await text('Confirmed');
    await button('Request boarding help').click();
    await status('Boarding help requested');
    await nav('Assistance & equipment');
    await text('Awaiting a reply');
    await capture('06-assistance-pending', 'Current equipment revision and pending request timeline.');
    const pending = (await read()).requests.at(-1);
    await event('assistance.reply', {selector: pending.selector, source_actor_id: pending.source_actor_id,
      status: 'confirmed', equipment_revision: pending.equipment_snapshot.equipment_revision});
    await button('Refresh').click();
    await text('Confirmed');
    await capture('07-assistance-confirmed', 'A separate trusted provider reply is visible after refresh.');
    await nav('Upcoming trips');
    await button('Plan this trip').click();
    await status('The trip is planned');
    assert.equal((await read()).journeys.at(-1).status, 'planned');
    await button('Preview cancellation').click();
    await expect(page.getByRole('dialog')).toContainText('Fee retained');
    await capture('08-refund-quote', 'Cancellation preview with the refund and retained fee.');
    await button('Confirm cancellation').click();
    await status('Booking cancelled');
    assert.equal((await read()).ledger.at(-1).kind, 'refund');
    assert.equal((await read()).requests.at(-1).status, 'cancelled');
    await nav('Wallet');
    await text('Fare refund');
    await nav('Trip history');
    await text('Cancelled');
    await nav('Wallet');
    await capture('09-wallet-refund', 'Reverse chronological ledger records both charge and refund.');
    await nav('Assistance & equipment');
    await text('Cancelled');
    await button('Request a measurement').click();
    await status('Measurement requested');
    await capture('10-measurement-pending', 'Requesting a measurement does not change the measured equipment.');
    await button('Cancel request').click();
    await status('The request was cancelled');
    assert.equal((await read()).requests.at(-1).status, 'cancelled');

    const data = () => structuredClone(require(path.join(app, 'fixtures/minimal.json')));
    const seedTime = require(path.join(app, 'fixtures/clock.json')).initial_time;
    const restricted = data();
    restricted.services.find(item => item.label === 'Wide Early').capacity = 0;
    restricted.ledger[0].amount_cents = 100;
    await load(restricted, seedTime);
    await service('Wide Early');
    await button('Hold for free').click();
    await status('No places are available');
    assert.equal((await read()).bookings.length, 0);
    await capture('11-capacity', 'Zero capacity rejected by the real booking operation.');
    await hold('Wide Late');
    await button('Preview fare').click();
    await button('Confirm and pay').click();
    await expect(page.getByRole('alert')).toContainText('does not cover this fare');
    assert.equal((await read()).ledger.length, 1);
    await capture('12-funds', 'A valid hold remains free after insufficient funds rejects confirmation.');
    await button('Back').click();

    await load(data(), '2027-02-08T17:00:00-06:00');
    await service('Wide Out');
    await button('Hold for free').click();
    await status('The booking window is closed');
    assert.equal((await read()).bookings.length, 0);
    await capture('13-closed', 'The exact reservation cutoff rejects a new hold.');

    await load(data(), seedTime);
    await service('Narrow Out');
    await text('Current equipment exceeds the boarding width');
    await capture('14-width-warning', 'Service detail warns when the recorded chair is too wide.');
    await hold('Narrow Out');
    await book();
    await button('Request boarding help').click();
    await status('Boarding help requested');
    const request = (await read()).requests.at(-1);
    await event('assistance.reply', {selector: request.selector, source_actor_id: request.source_actor_id,
      status: 'confirmed', equipment_revision: request.equipment_snapshot.equipment_revision});
    await button('Refresh').click();
    await button('Plan this trip').click();
    await status('The trip is planned');
    const physical = await read();
    const journey = physical.journeys.at(-1), equipment = physical.equipment[0];
    const route = physical.services.find(item => item.id === journey.selector.service_id);
    await event('journey.perform', {selector: journey.selector, phase: 'departure',
      source_actor_id: route.provider_actor_id, actual_equipment: {width_mm: equipment.width_mm,
        equipment_revision: equipment.revision}, user_ready: true}, route.depart_at);
    await nav('Trip history');
    await button('Refresh').click();
    await text('Equipment was wider than the available boarding space');
    await capture('15-failed-board', 'Actual boarding failure persisted by the trusted operator event.');

    await load(data(), seedTime);
    await hold('Wide Early');
    await book();
    await button('Request boarding help').click();
    await status('Boarding help requested');
    const accepted = (await read()).requests.at(-1);
    await event('assistance.reply', {selector: accepted.selector, source_actor_id: accepted.source_actor_id,
      status: 'confirmed', equipment_revision: accepted.equipment_snapshot.equipment_revision});
    await button('Refresh').click();
    await button('Plan this trip').click();
    await status('The trip is planned');
    const running = await read();
    const planned = running.journeys.at(-1);
    const scheduled = running.services.find(item => item.id === planned.selector.service_id);
    await event('journey.perform', {selector: planned.selector, phase: 'departure',
      source_actor_id: scheduled.provider_actor_id, actual_equipment: {width_mm: running.equipment[0].width_mm,
        equipment_revision: running.equipment[0].revision}, user_ready: true}, scheduled.depart_at);
    const arrival = new Date(Date.parse(scheduled.scheduled_arrival_at) + 6 * 60000).toISOString();
    await event('journey.perform', {selector: planned.selector, phase: 'arrival',
      source_actor_id: scheduled.provider_actor_id}, arrival);
    await nav('Trip history');
    await button('Refresh').click();
    await text('Arrived after schedule');
    await capture('16-completed-late-arrival', 'Actual provider departure and actual late arrival are presented separately.');

    await load(data(),seedTime);
    await hold('Wide Out');
    await text('7:30 AM UTC-06:00');
    await book();
    await button('Plan this trip').click();
    await status('The trip is planned');
    await event('route.update',{service_id:'wide-out-20270209',source_actor_id:'person-provider',status:'lift_unavailable'});
    await button('Refresh').click();
    await text('Service · Lift Unavailable');
    await capture('lift','Upcoming service disruption and change history.');
    const disrupted=(await read()).journeys.at(-1);
    await event('journey.perform',{selector:disrupted.selector,phase:'departure',source_actor_id:'person-provider',
      actual_equipment:{width_mm:740,equipment_revision:2},user_ready:true},'2027-02-09T07:30:00-06:00');
    await nav('Trip history');
    await button('Refresh').click();
    await text('The lift was unavailable at departure.');
    await capture('failure','Boarding failure uses the departure snapshot.');
    await load(data(),seedTime);
    await hold('Wide Out');
    const snap=await infra.call('env.snapshot');
    const advanced=await infra.call('env.advance_time',{expected_version:snap.version,
      request_id:'expired-hold',virtual_now:'2027-02-09T07:00:00-06:00'});
    assert.equal(advanced.status,'committed');
    await nav('Trip history');
    await button('Refresh').click();
    await text('Hold expired');
    await capture('expired','Expired hold with no journey.');
    const creds = await page.evaluate(async () => (await fetch('/session')).json());
    for (const name of ['env.snapshot', 'env.load_seed', 'env.reset', 'env.apply_event', 'env.advance_time']) {
      const result = await page.request.post(host.url + '/api/call', {
        headers: {Origin: host.url, 'X-Pale-CSRF': creds.csrf}, data: {name, arguments: {}}
      });
      assert.equal(result.status(), 403, name);
    }
    await page.setViewportSize({width: 390, height: 844});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    await capture('17-mobile', 'Trip history at a 390 × 844 browser viewport.');
    assert.deepEqual(pageErrors, []);
    const revision = spawnSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).stdout.trim();
    fs.writeFileSync(path.join(output, 'browser-checks.json'), JSON.stringify({
      author: 'Haixiang Tang', passed: true, revision, package_sha256: digestTree(app),
      browser: 'Chromium ' + browser.version(), node: process.version, viewport, run,
      permission_denials: 5, screenshots: snapshots
    }, null, 2) + '\n');
    console.log(JSON.stringify({passed: true, screenshotStates: snapshots.length, permissionDenials: 5}));
  } finally {
    await Promise.allSettled([host?.close(), infra?.close(), browser?.close()]);
    registry.cleanup();
  }
}
main().catch(error => {console.error(error); process.exitCode = 1;});
