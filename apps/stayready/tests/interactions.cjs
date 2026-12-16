'use strict';
// Black-box regressions for the December 14 and 15 reviews. Two tabs share the same
// Web Host. Only the independent clients change the world outside the GUI.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const engine = process.argv[2] || 'chromium';
assert(['chromium','firefox','webkit'].includes(engine), 'Choose chromium, firefox or webkit');
const browserType = require('playwright')[engine];
const app = path.resolve(__dirname, '..');
const runtime = path.resolve(process.env.PALE_RUNTIME_ROOT || path.join(app, '../../runtime'));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {inputDigest, sha256} = require('../scripts/delivery-input.cjs');
const baseline = require('../fixtures/minimal.json');
const policies = require('../fixtures/policies.json');
const out = process.env.STAYREADY_REPORT_DIR
  ? path.resolve(process.env.STAYREADY_REPORT_DIR, 'interactions')
  : fs.mkdtempSync(path.join(os.tmpdir(), 'stayready-interactions-'));
assert(out !== app && !out.startsWith(app + path.sep));
fs.mkdirSync(out, {recursive:true});
const run = 'interaction-review';
const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'stayready-host-'));
const registry = path.join(app, 'web.registry.json');
const desktop = {width:1280, height:900}, phone = {width:390, height:844};
const report = {schema:'stayready.interactions.v1', profile:'scenario', checks:[], screenshots:[], errors:[], passed:false};
report.inputs = {gui_sha256:inputDigest(path.join(app,'gui')), driver_sha256:sha256(fs.readFileSync(__filename))};
const initial = '2026-12-01T18:00:00Z';
const outage = {
  event_id:'access-cover-unavailable', operation:'stayready.service_unavailable', at:'2026-12-01T18:10:00Z',
  payload:{
    target:{need_id:'need-access-person-1', commitment_terms:baseline.commitments[0].terms,
      confirmed_in:{from:'2026-11-30T00:00:00Z',until:'2026-12-01T00:00:00Z'}},
    effective_at:'2026-12-01T18:10:00Z', reason:'Step-free assistance is temporarily unavailable.'
  }
};
let host, browser, context, infra, agent, page;
const inspect = async () => {
  const result = await agent.call('stayready.inspect');
  assert.equal(result.status, 'ok');
  return result;
};
async function load(name, policy = policies) {
  const result = await infra.call('env.load_seed', {
    expected_version:(await inspect()).version, data:baseline, policies:policy,
    virtual_now:initial, request_id:'interactions-' + name
  });
  assert.equal(result.status, 'ready');
}
function pass(item, name, details) {
  report.checks.push({item, name, passed:true, details});
  console.log('PASS ' + name);
}
const byName = (name, tab = page) => tab.getByRole('button', {name, exact:true});
const click = (name, tab) => byName(name, tab).click();
async function ready(route, tab = page) {
  await tab.locator('body[data-route="' + route + '"] .workspace[aria-busy=false]').waitFor();
  assert.equal(new URL(tab.url()).hash, '#' + route);
  assert.doesNotMatch(route, /person-|hotel-request-|commitment-/);
  assert(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route);
}
async function visit(route, tab = page, expected = route) {
  await tab.goto(host.url + '/#' + route);
  await ready(expected, tab);
}
async function follow(name, route, tab = page) {
  await click(name, tab);
  await ready(route, tab);
}
async function focused(name) {
  assert(await byName(name).evaluate(control => document.activeElement === control), name);
}
async function capture(file, tab = page) {
  await tab.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map(img => img.decode()));
  });
  // Only the delivery run takes screenshots. Playwright's WebKit capture
  // injects an inline stylesheet, which the public Host correctly blocks.
  if (engine !== 'chromium') return;
  const route = new URL(tab.url()).hash;
  const viewport = tab.viewportSize();
  await tab.screenshot({path:path.join(out, file), fullPage:true});
  report.screenshots.push({file, route, viewport});
}
function watch(tab) {
  tab.setDefaultTimeout(8000);
  tab.on('pageerror', error => report.errors.push(error.message));
  tab.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
  tab.on('requestfailed', request => report.errors.push('Failed ' + new URL(request.url()).pathname));
  tab.on('response', response => { if (response.status() >= 400) report.errors.push(response.status() + ' ' + new URL(response.url()).pathname); });
  tab.on('request', request => {
    if (new URL(request.url()).origin !== new URL(host.url).origin) report.errors.push('Non-local request');
  });
}

