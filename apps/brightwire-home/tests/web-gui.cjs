'use strict';
// Drives the web app in a browser and checks each change through MCP.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {start} = require('../../../runtime/web/server.cjs');
const {Client} = require('../../../runtime/client.cjs');
const {chromium} = require('playwright');
const {credentials} = require('../scripts/accounts.cjs');

const registry = path.resolve(__dirname, '../../../apps.registry.json');
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bw-gui-'));
const updateShots = process.argv.includes('--update-screenshots');
const shots = updateShots ? path.join(__dirname, '../contribution') : fs.mkdtempSync(path.join(os.tmpdir(), 'bw-gui-shots-'));
const hana = credentials('morales', 'Hana Morales');
const LEAKS = /\b(seed(ed)?|scenario|fixture|simulat\w*|synthetic|benchmark|evaluat\w*|assistant|undefined|NaN|null|\[object)\b/i;

async function main() {
  const host = await start({app: 'brightwire-home', registry, run: 'bw-gui', stateDir, profile: 'sandbox'});
  const reader = new Client('brightwire-home', 'agent', 'bw-gui', stateDir, 'bw-gui-reader', {registry});
  const infra = new Client('brightwire-home', 'infra', 'bw-gui', stateDir, 'bw-gui-infra', {registry, initialProfile: 'sandbox'});
  const browser = await chromium.launch({headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});
  const context = await browser.newContext({viewport: {width: 1440, height: 900}});
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [], notes = [];
  let allowedFailures = 0, n = 0;
  const watch = pg => {
    pg.on('pageerror', e => errors.push(e.message));
    pg.on('console', m => {
      if (m.type() !== 'error') return;
      if (allowedFailures && m.text().includes('net::ERR_FAILED')) { allowedFailures--; return; }
      errors.push(m.text());
    });
  };
  watch(page);

  const mcp = (name, args = {}) => reader.call('brightwire-home.' + name, args);
  const mcpWrite = async (name, args) => mcp(name, {...args, expected_version: (await mcp('account.session')).version, request_id: 'mcp-' + (++n)});
  const dev = async id => (await mcp('devices.get', {device_id: id})).device;
  const event = async (operation, payload) => {
    const s = await infra.call('env.snapshot');
    const out = await infra.call('env.apply_event', {expected_version: s.version, event: {event_id: 'gui-' + (++n), at: s.snapshot.virtual_now, operation, payload}});
    assert.equal(out.status, 'committed', JSON.stringify(out));
  };
  const loadSeed = async file => {
    const full = path.join(__dirname, '../fixtures', file);
    const data = require(full), binding = require(path.join(path.dirname(full), 'binding-' + path.basename(full)));
    const s = await infra.call('env.snapshot');
    const out = await infra.call('env.load_seed', {expected_version: s.version, request_id: 'seed-' + (++n), virtual_now: data.committed_through, data, binding, policies: s.snapshot.policies, bundle: s.snapshot.resources.bundle});
    assert.equal(out.status, 'ready');
  };

  const button = (name, scope = page) => scope.getByRole('button', {name, exact: true});
  const modal = () => page.locator('dialog.modal').last();
  const settle = () => page.waitForFunction(() => !document.body.dataset.busy);
  const go = async (route, name) => {
    assert.equal((await page.goto(host.url + route)).status(), 200);
    await page.waitForSelector(name ? 'main[data-page="' + name + '"]' : 'main');
  };
  const saved = async label => { const before = await page.locator('dialog.modal').count(); await button(label, modal()).click(); await page.waitForFunction(c => document.querySelectorAll('dialog.modal').length < c, before); await settle(); };
  const menu = async (opener, item) => { await page.getByRole('button', {name: opener}).first().click(); await page.getByRole('menuitem', {name: item}).click(); };
  const toast = code => page.locator('#status[data-code="' + code + '"]').waitFor();
  const clean = async where => { const text = await page.locator('body').innerText(); const hit = LEAKS.exec(text); assert.ok(!hit, where + ' shows "' + (hit && text.slice(Math.max(0, hit.index - 40), hit.index + 40)) + '"'); };
  const signIn = async ({email, password}) => {
    await page.getByLabel('Email address').fill(email);
    await button('Next').click();
    await page.getByLabel('Password', {exact: true}).fill(password);
    await button('Sign in').click();
    await page.waitForSelector('.topbar, .adv-top');
  };
  const signOut = async () => { await menu(/More options/, 'Sign out'); await page.waitForSelector('[data-page=signin]'); };
  const openDevice = async id => { await go('/devices/' + id, 'device'); return page.locator('.device-dialog'); };
  const poke = () => page.evaluate(() => window.dispatchEvent(new Event('focus')));

  try {
    await reader.initialize();
    await infra.initialize();

    // ----- sign in
    await page.goto(host.accessUrl);
    await page.waitForSelector('[data-page=signin]');
    assert.ok(!(await page.content()).includes(hana.email));
    await clean('sign in');
    await page.getByLabel('Email address').fill('nobody@example.com');
    await button('Next').click();
    await page.getByRole('alert').filter({hasText: "Couldn't find your account"}).waitFor();
    await button('Sign in with QR code').click();
    await modal().getByText('not available here').waitFor();
    await button('OK', modal()).click();
    await page.getByLabel('Email address').fill(hana.email);
    await button('Next').click();
    await page.getByLabel('Password', {exact: true}).fill('wrong-password1');
    await button('Sign in').click();
    await page.getByRole('alert').filter({hasText: 'Incorrect password'}).waitFor();
    assert.equal((await mcp('account.session')).signed_in, false);
    await page.getByLabel('Password', {exact: true}).fill(hana.password);
    await button('Sign in').click();
    await page.waitForSelector('[data-panel=home]');
    assert.equal((await mcp('account.session')).user.email, hana.email);
    notes.push('sign-in refuses unknown accounts and wrong passwords');

    // ----- routes
    assert.deepEqual(await page.locator('.tabs a').allInnerTexts(), ['Dashboard', 'Rooms', 'Automations']);
    assert.equal(await page.locator('.dash-card').count(), 3);
    const routes = [['/', 'home', 'Dashboard'], ['/home', 'home', 'Dashboard'], ['/rooms', 'rooms', 'Rooms'], ['/scenes', 'scenes', 'Automations'], ['/location', 'location', 'Manage location'],
      ['/members', 'members', 'Members'], ['/monitor', 'monitor', 'Home Monitor'], ['/access', 'access', 'Guest access'], ['/notifications', 'notifications', 'Notifications'],
      ['/confirmations', 'confirmations', 'Confirmations'], ['/history', 'history', 'History'], ['/energy', 'energy', 'Energy'], ['/automations/new', 'editor', 'Create routine']];
    const adv = [['/advanced', 'home'], ['/devices', 'devices'], ['/activity', 'locations'], ['/advanced/locations', 'locations'], ['/advanced/hubs', 'hubs'], ['/advanced/hubs/hub-main', 'hubs'],
      ['/advanced/devices/light-living', 'devices'], ['/advanced/scenes', 'scenes'], ['/advanced/scenes/sc-goodnight', 'scenes'], ['/advanced/rules', 'rules'], ['/advanced/rules/rt-lamps-1900', 'rules'], ['/advanced/apps', 'apps'], ['/advanced/apps/monitor', 'apps']];
    for (const [route, name, title] of [...routes, ...adv.map(([r, s]) => [r, 'advanced-' + s])]) {
      await go(route, name);
      if (title) assert.equal(await page.title(), title + ' · Brightwire');
      else assert.equal(await page.locator('.adv-top .tab').count(), 0);
      await clean(route);
      await page.setViewportSize({width: 390, height: 844});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth) <= 390, route + ' overflows at 390px');
      await page.setViewportSize({width: 1440, height: 900});
    }
    await go('/rooms', 'rooms');
    await page.getByRole('link', {name: 'Automations'}).click();
    await page.waitForSelector('main[data-page=scenes]');
    await page.goBack();
    await page.waitForSelector('main[data-page=rooms]');
    await page.screenshot({path: path.join(shots, 'gui-rooms.png')});
    for (const missing of ['/management', '/rooms/missing', '/devices/missing']) { await go(missing, 'missing'); assert.equal(await page.title(), 'Page not found · Brightwire'); }
    await page.setViewportSize({width: 1920, height: 1072});
    await go('/rooms', 'rooms');
    assert.equal(await page.locator('.rooms .column').count(), 5);
    assert.equal(Math.round((await page.locator('.room-card').first().boundingBox()).width), 352);
    await page.setViewportSize({width: 1440, height: 900});
    notes.push('every route loads, fits 390px and shows no internal wording');

    // ----- add, rename, move and remove a device
    await go('/devices', 'advanced-devices');
    assert.deepEqual(await page.locator('thead th').allInnerTexts(), ['Device Label', 'Device ID', 'Location', 'Hub', 'Room', 'Type', 'Exec', 'Battery', 'Status', 'Last Updated']);
    await page.locator('[data-sort=Room]').click();
    assert.equal(await page.locator('tbody tr').first().locator('td').nth(4).innerText(), 'Garage');
    await button('Add Device').click();
    await page.locator('.product').first().waitFor();
    await page.waitForFunction(() => document.querySelector('.product img')?.naturalWidth > 0);
    await page.locator('.cat', {hasText: 'Lighting'}).click();
    await modal().getByLabel('Search devices').fill('hue');
    await page.waitForFunction(() => [...document.querySelectorAll('.product')].every(b => /hue/i.test(b.getAttribute('aria-label'))));
    await page.locator('.product').first().click();
    await page.getByLabel('Device name').fill('Desk lamp');
    await modal().getByLabel('Room').selectOption('kitchen');
    await saved('Add device');
    const added = (await mcp('devices.list')).devices.find(d => d.name === 'Desk lamp');
    assert.ok(added && added.room_id === 'kitchen' && added.capabilities.length);
    const id = added.device_id;
    await page.locator('tr[data-device-id="' + id + '"]').waitFor();
    await go('/rooms', 'rooms');
    await page.locator('#room-kitchen [data-device-id="' + id + '"]').waitFor();
    await page.locator('#room-kitchen [data-device-id="' + id + '"]').dragTo(page.locator('#room-kitchen .drop'));
    await page.locator('#room-kitchen .fav-zone [data-device-id="' + id + '"]').waitFor();
    assert.ok((await mcp('favorites.list')).favorites.includes(id));
    await button('Turn on Desk lamp').click();
    await button('Turn off Desk lamp').waitFor();
    assert.equal((await dev(id)).observed.power, 'on');

    // A second browser sees the same state.
    const other = await context.newPage();
    watch(other);
    await other.goto(host.url + '/home');
    await other.locator('[data-room=kitchen] [data-device-id="' + id + '"]').waitFor();
    await other.close();

    let dlg = await openDevice(id);
    await button('Device settings', dlg).click();
    await modal().getByLabel('Device name').fill('Study lamp');
    await modal().getByLabel('Room').selectOption('garage');
    await saved('Save');
    await dlg.getByRole('heading', {name: 'Study lamp'}).waitFor();
    assert.deepEqual([(await dev(id)).name, (await dev(id)).room_id], ['Study lamp', 'garage']);
    await go('/devices', 'advanced-devices');
    await button('Create Device Group').click();
    await modal().getByLabel('Group name').fill('Evening lights');
    await modal().getByLabel(/Study lamp/).check();
    await modal().getByLabel(/Primary lamp/).check();
    await saved('Create');
    await button('Turn off').click();
    await button('Turn on').waitFor();
    assert.equal((await mcp('groups.list')).groups[0].device_ids.length, 2);
    assert.equal((await dev(id)).observed.power, 'off');
    await button('Delete Garage door').click();
    await clean('delete dialog');
    await saved('Remove');
    assert.equal((await mcp('devices.get', {device_id: 'garage-main'})).status, 'device_not_found');
    await page.locator('tr[data-device-id=garage-main]').waitFor({state: 'detached'});
    notes.push('a device added in the browser is found on Devices, Rooms, a second browser and MCP; a seeded device can be deleted');

    // ----- rooms and modes
    await go('/rooms', 'rooms');
    await menu('Add', 'Add room');
    await modal().getByLabel('Room name').fill('Attic');
    await saved('Add');
    await page.locator('.room-card h2', {hasText: 'Attic'}).waitFor();
    await menu('Attic menu', 'Rename room');
    await modal().getByLabel('Room name').fill('Loft');
    await saved('Save');
    await page.locator('.room-card h2', {hasText: 'Loft'}).waitFor();
    assert.ok((await mcp('rooms.list')).rooms.some(r => r.name === 'Loft'));
    await go('/activity', 'advanced-locations');
    await button('Add Mode').click();
    await modal().getByLabel('Mode name').fill('Vacation');
    await saved('Add');
    await page.getByLabel('Current Mode').selectOption({label: 'Vacation'});
    await settle();
    assert.equal((await mcp('modes.get')).home_mode, 'vacation');
    await page.getByLabel('Current Mode').selectOption({label: 'Home'});
    await settle();
    await button('Delete Vacation').click();
    await saved('Delete');
    await page.getByLabel('C°').check();
    await settle();
    assert.equal((await mcp('locations.list')).locations[0].temperature_scale, 'C');
    await page.getByLabel('F°').check();
    await settle();

    // ----- events
    const events = page.locator('table[aria-label=Events]');
    assert.equal(await events.locator('th').count(), 9);
    await page.locator('#events select').selectOption('100');
    const cells = await events.locator('tbody td').allInnerTexts();
    assert.ok(cells.length > 90 && cells.every(c => c.trim() && !/null|undefined/.test(c)));
    await button('Load More').click();
    await settle();
    await page.locator('#events .pager').getByText(/of [2-9]\d\d/).waitFor();
    const [file] = await Promise.all([page.waitForEvent('download'), button('Download Events').click()]);
    assert.equal(file.suggestedFilename(), 'events.csv');
    notes.push('rooms and modes appear everywhere; events show one changed value per row');

    // ----- device controls
    dlg = await openDevice('light-living');
    await dlg.getByRole('slider', {name: 'Dimmer'}).fill('37');
    await settle();
    assert.equal((await dev('light-living')).observed.brightness, 37);
    await dlg.locator('.timeline').getByText('Dimmer: 37%').first().waitFor();
    await mcpWrite('devices.command', {device_id: 'light-living', command: 'set_brightness', args: {brightness: 55}});
    await poke();
    await dlg.locator('.timeline').getByText('Dimmer: 55%').first().waitFor();
    await mcpWrite('devices.command', {device_id: 'light-living', command: 'set_brightness', args: {brightness: 60}});
    await dlg.getByRole('switch', {name: 'Living lamp power'}).click();
    await toast('stale_version');
    await dlg.getByRole('switch', {name: 'Living lamp power'}).click();
    await settle();
    assert.equal((await dev('light-living')).observed.power, 'off');
    await button('Done', dlg).click();
    await page.waitForSelector('main[data-page=rooms]');

    dlg = await openDevice('thermo-main');
    await button('Raise temperature', dlg).click();
    await settle();
    assert.equal((await dev('thermo-main')).observed.setpoint, 71);

    dlg = await openDevice('speaker-kitchen');
    const ids = [];
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (body.arguments.command === 'announce') {
        ids.push(body.arguments.request_id);
        if (ids.length === 1) { await route.fetch(); allowedFailures++; return route.abort('failed'); }
      }
      return route.continue();
    });
    await dlg.getByLabel('Announcement').fill('Dinner is ready');
    await button('Play', dlg).click();
    await toast('network');
    await button('Play', dlg).click();
    await toast('applied');
    await page.unroute('**/api/call');
    assert.equal(ids[0], ids[1]);
    assert.equal((await dev('speaker-kitchen')).announcements.filter(a => a.text === 'Dinner is ready').length, 1);

    dlg = await openDevice('camera-nursery');
    assert.equal(await dlg.locator('.camera img').count(), 0);
    await dlg.getByRole('switch', {name: 'Privacy mode'}).click();
    await page.waitForFunction(() => { const i = document.querySelector('.camera img'); return i && i.naturalWidth > 0 && i.src.endsWith('/snapshots/nursery.jpg'); });
    await button('Share', dlg).click();
    await modal().getByLabel('Share with').fill('guest@example.com');
    await saved('Share');
    await button('Stop', dlg).click();
    await button('Stop', dlg).waitFor({state: 'detached'});
    await dlg.getByRole('switch', {name: 'Privacy mode'}).click();
    await dlg.getByText('Privacy mode is on').waitFor();
    assert.equal(await dlg.locator('.camera img').count(), 0);

    dlg = await openDevice('lock-front');
    await button('Unlock', dlg).click();
    await settle();
    assert.equal((await dev('lock-front')).observed.lock, 'unlocked');
    await button('Add code', dlg).click();
    await modal().getByLabel('Guest name').fill('Rosa Lind');
    await modal().getByRole('radio', {name: 'Repeating'}).click();
    await button('Create code', modal()).click();
    assert.match(await page.locator('.digits').innerText(), /^\d{6}$/);
    await button('Done', modal()).click();
    const code = (await mcp('access_codes.list')).codes.find(c => c.holder_name === 'Rosa Lind');
    assert.equal(code.schedule.kind, 'recurring');
    await go('/access', 'access');
    await button('Edit schedule for Rosa Lind').click();
    await modal().getByRole('radio', {name: 'Always'}).click();
    await saved('Save');
    await button('Delete code for Rosa Lind').click();
    await saved('Delete');
    assert.equal((await mcp('access_codes.list')).codes.find(c => c.code_id === code.code_id).status, 'revoked');
    notes.push('device dialogs, live updates, stale and lost writes, privacy mode, sharing and lock codes work');

    // ----- Home Monitor, notifications
    await go('/home', 'home');
    await button('Arm (away)').click();
    await page.locator('[data-monitor-state=away]').waitFor();
    await event('sensor.change', {device_id: 'contact-front', state: 'open'});
    await poke();
    await page.locator('.monitor.alarm').waitFor();
    await go('/monitor', 'monitor');
    await button('Dismiss').click();
    await page.getByText('No active alarms.').waitFor();
    assert.equal((await mcp('monitor.get')).alarms.length, 0);
    await page.getByRole('radio', {name: 'Disarmed'}).click();
    await page.locator('[data-monitor-state=disarmed]').waitFor();
    await go('/notifications', 'notifications');
    await button('Snooze 1 hour').first().click();
    await page.getByText(/Snoozed until/).waitFor();
    await button('Acknowledge').first().click();
    await page.getByText('Acknowledged').first().waitFor();

    // ----- members
    await go('/members', 'members');
    await button('Invite member').click();
    await modal().getByLabel('Email address').fill('sam@example.com');
    await modal().getByLabel('Name').fill('Sam Ortiz');
    await saved('Send invitation');
    const [inv] = (await mcp('invitations.list')).invitations;
    await event('invitation.accepted', {invitation_id: inv.invitation_id});
    await poke();
    await button('Remove Sam Ortiz').click();
    await saved('Remove');
    assert.ok(!(await mcp('members.list')).members.some(m => m.name === 'Sam Ortiz'));

    // ----- automations
    await go('/scenes', 'scenes');
    await page.getByRole('link', {name: 'Create routine'}).click();
    await button('Add what will trigger this routine.').click();
    await page.getByRole('button', {name: /^Time Example/}).click();
    await page.getByLabel('Time', {exact: true}).fill('21:30');
    await button('Sunday').click();
    await button('Done').click();
    await button('Add condition').click();
    await page.locator('.opt', {hasText: 'Location mode'}).click();
    await page.getByLabel('Home', {exact: true}).check();
    await button('Done').click();
    await button('Add what this routine will do.').click();
    await page.locator('.opt', {hasText: 'Control devices'}).click();
    await page.getByLabel('Primary lamp').check();
    await button('Next').click();
    await page.getByLabel('Turn on', {exact: true}).check();
    await page.getByRole('switch', {name: 'Dimmer'}).click();
    await page.getByRole('slider', {name: 'Dimmer'}).fill('40');
    await button('Done').click();
    await button('Add action').click();
    await page.locator('.opt', {hasText: 'Notify someone'}).click();
    await page.getByLabel('Send notification to members').fill('Lights are on');
    await button('Done').click();
    await button('Test routine actions').click();
    await toast('applied');
    assert.equal((await dev('light-primary')).observed.brightness, 40);
    await button('Save').click();
    await modal().getByLabel('Routine name').fill('Evening glow');
    await modal().getByRole('radio', {name: 'moon'}).click();
    await saved('Save');
    const card = page.locator('.routine-card', {hasText: 'Evening glow'});
    await card.waitFor();
    let routine = (await mcp('routines.list')).routines.find(r => r.name === 'Evening glow');
    assert.deepEqual(routine.trigger, {kind: 'clock', time: '21:30'});
    assert.equal(routine.conditions.length, 2);
    assert.equal(routine.actions.length, 3);
    assert.equal(routine.icon, 'moon');
    await card.getByRole('link').click();
    await button('Remove Send notification to members').click();
    await page.locator('.opt', {hasText: '9:30 PM'}).click();
    await page.getByRole('radio', {name: 'Sunset'}).click();
    await button('Done').click();
    await button('Save').click();
    await saved('Save');
    await card.getByText(/Sunset/).waitFor();
    routine = (await mcp('routines.get', {routine_id: routine.routine_id})).routine;
    assert.equal(routine.trigger.kind, 'sunset');
    assert.equal(routine.actions.length, 2);
    await card.getByRole('switch').click();
    await settle();
    assert.equal((await mcp('routines.get', {routine_id: routine.routine_id})).routine.enabled, false);
    await menu('Evening glow options', 'Delete');
    await saved('Delete');
    await card.waitFor({state: 'detached'});

    await page.getByRole('link', {name: 'Create scene'}).click();
    await button('Add what this scene will do.').click();
    await page.locator('.opt', {hasText: 'Change security mode'}).click();
    await page.getByLabel('Armed (stay)').check();
    await button('Done').click();
    await button('Save').click();
    await modal().getByLabel('Scene name').fill('Settle in');
    await saved('Save');
    await button('Run Settle in').click();
    await page.locator('#status', {hasText: 'Settle in ran'}).waitFor();
    assert.equal((await mcp('monitor.get')).state, 'stay');
    notes.push('routines and scenes are created, tested, edited, run and deleted');

    // ----- hubs and locations
    await go('/advanced/hubs/hub-main', 'advanced-hubs');
    await button('Reboot Hub').click();
    await saved('Reboot');
    assert.ok((await mcp('hubs.list')).hubs[0].last_reboot_at);
    await go('/home', 'home');
    await page.locator('.home-pill').click();
    await page.getByRole('menuitem', {name: 'Add location'}).click();
    await modal().getByLabel('Location name').fill('Lake cabin');
    await saved('Add');
    await page.getByText('Welcome home').waitFor();
    await page.locator('.home-pill').click();
    await page.getByRole('menuitem', {name: 'Morales home'}).click();
    await page.locator('.dash-card').nth(1).waitFor();

    // ----- management calls stay closed; reset clears everything
    const {csrf} = await (await page.request.get(host.url + '/session')).json();
    const denied = await page.request.post(host.url + '/api/call', {headers: {'X-Pale-CSRF': csrf, Origin: host.url}, data: {name: 'env.reset', arguments: {}}});
    assert.equal(denied.status(), 403);
    const snap = await infra.call('env.snapshot');
    assert.equal((await infra.call('env.reset', {expected_version: snap.version})).status, 'ready');
    await poke();
    await page.waitForSelector('[data-page=signin]');
    assert.equal((await mcp('devices.list')).devices.length, 13);

    // ----- forgotten password and sign up
    await page.getByLabel('Email address').fill(hana.email);
    await button('Next').click();
    await button('Forgot password?').click();
    await button('Continue').click();
    const reset = await page.locator('.mail-note [data-code]').getAttribute('data-code');
    await page.getByLabel('Verification code').fill(reset);
    await button('Verify').click();
    await page.getByLabel('New password', {exact: true}).fill('fresh-start-42');
    await page.getByLabel('Confirm password', {exact: true}).fill('fresh-start-42');
    await button('Reset password').click();
    await page.getByText('Your password has been reset').waitFor();
    await signIn({email: hana.email, password: 'fresh-start-42'});
    await signOut();
    await button('Create account').click();
    await button('Create account for myself').click();
    await page.getByLabel('Brightwire Service Terms and Conditions').check();
    await page.getByLabel('Notice of Financial Incentives').check();
    await button('Agree').click();
    await page.getByLabel('Email', {exact: true}).fill('robin@example.com');
    await page.getByLabel('Password', {exact: true}).fill('new-home-2026');
    await page.getByLabel('Confirm password', {exact: true}).fill('new-home-2026');
    await page.getByLabel('First name').fill('Robin');
    await page.getByLabel('Last name').fill('Vale');
    await page.getByLabel('Month').selectOption('4');
    await page.getByLabel('Day').fill('12');
    await page.getByLabel('Year').fill('1990');
    await page.getByLabel('ZIP code').fill('60601');
    await button('Next').click();
    await page.getByText('Welcome home').waitFor();
    assert.equal((await mcp('devices.list')).devices.length, 0);
    for (const [route, name] of routes) { await go(route, name); await clean('empty ' + route); }
    for (const [route, s] of adv.filter(([r]) => r.split('/').length < 4)) await go(route, 'advanced-' + s);
    notes.push('password reset, sign out and sign up with an empty home work');

    // ----- an account with limited permissions
    await loadSeed('household-b.json');
    await go('/rooms', 'signin');
    await signIn(credentials('adler', 'Ruth Adler'));
    dlg = await openDevice('lock-mom-front');
    await button('Unlock', dlg).click();
    await toast('confirmation_required');
    assert.equal((await dev('lock-mom-front')).observed.lock, 'locked');
    await page.locator('#status a').click();
    await page.locator('[data-confirmation-id]').waitFor();
    await clean('confirmations');
    await page.screenshot({path: path.join(shots, 'gui-confirmation.png')});
    await button('Cancel request').click();
    await page.getByText('Cancelled', {exact: true}).waitFor();

    // ----- a generated household with two locations
    const entry = require('../contribution/households.json').find(e => e.locations.length === 2);
    await loadSeed(entry.seed.replace(/^fixtures\//, ''));
    await go('/home', 'signin');
    await signIn(credentials(entry.household, entry.owner));
    for (const [route, name] of routes) { await go(route, name); await clean(route); }
    for (const d of (await mcp('devices.list')).devices) {
      await openDevice(d.device_id);
      await clean(d.name);
    }
    for (const r of (await mcp('routines.list')).routines) await go('/automations/routine/' + r.routine_id, 'editor');
    await go('/advanced/locations', 'advanced-locations');
    assert.equal(await page.locator('tbody tr').count(), 2);
    await go('/advanced/locations/' + entry.locations[1], 'advanced-locations');
    await page.locator('#summary').waitFor();
    assert.equal((await mcp('locations.list')).active_location_id, entry.locations[1]);
    notes.push('limited permissions and a generated two-location household work');

    assert.deepEqual(errors, []);
    console.log(JSON.stringify({node: process.version, browser: browser.version(), notes}, null, 2));
  } catch (err) {
    await page.screenshot({path: path.join(os.tmpdir(), 'bw-gui-failure.png')}).catch(() => {});
    if (errors.length) console.error(errors);
    throw err;
  } finally {
    await browser.close();
    await reader.close();
    await infra.close();
    await host.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
    if (!updateShots) fs.rmSync(shots, {recursive: true, force: true});
  }
}
main().catch(err => { console.error(err); process.exitCode = 1; });
