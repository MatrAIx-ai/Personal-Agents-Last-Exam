'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {start} = require('../../../runtime/web/server.cjs');
const {Client} = require('../../../runtime/client.cjs');
const {chromium} = require('playwright');

const root = path.resolve(__dirname, '../../..');
const registry = path.join(root, 'apps.registry.json');
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bw-gui-'));
const updateShots = process.argv.includes('--update-screenshots');
const shots = updateShots
  ? path.join(__dirname, '../contribution')
  : fs.mkdtempSync(path.join(os.tmpdir(), 'bw-gui-shots-'));

async function until(read, check, label) {
  const started = Date.now();
  let last = '';
  while (Date.now() - started < 20000) {
    last = await read();
    if (check(last)) return last;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(label + ': ' + last);
}

async function settled(page, check, label) {
  return until(async () => {
    const busy = await page.locator('body').getAttribute('data-busy');
    const text = await page.locator('#status').innerText();
    return (busy ? 'busy ' : '') + text;
  }, text => !text.startsWith('busy') && check(text), label);
}

async function loadSeed(infra, name) {
  const data = require(path.join(__dirname, '../fixtures', name + '.json'));
  const binding = require(path.join(__dirname, '../fixtures', 'binding-' + name + '.json'));
  const opened = await infra.call('env.snapshot');
  const loaded = await infra.call('env.load_seed', {
    expected_version: opened.version,
    request_id: 'gui-seed-' + name,
    virtual_now: data.committed_through,
    data,
    binding,
    policies: opened.snapshot.policies,
    bundle: opened.snapshot.resources.bundle
  });
  if (loaded.status !== 'ready') throw new Error(name + ' seed ' + JSON.stringify(loaded));
}

async function main() {
  const host = await start({
    app: 'brightwire-home',
    registry,
    run: 'bw-gui',
    stateDir,
    profile: 'sandbox'
  });
  const reader = new Client('brightwire-home', 'agent', 'bw-gui', stateDir, 'bw-gui-reader', {registry});
  const infra = new Client('brightwire-home', 'infra', 'bw-gui', stateDir, 'bw-gui-infra', {registry, initialProfile: 'sandbox'});
  const browser = await chromium.launch({headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
  const page = await browser.newPage({viewport: {width: 1280, height: 900}});
  const notes = [];
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let expectedNetworkErrors = 0;
  page.on('console', message => {
    if (message.type() !== 'error') return;
    if (expectedNetworkErrors && message.text().includes('net::ERR_FAILED')) {
      expectedNetworkErrors -= 1;
      return;
    }
    errors.push(message.text());
  });
  async function openSection(name) {
    const dialog = page.getByRole('dialog');
    if (await dialog.isVisible()) {
      await dialog.getByRole('button', {name: 'Close device'}).click();
      await page.waitForSelector('main[data-page="rooms"]');
    }
    await page.locator('[data-section="' + name + '"]').click();
    await page.waitForSelector('main[data-page="' + name + '"]');
  }
  async function checkPendingCount() {
    const pending = String(await page.locator('article[data-confirmation-id]').count());
    assert.equal(await page.locator('.notification span').innerText(), pending);
    assert.equal(await page.locator('[data-section="confirmations"] .nav-count').innerText(), pending);
  }
  async function openDevice(id) {
    await openSection('rooms');
    await page.locator('a[data-device-id="' + id + '"]').click();
    await page.waitForSelector('[data-device-state="' + id + '"]');
  }
  async function brightness(value) {
    const slider = page.getByRole('slider', {name: 'Brightness', exact: true});
    await slider.fill(String(value));
  }
  async function confirmationReceipt(id) {
    await settled(page, text => text.includes('Confirmation required'), 'confirmation request');
    assert.equal(await page.locator('#status').getAttribute('data-confirmation-id'), id);
    assert.equal(await page.locator('#status').getAttribute('data-error'), 'true');
  }
  async function createGuest() {
    const form = page.locator('.guest-form');
    assert.ok(await form.getByRole('group', {name: 'Door lock'}).getByRole('radio', {checked: true}).isVisible());
    await form.getByLabel('Guest name').fill('Guest');
    await form.getByLabel('Start date').fill('2026-02-31');
    await form.getByRole('button', {name: 'Create guest code'}).click();
    assert.match(await form.getByRole('alert').innerText(), /Enter a valid date/);
    await form.getByLabel('Start date').fill('2026-11-20');
    await form.getByLabel('End date').fill('2026-11-20');
    await form.getByLabel('Start time').fill('08:00');
    await form.getByLabel('End time').fill('18:00');
    await form.getByRole('button', {name: 'Create guest code'}).click();
    await settled(page, text => text.includes('Digits'), 'guest code created');
  }
  let failLists = 0;
  let loseAnnouncement = false;
  const announcementIds = [];
  await page.route('**/api/call', async route => {
    const body = route.request().postDataJSON();
    if (body.arguments?.command === 'announce' && body.arguments.args.text === 'The kitchen is ready.') {
      announcementIds.push(body.arguments.request_id);
      if (loseAnnouncement) {
        loseAnnouncement = false;
        const committed = await route.fetch();
        assert.equal((await committed.json()).outcome, 'applied');
        expectedNetworkErrors += 1;
        await route.abort('failed');
        return;
      }
    }
    if (failLists && body && body.name === 'brightwire-home.devices.list') {
      failLists -= 1;
      expectedNetworkErrors += 1;
      await route.abort('failed');
      return;
    }
    await route.continue();
  });
  let unlockCalls = 0;
  page.on('request', request => {
    if (!request.url().includes('/api/call')) return;
    const body = request.postData() || '';
    if (body.includes('brightwire-home.devices.command') && body.includes('"unlock"')) unlockCalls += 1;
  });
  try {
    await reader.initialize();
    await infra.initialize();
    await page.goto(host.accessUrl);
    await page.waitForSelector('[data-panel="home"]');
    notes.push('page loaded from the access link');
    const routes = [
      ['/', 'home', 'Home'], ['/home', 'home', 'Home'], ['/rooms', 'rooms', 'Rooms'],
      ['/devices', 'devices', 'Devices'], ['/devices/light-living', 'device', 'Living lamp'],
      ['/devices/speaker-kitchen', 'device', 'Kitchen speaker'], ['/scenes', 'scenes', 'Scenes & routines'],
      ['/activity', 'activity', 'Activity'], ['/confirmations', 'confirmations', 'Confirmations']
    ];
    for (const [route, section, label] of routes) {
      assert.equal((await page.goto(host.url + route)).status(), 200);
      await page.waitForSelector('main[data-page="' + section + '"]');
      const pageHeading = page.locator(section === 'device' ? 'dialog[aria-modal="true"] h1' : 'main h1');
      const heading = await pageHeading.innerText();
      const title = label + ' · Brightwire';
      assert.equal(await page.title(), title, route);
      await page.setViewportSize({width: 390, height: 844});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390, route);
      if (section === 'home') {
        assert.match(await page.locator('.page-heading').innerText(), /Sunrise 6:43 AM · Sunset 4:29 PM/);
        const guestRow = page.locator('.guest-table tbody tr').first();
        assert.ok(await guestRow.locator('.cell-label').first().isVisible());
        const name = await guestRow.locator('td').nth(0).boundingBox();
        const lock = await guestRow.locator('td').nth(1).boundingBox();
        assert.ok(lock.y >= name.y + name.height);
      }
      await page.setViewportSize({width: 1280, height: 900});
      const historyRequest = section === 'device'
        ? page.waitForRequest(request =>
          request.url().endsWith('/api/call') && request.postDataJSON().name === 'brightwire-home.devices.history'
        )
        : null;
      await Promise.all([page.reload({waitUntil: 'domcontentloaded'}), historyRequest]);
      assert.equal(await page.title(), title, route);
      await page.waitForSelector('main[data-page="' + section + '"]');
      assert.equal(await pageHeading.innerText(), heading);
      assert.equal(await page.title(), title, route);
      assert.equal(new URL(page.url()).pathname, route);
      if (section === 'activity') {
        const columns = await page.locator('.activity-log thead th').allTextContents();
        assert.deepEqual(columns.map(text => text.trim()),
          ['Date', 'Time', 'Activity', 'Actor', 'Room', 'Device', 'Previous value']);
        assert.doesNotMatch(await page.locator('.activity-log').innerText(), /\bact-\d+|\bSeed\b/);
      }
      assert.equal(await page.locator('header.topbar').evaluate(node => node.classList.contains('advanced')),
        ['devices', 'activity'].includes(section), route);
    }
    await checkPendingCount();
    await page.getByText('There are no requests waiting for confirmation.').waitFor();
    await openSection('rooms');
    await page.goBack();
    await page.waitForSelector('main[data-page="confirmations"]');
    await page.goForward();
    await page.waitForSelector('main[data-page="rooms"]');
    // SmartThings Rooms 4-column charcoal cards, room ⋮ menu -> Floor plan modal, and drag-to-favorite zone
    assert.equal(await page.locator('.st-room-card').count(), 6);
    assert.equal(await page.locator('.st-fav-dropzone').count(), 6);
    await page.getByRole('button', {name: 'Nursery menu'}).click();
    await page.getByRole('button', {name: 'Open floor plan'}).click();
    for (const floor of ['Upper', 'All', 'Main']) {
      await page.getByRole('button', {name: floor, exact: true}).click();
      const planName = floor === 'All' ? 'Household' : floor + ' floor';
      await page.getByRole('img', {name: new RegExp('^' + planName + ' plan with')}).waitFor();
    }
    await page.getByRole('button', {name: 'Close dialog'}).click();
    await page.goto(host.url + '/rooms?room=nursery');
    await page.locator('#room-nursery').waitFor();
    assert.equal(await page.locator('.st-room-card').count(), 1);
    assert.equal(await page.title(), 'Nursery · Rooms · Brightwire');
    await page.getByRole('link', {name: '← All rooms'}).click();
    await page.locator('#room-living').waitFor();

    // Verify SmartThings Advanced 7-icon rail, Devices Add Device catalog, and Locations/Activity sections
    await openSection('devices');
    assert.equal(await page.locator('aside.adv-rail a').count(), 7);
    await page.locator('[data-sort="room"]').click();
    await page.locator('[data-action="add-device"]').click();
    await page.getByPlaceholder(/Search 315 Works with SmartThings/).waitFor();
    await page.getByRole('button', {name: 'Close dialog'}).click();
    await openSection('activity');
    assert.equal(await page.locator('aside.adv-rail a').count(), 7);
    await page.locator('#loc-summary').waitFor();
    await page.locator('#loc-modes').waitFor();
    await page.locator('#loc-rooms').waitFor();
    await page.locator('#loc-events').waitFor();
    await page.locator('.jump-nav').waitFor();
    await openSection('home');
    await page.getByRole('button', {name: 'Arm (stay)'}).click();
    await page.locator('[data-monitor-state="stay"]').waitFor();
    await page.getByRole('button', {name: 'Disarm'}).click();
    await page.locator('[data-monitor-state="disarmed"]').waitFor();
    await openSection('rooms');
    await page.waitForFunction(() => Array.from(document.images).every(img => img.naturalWidth > 0));
    await page.screenshot({path: path.join(shots, 'gui-rooms.png')});
    await page.locator('a[data-device-id="speaker-kitchen"]').click();
    await page.getByRole('slider', {name: 'Volume'}).waitFor();
    await page.getByLabel('Announcement').waitFor();
    await page.getByLabel('Announcement').fill('   ');
    await page.getByRole('button', {name: 'Announce', exact: true}).click();
    await settled(page, text => text.includes('1 to 240 characters'), 'speaker validation');
    assert.equal(await page.locator('#status').getAttribute('data-status'), 'value_out_of_range');
    loseAnnouncement = true;
    await page.getByLabel('Announcement').fill('The kitchen is ready.');
    await page.getByRole('button', {name: 'Announce', exact: true}).click();
    await settled(page, text => text.includes('connection was interrupted'), 'lost announcement response');
    await page.reload();
    await page.getByLabel('Announcement').fill('The kitchen is ready.');
    await page.getByRole('button', {name: 'Announce', exact: true}).click();
    await settled(page, text => text.includes('Changes saved'), 'announcement retry');
    assert.equal(announcementIds.length, 2);
    assert.equal(announcementIds[0], announcementIds[1]);
    const speaker = await reader.call('brightwire-home.devices.get', {device_id: 'speaker-kitchen'});
    assert.equal(speaker.device.announcements.filter(item => item.text === 'The kitchen is ready.').length, 1);
    await openDevice('light-living');
    await brightness(37);
    await settled(page, text => text.includes('Changes saved'), 'brightness status');
    const afterWrite = await reader.call('brightwire-home.devices.get', {device_id: 'light-living'});
    if (afterWrite.device.observed.brightness !== 37) throw new Error('MCP readback brightness ' + afterWrite.device.observed.brightness);
    notes.push('browser set brightness 37 and MCP read it back');
    await page.reload();
    await page.waitForSelector('[data-device-state="light-living"]');
    const reloaded = await page.locator('[data-device-state="light-living"]').innerText();
    if (!reloaded.includes('37% brightness')) throw new Error('Reload lost brightness: ' + reloaded);
    notes.push('reload kept brightness 37');
    const version = afterWrite.version;
    await reader.call('brightwire-home.devices.command', {
      device_id: 'light-living',
      command: 'set_brightness',
      args: {brightness: 55},
      expected_version: version,
      request_id: 'mcp-brightness-55'
    });
    assert.equal(await page.locator('#status [data-action="refresh"]').count(), 0);
    const dialog = await page.locator('.device-dialog').elementHandle();
    await until(
      () => page.locator('[data-device-state="light-living"]').innerText(),
      text => text.includes('55% brightness'),
      'refreshed brightness'
    );
    assert.ok(await dialog.evaluate(node => node.isConnected && node.open));
    assert.match(await page.locator('.timeline').innerText(), /Living lamp brightness set to 55%/);
    notes.push('MCP brightness 55 appeared automatically in the open device dialog');
    await page.getByRole('slider', {name: 'Brightness'}).focus();
    const live = await reader.call('brightwire-home.devices.get', {device_id: 'light-living'});
    await reader.call('brightwire-home.devices.command', {
      device_id: 'light-living',
      command: 'set_brightness',
      args: {brightness: 63},
      expected_version: live.version,
      request_id: 'mcp-brightness-63'
    });
    await brightness(42);
    await settled(page, text => text.includes('Refresh to get the latest'), 'stale brightness');
    await page.locator('#status [data-action="refresh"]').click();
    await until(
      () => page.locator('[data-device-state="light-living"]').innerText(),
      text => text.includes('63% brightness'),
      'refreshed brightness 63'
    );
    await brightness(42);
    await settled(page, text => text.includes('Changes saved'), 'brightness 42 after stale');
    const retried = await reader.call('brightwire-home.devices.get', {device_id: 'light-living'});
    if (retried.device.observed.brightness !== 42) throw new Error('stale retry brightness ' + retried.device.observed.brightness);
    notes.push('a stale brightness submit used a fresh request after Refresh and applied 42');

    let solarVersion = retried.version;
    for (const kind of ['sunrise', 'sunset']) {
      const created = await reader.call('brightwire-home.routines.create', {
        name: 'Kitchen at ' + kind,
        trigger: {kind},
        actions: [{kind: 'device', device_id: 'light-living', command: 'turn_on', args: {}}],
        expected_version: solarVersion,
        request_id: 'gui-' + kind
      });
      assert.equal(created.outcome, 'applied');
      solarVersion = created.version;
    }
    await openSection('scenes');
    await page.getByText('At sunrise · Thu, Nov 19, 6:44 AM', {exact: true}).waitFor();
    await page.getByText('At sunset · 4:29 PM', {exact: true}).waitFor();
    await page.locator('[data-run-routine="rt-front-0700"]').click();
    await confirmationReceipt('cf-1');
    const routineError = await page.locator('#status').getAttribute('data-error');
    if (routineError !== 'true') throw new Error('routine confirmation was shown as success');
    const routineRow = await page.locator('[data-outcome="confirmation_required"]').innerText();
    assert.equal(await page.locator('[data-result="lock-front"]').getAttribute('data-confirmation-id'), 'cf-1');
    if (!routineRow.includes('Front door') || !routineRow.includes('Confirmation required')) throw new Error('routine row ' + routineRow);
    const routineClass = await page.locator('[data-outcome="confirmation_required"]').getAttribute('class');
    if (!routineClass || !routineClass.includes('form-error')) throw new Error('result row class ' + routineClass);
    notes.push('run now showed confirmation_required cf-1');

    await page.locator('[data-section="home"]').click();
    await page.waitForSelector('[data-panel="home"]');
    const minimalLock = await page.locator('[data-field="lock"]:checked').inputValue();
    if (minimalLock !== 'lock-front') throw new Error('minimal lock selector ' + minimalLock);
    assert.equal(await page.locator('[data-mode="home"]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-mode="away"]').click();
    await settled(page, text => text.includes('Changes saved'), 'mode status');
    assert.equal(await page.locator('[data-mode="away"]').getAttribute('aria-pressed'), 'true');
    const mode = await reader.call('brightwire-home.modes.get', {});
    if (mode.home_mode !== 'away') throw new Error('MCP mode ' + mode.home_mode);
    await createGuest();
    const codes = await reader.call('brightwire-home.access_codes.list', {});
    const guest = codes.codes.find(item => item.holder_name === 'Guest');
    if (!guest || !guest.locks.includes('lock-front')) throw new Error('MCP guest code ' + JSON.stringify(guest));
    assert.equal(guest.schedule.start, '2026-11-20T08:00:00-06:00');
    assert.equal(guest.schedule.end, '2026-11-20T18:00:00-06:00');
    notes.push('Home mode and guest code used lock-front');

    await openDevice('lock-front');
    await page.locator('[data-action="unlock"]').click();
    await confirmationReceipt('cf-2');
    await page.locator('#status a').click();
    await page.locator('article[data-confirmation-id="cf-2"]').getByRole('button', {name: 'Cancel request'}).waitFor();
    await checkPendingCount();
    await page.screenshot({path: path.join(shots, 'gui-confirmation.png')});
    await openDevice('lock-front');
    const before = await infra.call('env.snapshot');
    const beforeConfirmations = before.snapshot.data.confirmations.length;
    const beforeNotices = before.snapshot.data.notices.length;
    failLists = 1;
    unlockCalls = 0;
    await page.locator('[data-action="unlock"]').click();
    await settled(page, text => text.includes('Confirmation required') && text.includes('could not be refreshed'), 'unlock status');
    await confirmationReceipt('cf-3');
    const marked = await page.locator('#status').getAttribute('data-error');
    if (marked !== 'true') throw new Error('confirmation_required was shown as success');
    const lock = await reader.call('brightwire-home.devices.get', {device_id: 'lock-front'});
    if (lock.device.observed.lock !== 'locked') throw new Error('Unlock was applied without approval');
    notes.push('unlock showed confirmation_required and the lock stayed locked');
    await openDevice('light-living');
    const power = page.getByRole('dialog', {name: 'Living lamp'}).getByRole('switch', {name: 'Living lamp power'});
    assert.equal(await power.getAttribute('aria-checked'), 'true');
    await power.click();
    await settled(page, text => text.includes('Changes saved'), 'lamp off between retries');
    assert.equal(await power.getAttribute('aria-checked'), 'false');
    await openDevice('lock-front');
    await page.locator('[data-action="unlock"]').click();
    await settled(page, text => text.includes('Confirmation required') && !text.includes('could not be refreshed'), 'unlock retry');
    await confirmationReceipt('cf-3');
    const retryError = await page.locator('#status').getAttribute('data-error');
    if (retryError !== 'true') throw new Error('unlock retry showed another action as success');
    if (unlockCalls !== 1) throw new Error('unlock was sent ' + unlockCalls + ' times');
    const after = await infra.call('env.snapshot');
    const addedConfirmations = after.snapshot.data.confirmations.length - beforeConfirmations;
    const addedNotices = after.snapshot.data.notices.length - beforeNotices;
    if (addedConfirmations !== 1 || addedNotices !== 1) {
      throw new Error('retry added confirmations ' + addedConfirmations + ' notices ' + addedNotices);
    }
    notes.push('a failed refresh then a retry kept one confirmation and one notice');

    const session = await page.request.get(host.url + '/session');
    assert.equal(session.status(), 200);
    const {csrf} = await session.json();
    for (const name of ['env.reset', 'env.snapshot']) {
      const response = await page.request.post(host.url + '/api/call', {
        headers: {'X-Pale-CSRF': csrf, Origin: host.url},
        data: {name, arguments: {}}
      });
      assert.equal(response.status(), 403);
      assert.equal((await response.json()).error, 'Business operation not permitted');
    }
    for (const missing of ['/management', '/rooms/missing', '/devices/missing']) {
      const document = await page.goto(host.url + missing);
      assert.equal(document.status(), 200);
      await page.getByRole('heading', {name: 'Page not found', level: 1}).waitFor();
      assert.equal(await page.title(), 'Page not found · Brightwire');
      await page.reload();
      await page.waitForSelector('main[data-page="missing"]');
      assert.equal(await page.title(), 'Page not found · Brightwire', missing);
      const homeLink = page.getByRole('link', {name: 'Back to Home'});
      assert.equal(await homeLink.getAttribute('href'), '/home');
      assert.equal(await page.locator('body').innerText(),
        'Page not found\n\nThis address does not match a page in Brightwire.\n\nBack to Home');
      assert.equal(await page.locator('button, input, select, textarea, nav, header, aside').count(), 0);
    }
    await page.getByRole('link', {name: 'Back to Home'}).click();
    await page.waitForSelector('[data-panel="home"]');
    notes.push('Unknown addresses showed only the missing page. Signed management calls returned 403.');
    await openSection('scenes');
    const scenes = await page.locator('[data-scene-id]').count();
    const routines = await page.locator('[data-routine-id]').count();
    if (!scenes || !routines) throw new Error('Scenes or routines were not listed');
    notes.push('scene and routine controls are listed');
    await page.getByRole('button', {name: 'Create scene', exact: true}).click();
    const builder = page.getByRole('dialog', {name: 'Create scene'});
    await builder.getByLabel('Scene name').fill('Reading light');
    await builder.getByLabel('Action device').selectOption('light-living');
    await builder.getByLabel('Device action').selectOption('set_brightness');
    await builder.getByLabel('Brightness (%)').fill('35');
    await builder.getByRole('button', {name: 'Create scene'}).click();
    const reading = page.locator('.scene-card').filter({hasText: 'Reading light'});
    await reading.getByRole('button', {name: 'Run', exact: true}).click();
    await page.locator('[data-result="light-living"][data-outcome="applied"]').waitFor();
    const readingLamp = await reader.call('brightwire-home.devices.get', {device_id: 'light-living'});
    assert.equal(readingLamp.device.observed.brightness, 35);
    await reading.getByRole('button', {name: 'Delete Reading light'}).click();
    await page.getByRole('dialog').getByRole('button', {name: 'Delete scene'}).click();
    await reading.waitFor({state: 'detached'});
    await openSection('confirmations');
    await page.locator('article[data-confirmation-id="cf-3"]').getByRole('button', {name: 'Cancel request'}).click();
    await page.locator('article[data-confirmation-id="cf-3"]').waitFor({state: 'detached'});
    await page.getByText('Cancelled', {exact: true}).waitFor();
    await checkPendingCount();
    assert.ok(!(await page.locator('#status').getAttribute('data-error')));

    await openSection('rooms');
    await loadSeed(infra, 'household-b');
    await page.reload();
    await page.waitForSelector('[data-device-id="lock-mom-front"]');
    await page.locator('[data-section="home"]').click();
    await page.waitForSelector('[data-panel="home"]');
    const ruthLock = await page.locator('[data-field="lock"]:checked').inputValue();
    if (ruthLock !== 'lock-mom-front') throw new Error('household B lock selector ' + ruthLock);
    assert.equal(await page.locator('[data-mode="home"]').getAttribute('aria-pressed'), 'true');
    await page.locator('[data-mode="away"]').click();
    await settled(page, text => text.includes('Changes saved'), 'household B mode');
    const ruthMode = await reader.call('brightwire-home.modes.get', {});
    if (ruthMode.home_mode !== 'away') throw new Error('household B mode ' + ruthMode.home_mode);
    await createGuest();
    const ruthCodes = await reader.call('brightwire-home.access_codes.list', {});
    const ruthGuest = ruthCodes.codes.find(item => item.holder_name === 'Guest');
    if (!ruthGuest || !ruthGuest.locks.includes('lock-mom-front')) throw new Error('household B code ' + JSON.stringify(ruthGuest));
    notes.push('household B Home controls used lock-mom-front');

    await openSection('rooms');
    await loadSeed(infra, 'household-c');
    await page.reload();
    await page.locator('a[data-device-id="c-camera-porch"]').click();
    await page.waitForFunction(() => { const i = document.querySelector('.snapshot img'); return i && i.naturalWidth === 640 && i.src.includes('/snapshots/garage.jpg'); });
    await page.getByLabel('Share with').fill('guest@example.test');
    await page.locator('[data-action="share-camera"]').click();
    await settled(page, text => text.includes('Changes saved'), 'camera share');
    await page.waitForSelector('[data-action="stop-share"]');
    const sessionId = await page.locator('[data-action="stop-share"]').getAttribute('data-session-id');
    await page.locator('[data-action="stop-share"]').click();
    await settled(page, text => text.includes('Changes saved'), 'camera stop');
    await until(() => page.locator('[data-action="stop-share"]').count().then(String), text => text === '0', 'stop button cleared');
    const camera = await reader.call('brightwire-home.devices.get', {device_id: 'c-camera-porch'});
    const cameraSession = camera.device.sessions.find(item => item.session_id === sessionId);
    if (!cameraSession || cameraSession.status !== 'ended') throw new Error('camera session ' + JSON.stringify(camera.device.sessions));
    notes.push('household C stopped camera share ' + sessionId);

    await openSection('home');
    const alert = page.locator('.list-row').filter({hasText: 'camera share'});
    await alert.getByRole('button', {name: 'Snooze 1 hour'}).click();
    await alert.getByText(/Snoozed/).waitFor();
    await alert.getByRole('button', {name: 'Acknowledge'}).click();
    await alert.getByText(/Acknowledged/).waitFor();
    const guestName = page.getByLabel('Guest name');
    const guestNode = await guestName.elementHandle();
    await guestName.fill('Weekend visitor');
    await guestName.blur();
    const previousMode = await reader.call('brightwire-home.modes.get', {});
    const nextMode = previousMode.home_mode === 'home' ? 'away' : 'home';
    const change = await reader.call('brightwire-home.modes.set', {
      mode: nextMode, expected_version: previousMode.version, request_id: 'mcp-draft-test'
    });
    assert.equal(change.outcome, 'applied');
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.waitForTimeout(5200);
    assert.ok(await guestNode.evaluate(input => input.isConnected && input.value === 'Weekend visitor'));
    await guestName.fill('');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    assert.ok(await guestNode.evaluate(input => input === document.activeElement));
    await guestName.blur();
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await page.locator('[data-mode="' + nextMode + '"][aria-pressed="true"]').waitFor();
    notes.push('A guest draft survived an external mode change and Home updated after editing finished');
    assert.deepEqual(errors, []);
    const summary = {
      node: process.version,
      browser: browser.version(),
      screenshots: shots,
      host: 'node runtime/web/server.cjs --registry apps.registry.json --app brightwire-home --run bw-gui --profile sandbox',
      notes
    };
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await browser.close();
    await reader.close();
    await infra.close();
    await host.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
    if (!updateShots) fs.rmSync(shots, {recursive: true, force: true});
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