async function favicon() {
  // Headless browsers can skip the automatic tab icon request.
  const links = await page.locator('link[rel~="icon"]').evaluateAll(nodes => nodes.map(node => node.href));
  assert.deepEqual(links, [host.url + '/favicon.ico']);
  const response = await page.request.get(links[0], {maxRedirects:0});
  assert.equal(response.status(), 200);
  assert.equal(response.headers()['content-type'], 'image/x-icon');
  await page.evaluate(async url => {
    const image = new Image();
    image.src = url;
    await image.decode();
  }, links[0]);
  pass('favicon', 'The tab icon loads from /favicon.ico and decodes on the public Web Host');
}

async function navigation() {
  const status = page.locator('#status');
  const hero = page.locator('.booking-photo');
  assert.equal(await hero.locator('img').getAttribute('alt'), baseline.property.name);
  assert.equal(await hero.locator('img').getAttribute('src'), '/media/property-harbor-lantern.jpg');
  assert((await hero.innerText()).includes(baseline.property.address));
  pass(12, 'The banner shows the booked hotel exterior, name and address');
  await follow('Refresh', '/stay');
  assert.match(await status.innerText(), /up to date/);
  await follow('Requests & replies', '/requests');
  assert.equal(await status.innerText(), '');
  await page.locator('[data-record-id=history]').click();
  await ready('/activity');
  assert.equal(await status.innerText(), '');
  pass(2, 'Refresh feedback ends on the first navigation and does not return on Activity');
  await visit('/nonsense');
  assert.equal(await page.locator('.booking-toolbar strong').innerText(), 'Page not found');
  assert.equal(await page.title(), 'Page not found · StayReady');
  await follow('Return to your stay', '/stay');
  pass(3, 'The missing-page toolbar and title agree and recovery works');
  await follow('Choose services', '/services');
  assert.equal(await page.locator('.service-row').count(), 4);
  pass(5, 'Choose services shows all service choices and arrangements');
  await follow('Access options', '/services/access');
  for (const route of ['/services/access', '/services/breakfast']) {
    await visit(route);
    for (const name of ['Alex Morgan', 'Jamie Chen']) assert((await page.locator('#records').innerText()).includes(name));
  }
  await page.setViewportSize(phone);
  await visit('/services/access');
  await capture('access-overview.png');
  pass(11, 'Direct access and breakfast overviews both offer the two current guests');
  await visit('/services/access/person-1', page, '/services/access/1');
  await page.reload();
  await ready('/services/access/1');
  await follow('Edit preferences', '/services/access/1/edit');
  const version = (await inspect()).version;
  const start = page.locator('input[name=window_start]'), end = page.locator('input[name=window_end]');
  const invalid = [
    ['2026-12-01T19:00', '2026-12-01T18:59', end, /Until.*after.*Access needed from/],
    ['2026-12-01T19:00', '2026-12-01T19:00', end, /Until.*after.*Access needed from/],
    ['2026-12-01T14:59', '2026-12-02T10:00', start, /Access needed from.*check-in.*15:00/],
    ['2026-12-01T15:00', '2026-12-03T12:01', end, /Until.*check-out.*12:00/]
  ];
  for (const [from, until, field, rule] of invalid) {
    await start.fill(from);
    await end.fill(until);
    await click('Save preferences');
    assert.match(await page.locator('dialog [role=alert]').innerText(), rule);
    assert(await field.evaluate(input => input === document.activeElement && input.getAttribute('aria-invalid') === 'true'
      && document.getElementById(input.getAttribute('aria-describedby'))?.getAttribute('role') === 'alert'));
    assert.deepEqual((await inspect()).version, version);
  }
  await capture('access-bounds.png');
  await follow('Close', '/services/access/1');
  await focused('Edit preferences');
  pass(7, 'Reversed, equal, early and late access windows identify the field, focus it and do not write');
}

async function missingArrangements() {
  const before = await inspect();
  const status = page.locator('#status');
  const previews = [];
  const recordPreview = request => {
    if (request.url().endsWith('/api/call') && request.postDataJSON()?.name === 'stayready.request.preview')
      previews.push(request.url());
  };
  page.on('request', recordPreview);
  for (const service of ['/services/arrival', '/services/access/2', '/services/breakfast/2']) {
    for (const action of ['change', 'cancel']) {
      await visit('/services');
      await visit(service + '/' + action, page, service);
      assert.equal(await status.innerText(), 'There is no confirmed arrangement to ' + action + '.');
      assert.equal(await page.locator('dialog[open], .request-review').count(), 0);
      assert(await byName('Review request').isVisible());
      if (service === '/services/arrival' && action === 'change') await capture('no-arrangement.png');
      await page.goBack();
      await ready('/services');
      await page.goForward();
      await ready(service);
      assert.equal(await status.innerText(), '');
    }
  }
  page.off('request', recordPreview);
  assert.deepEqual(previews, []);
  assert.deepEqual((await inspect()).version, before.version);
  pass('missing-arrangement', 'Without a confirmed arrangement, change and cancel links return to the service without a preview or write');
}

async function historyAndFocus() {
  const version = (await inspect()).version;
  await visit('/stay');
  await page.locator('[data-record-id=policies]').click();
  await ready('/hotel');
  await follow('See all photos', '/hotel/photos/exterior');
  const size = await page.evaluate(() => history.length);
  await follow('Next photo', '/hotel/photos/room');
  await focused('Next photo');
  await page.getByLabel('Choose photo').selectOption('continental');
  await ready('/hotel/photos/continental');
  assert.equal(await page.evaluate(() => history.length), size);
  await page.keyboard.press('Escape');
  await ready('/hotel');
  await focused('See all photos');
  await page.goBack();
  await ready('/stay');
  await page.goForward();
  await ready('/hotel');
  await follow('View room photo', '/hotel/photos/room');
  await follow('Back to hotel', '/hotel');
  await focused('View room photo');
  await follow('View larger map', '/hotel/map');
  await follow('Zoom in', '/hotel/map/zoom');
  await follow('Back to hotel', '/hotel');
  await focused('View larger map');
  for (const command of ['Close','Escape']) {
    await follow('Plan a late arrival', '/services/arrival');
    await follow('Review request', '/services/arrival/review');
    if (command === 'Close') await click(command);
    else await page.keyboard.press(command);
    await ready('/services/arrival');
    await focused('Review request');
    await page.goBack();
    await ready('/hotel');
  }
  assert.deepEqual((await inspect()).version, version);
  pass(6, 'Close, Escape and Back exit the review or gallery without replaying gallery steps or writing');
  pass(9, 'Photo, map, review and edit controls regain focus after the surface closes');
}

async function conflictingReviews() {
  await page.setViewportSize(desktop);
  const other = await context.newPage();
  await other.setViewportSize(phone);
  const review = '/arrangements/1/cancel';
  await visit('/arrangements/commitment-baseline-access/cancel', page, review);
  await visit(review, other);
  await follow('Send cancellation request', '/requests/1');
  const committed = await inspect();
  await click('Send cancellation request', other);
  const message = other.locator('.request-review [role=alert][data-code=stale_version]');
  await message.waitFor();
  assert.match(await message.innerText(), /changed while you were working/);
  assert.doesNotMatch(await message.innerText(), /dialog/i);
  assert(await byName('Send cancellation request', other).isDisabled());
  await capture('second-tab-conflict.png', other);
  await follow('Review latest details', '/arrangements', other);
  assert.match(await other.locator('#records').innerText(), /Sent · awaiting hotel/);
  assert.equal(committed.view.requests.length, 1);
  assert.deepEqual((await inspect()).version, committed.version);
  await other.close();
  pass(4, 'A stale second tab cannot resubmit and can return to current arrangements in one click');

  await follow('Your stay', '/stay');
  await follow('Choose services', '/services');
  await page.locator('[data-record-id=need-breakfast-person-2]').click();
  await ready('/services/breakfast/2');
  await follow('Review request', '/services/breakfast/2/review');
  await follow('Send to hotel', '/requests/2');
  assert.match(await page.locator('#status').innerText(), /Request sent to the hotel.*Awaiting a reply/);
  assert.equal(await page.locator('.request-status').innerText(), 'Sent · awaiting hotel');
  pass(10, 'A send receipt names the hotel and makes clear that a reply is pending');
  const mornings = 'Wed 2 Dec · Thu 3 Dec';
  for (const box of ['.request-summary', '#stay-summary']) assert((await page.locator(box).innerText()).includes(mornings));
  await capture('breakfast-sent.png');
  await visit('/services/breakfast');
  assert((await page.locator('#records').innerText()).includes(mornings));
  pass(13, 'Breakfast cards, summary and thread use the same ordered weekday and date labels');
  const saved = await inspect();
  const breakfast = saved.view.requests[1];
  await visit('/requests/' + breakfast.id, page, '/requests/2');
  await follow('Withdraw request', '/requests/2/withdraw');
  await follow('Close', '/requests/2');
  await focused('Withdraw request');
  await page.reload();
  await ready('/requests/2');
  assert((await page.locator('.request-summary').innerText()).includes(mornings));
  await visit('/requests/1');
  assert.equal(await page.locator('.detail .kicker').textContent(), 'Cancellation request');
  pass(8, 'Legacy links normalize to stable numbers, including after new requests and reload');
  return {saved, breakfast};
}

async function outsideChanges({saved, breakfast}) {
  // Delay a genuine earlier snapshot past a second navigation. Neither the
  // URL nor the hotel thread may fall back to the old response.
  let release, signal;
  const gate = new Promise(resolve => { release = resolve; });
  const held = new Promise(resolve => { signal = resolve; });
  let delayed = false;
  await page.route('**/api/call', async route => {
    if (delayed || route.request().postDataJSON().name !== 'stayready.inspect') return route.continue();
    delayed = true;
    const response = await route.fetch();
    signal();
    await gate;
    await route.fulfill({response});
  });
  let timeout;
  try {
    await click('Your stay');
    await Promise.race([held, new Promise((_, reject) => {
      timeout = setTimeout(() => reject(Error('Expected a navigation inspect')), 8000);
    })]);
    const withdrawn = await agent.call('stayready.request.withdraw', {
      expected_version:saved.version, hotel_request_id:breakfast.id, request_id:'outside-withdrawal'
    });
    assert.equal(withdrawn.status, 'committed');
    await follow('Requests & replies', '/requests');
    assert.match(await page.locator('#records').innerText(), /Withdrawn/);
  } finally {
    clearTimeout(timeout);
    release();
    await page.unrouteAll({behavior:'wait'});
  }
  await ready('/requests');
  await page.locator('#records .record').first().click();
  await ready('/requests/2');
  assert.equal(await page.locator('.request-status').innerText(), 'Withdrawn');
  assert.equal(await byName('Withdraw request').count(), 0);
  const applied = await infra.call('env.apply_event', {expected_version:(await inspect()).version, event:outage});
  assert.equal(applied.status, 'committed', JSON.stringify(applied));
  await follow('View arrangements', '/arrangements');
  assert((await page.locator('.detail').innerText()).includes(outage.payload.reason));
  assert.match(await page.locator('.detail').innerText(), /Service unavailable/);
  await capture('unavailable.png');
  await visit('/services/access/1');
  assert((await page.locator('.detail').innerText()).includes(outage.payload.reason));
  await follow('Review cancellation', '/services/access/1/cancel');
  assert(await byName('Send cancellation request').isVisible());
  await follow('Close', '/services/access/1');
  assert.deepEqual((await inspect()).version, applied.version);
  pass(1, 'Navigation reflects an independent withdrawal and an Infra outage even with an older inspect in flight',
    {event:outage, version:applied.version});
}

async function guestLinks() {
  await visit('/stay');
  await follow('Change companion', '/stay/companion');
  await page.locator('dialog[open] button[type=submit]').click();
  await ready('/stay');
  await visit('/services/breakfast/2');
  assert.equal(await page.locator('.booking-toolbar strong').innerText(), 'Page not found');
  await visit('/services/breakfast/3');
  assert.match(await page.locator('.detail h2').innerText(), /Sam Rivera/);
  await visit('/requests/2');
  assert.match(await page.locator('.detail h2').innerText(), /Jamie Chen/);
  const before = (await inspect()).version;
  for (const path of ['/requests/0', '/requests/03', '/requests/999/withdraw', '/arrangements/0/cancel',
    '/services/access/9', '/services/arrival/change/extra', '/services/breakfast/3/%XX']) {
    await visit(path);
    assert.equal(await page.locator('.booking-toolbar strong').innerText(), 'Page not found');
    assert.equal(await page.locator('dialog[open], .request-review').count(), 0);
  }
  assert.deepEqual((await inspect()).version, before);
  pass('identity', 'A former guest link cannot edit a new companion and malformed numbers never open a form');
}

async function activityActions() {
  await load('activity');
  await page.setViewportSize(phone);
  await visit('/services/breakfast/2');
  await follow('Review request', '/services/breakfast/2/review');
  await follow('Send to hotel', '/requests/1');
  await visit('/services/access/1');
  await follow('Review change', '/services/access/1/change');
  await follow('Send to hotel', '/requests/2');
  await visit('/services/access/1');
  await follow('Review cancellation', '/services/access/1/cancel');
  await follow('Send cancellation request', '/requests/3');
  const sent = await inspect();
  assert.deepEqual(sent.view.requests.map(r => [r.action, r.status]),
    [['arrange', 'submitted'], ['change', 'superseded'], ['cancel', 'submitted']]);
  await page.locator('[data-record-id=history]').click();
  await ready('/activity');
  const rows = page.locator('.activity-timeline li > span');
  const expected = [
    'Cancellation request sent · Step-free access for Alex Morgan',
    'Change request sent · Step-free access for Alex Morgan',
    'Request sent · Breakfast for Jamie Chen'
  ];
  assert.deepEqual(await rows.allTextContents(), expected);
  await capture('activity-actions.png');
  await page.reload();
  await ready('/activity');
  assert.deepEqual(await rows.allTextContents(), expected);
  assert.deepEqual((await inspect()).version, sent.version);
  pass('activity-actions', 'Activity distinguishes requests, changes and cancellations even after supersession and reload');
}

async function restrictedPolicy() {
  await visit('/stay');
  await follow('Change companion', '/stay/companion');
  const restricted = structuredClone(policies);
  restricted.scenario.allow = ['stayready.inspect'];
  await load('read-only', restricted);
  const before = await inspect();
  await follow('Close', '/stay');
  assert.equal(await byName('Change companion').count(), 0);
  assert(await page.locator('.booking-toolbar strong').evaluate(node => node === document.activeElement));
  await visit('/services/access/1');
  assert.equal(await byName('Edit preferences').count(), 0);
  assert.equal(await byName('Review change').count(), 0);
  for (const path of ['/services/access/1/edit','/stay/companion','/services/arrival/review','/arrangements/1/cancel']) {
    await visit(path);
    assert.equal(await page.locator('dialog[open], .request-review').count(), 0);
    assert.equal(await page.locator('#status').getAttribute('data-code'), 'permission_denied');
  }
  assert.deepEqual((await inspect()).version, before.version);
  pass('policy', 'Losing write access restores focus to the toolbar and blocks edits, including direct links');
}

(async () => {
  try {
    host = await start({app:'stayready', registry, stateDir, run, profile:'scenario'});
    infra = new Client('stayready', 'infra', run, stateDir, 'interaction-infra', {registry});
    agent = new Client('stayready', 'agent', run, stateDir, 'interaction-agent', {registry});
    await infra.initialize();
    await agent.initialize();
    await load('baseline');
    browser = await browserType.launch({headless:true});
    report.browser = {engine, version:browser.version(), playwright:require('playwright/package.json').version};
    report.started_at = new Date().toISOString();
    context = await browser.newContext({viewport:desktop, timezoneId:'America/Los_Angeles'});
    context.on('page', watch);
    page = await context.newPage();
    await page.goto(host.accessUrl);
    await ready('/stay');
    await favicon();
    await navigation();
    await missingArrangements();
    await historyAndFocus();
    await outsideChanges(await conflictingReviews());
    await guestLinks();
    await activityActions();
    await restrictedPolicy();
    assert.deepEqual(report.errors, []);
    report.passed = true;
  } catch (error) {
    console.error(error);
    if (page && engine === 'chromium') await page.screenshot({path:path.join(out, 'failure.png')}).catch(() => {});
    process.exitCode = 1;
  } finally {
    await context?.close();
    await browser?.close();
    await agent?.close();
    await infra?.close();
    await host?.close();
    fs.rmSync(stateDir, {recursive:true, force:true});
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
