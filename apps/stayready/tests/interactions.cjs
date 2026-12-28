'use strict';
// Black-box regressions for the December reviews. Two tabs share the same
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
async function load(name, policy = policies, now = initial, data = baseline) {
  const result = await infra.call('env.load_seed', {
    expected_version:(await inspect()).version, data, policies:policy,
    virtual_now:now, request_id:'interactions-' + name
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
  const modal = await tab.locator('dialog[open]').count();
  await tab.screenshot({path:path.join(out, file), fullPage:!modal});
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

async function scrollAndFeedback() {
  const offset = () => page.evaluate(() => window.scrollY);
  const centre = row => row.evaluate(node => {
    node.scrollIntoView({block:'center', behavior:'instant'});
    return window.scrollY;
  });
  async function roundTrip(listPath, row, detailPath) {
    await visit(listPath);
    const before = await centre(row);
    assert(before > 0, 'The test row must be below the fold');
    await row.click();
    await ready(detailPath);
    assert.equal(await offset(), 0);
    await page.goBack();
    await ready(listPath);
    assert(Math.abs(await offset() - before) <= 1, listPath + ' should return to the opened row');
  }
  await load('scroll-positions');
  await page.setViewportSize(phone);
  await roundTrip('/services', page.locator('[data-record-id=need-breakfast-person-2]'), '/services/breakfast/2');

  // Fill the inbox far enough to exercise a real scroll even on desktop.
  const args = {need_id:'need-breakfast-person-1', action:'arrange'};
  for (let i = 0; i < 10; i++) {
    const preview = await agent.call('stayready.request.preview', args);
    const sent = await agent.call('stayready.request.submit', {
      ...args, preview_token:preview.preview.preview_token, expected_version:preview.version, request_id:'scroll-' + i
    });
    assert.equal(sent.status, 'committed');
  }
  const oldest = (await inspect()).view.requests[0];
  for (const viewport of [phone, desktop]) {
    await page.setViewportSize(viewport);
    await roundTrip('/requests', page.locator('[data-record-id="' + oldest.id + '"]'), '/requests/1');
    await visit('/stay');
    const before = await centre(byName('Change companion'));
    await follow('Change companion', '/stay/companion');
    assert(Math.abs(await offset() - before) <= 1, 'Opening a dialog should keep its background in place');
    await follow('Close', '/stay');
    await focused('Change companion');
    assert(Math.abs(await offset() - before) <= 1, 'Closing a dialog should restore the opener in place');
    await follow('Change companion', '/stay/companion');
    await page.locator('dialog button[type=submit]').click();
    await ready('/stay');
    const message = page.locator('#status');
    assert.match(await message.innerText(), /Companion changed/);
    assert(await message.evaluate(node => {
      const rect = node.getBoundingClientRect();
      return rect.top >= 0 && rect.bottom <= innerHeight;
    }), 'The receipt should be visible without scrolling');
  }
  pass('scroll-return', 'Back restores list positions, new pages start at the top and dialogs keep their background in place');
  pass('visible-feedback', 'Changing a companion keeps the receipt on screen at both widths');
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

async function repeatedTap() {
  await load('repeated-tap');
  const tab = await browser.newPage({viewport:phone, hasTouch:true, storageState:await context.storageState()});
  watch(tab);
  try {
    const breakfast = '/services/breakfast/1';
    await visit(breakfast, tab);
    await follow('Review request', breakfast + '/review', tab);
    await follow('Send to hotel', '/requests/1', tab);
    const before = await inspect();
    const confirm = tab.locator('dialog button[type=submit]');
    const cases = [
      ['/stay', 'Choose services', '/services', tab.locator('[data-record-id=need-arrival]')],
      ['/hotel', 'See all photos', '/hotel/photos/exterior', byName('Back to hotel', tab)],
      ['/services/arrival', 'Remove preference', '/services/arrival/remove', confirm],
      ['/services/access/1', 'Remove preference', '/services/access/1/remove', confirm],
      [breakfast, 'Remove preference', breakfast + '/remove', confirm],
      [breakfast, 'Withdraw request', '/requests/1/withdraw', confirm],
      ['/stay', 'Change companion', '/stay/companion', confirm]
    ];
    for (const [from, action, destination, target] of cases) {
      // Measure the second control, then scroll the opener underneath it.
      await visit(destination, tab);
      const box = await target.boundingBox();
      await visit(from, tab);
      const point = await byName(action, tab).evaluate((button, box) => {
        const rect = button.getBoundingClientRect();
        const x = (Math.max(rect.left, box.x) + Math.min(rect.right, box.x + box.width)) / 2;
        const y = box.y + box.height / 2;
        scrollBy(0, rect.top + rect.height / 2 - y);
        return {x, y};
      }, box);
      await tab.touchscreen.tap(point.x, point.y);
      await ready(destination, tab);
      assert(await target.evaluate((button, {x,y}) => button.contains(document.elementFromPoint(x,y)), point), action);
      await tab.touchscreen.tap(point.x, point.y);
      assert.deepEqual((await inspect()).version, before.version, action);
      assert.equal(new URL(tab.url()).hash, '#' + destination, action);
      assert(await target.isEnabled(), action);
    }
    await confirm.press('Enter');
    await ready('/stay', tab);
    assert.deepEqual((await inspect()).view.stay.guest_person_ids, ['person-1', 'person-3']);
    pass('repeated-tap', 'A second tap cannot follow another link, close the gallery or confirm a change. Enter still confirms.',
      {viewport:phone, destinations:cases.map(row => row[2])});
  } finally {
    await tab.close();
  }
}

async function sameTimeActions() {
  const submit = async (label, route) => {
    await byName(label, page.locator('form')).click();
    // A refused write leaves its form open. Surface the error instead of timing out on navigation.
    await page.locator('body[data-route="' + route + '"], #form-error[data-code]').first().waitFor();
    assert.deepEqual(await page.locator('#form-error[data-code], #status[data-error]').allTextContents(), []);
    await ready(route);
  };
  const sendBreakfast = async number => {
    await visit('/services/breakfast/1');
    await follow('Review request', '/services/breakfast/1/review');
    await submit('Send to hotel', '/requests/' + number);
    assert.equal(await page.locator('.detail h2').innerText(), 'Breakfast for Alex Morgan');
    assert.equal(await page.locator('.request-status').innerText(), 'Sent · awaiting hotel');
  };
  for (const viewport of [desktop, phone]) {
    await page.setViewportSize(viewport);
    await load('withdraw-twice-' + viewport.width);
    for (const number of [1, 2]) {
      await sendBreakfast(number);
      const route = '/requests/' + number;
      await follow('Withdraw request', route + '/withdraw');
      await submit('Withdraw request', route);
      assert.equal(await page.locator('.request-status').innerText(), 'Withdrawn');
      assert.equal(await byName('Withdraw request').count(), 0);
    }
    const withdrawn = (await inspect()).view;
    assert.deepEqual(withdrawn.requests.map(r => r.status), ['withdrawn', 'withdrawn']);
    assert.deepEqual(withdrawn.history.map(h => h.at), Array(4).fill(initial));
    if (viewport === phone) await capture('repeat-withdrawal.png');

    await load('send-three-' + viewport.width);
    for (const number of [1, 2, 3]) await sendBreakfast(number);
    assert.equal(await page.locator('#records').getByText('Replaced by a newer request', {exact:true}).count(), 2);
    const sent = (await inspect()).view;
    assert.deepEqual(sent.requests.map(r => r.status), ['superseded', 'superseded', 'submitted']);
    assert.deepEqual(sent.requests.map(r => r.submitted_at), Array(3).fill(initial));
    if (viewport === desktop) await capture('repeat-submission.png');

    await load('swap-back-' + viewport.width);
    await visit('/stay');
    for (const name of ['Sam Rivera', 'Jamie Chen', 'Sam Rivera']) {
      await follow('Change companion', '/stay/companion');
      await page.locator('dialog select[name=new_person_id]').selectOption({label:name});
      await submit('Change companion', '/stay');
      assert.deepEqual(await page.locator('.people .person strong').allTextContents(), ['Alex Morgan', name]);
    }
    const changed = (await inspect()).view;
    assert.deepEqual(changed.stay.guest_person_ids, ['person-1', 'person-3']);
    assert.deepEqual(changed.history.map(h => h.at), Array(3).fill(initial));
    await visit('/activity');
    assert.deepEqual(await page.locator('.activity-timeline li > span').allTextContents(), [
      'Companion changed · Jamie Chen → Sam Rivera',
      'Companion changed · Sam Rivera → Jamie Chen',
      'Companion changed · Jamie Chen → Sam Rivera'
    ]);
    if (viewport === phone) await capture('repeat-companion.png');
  }
  pass('same-time-actions', 'Two withdrawals, three identical sends and three companion changes succeed at one clock time',
    {at:initial, viewports:[desktop, phone]});
}

async function breakfastDrafts() {
  const alex = '/services/breakfast/1', jamie = '/services/breakfast/2';
  const wed = '2026-12-02', thu = '2026-12-03';
  const breakfast = (result, guest) => result.view.needs.find(n => n.id === 'need-breakfast-person-' + guest);
  const mornings = () => page.locator('dialog [name=morning_dates]:checked').evaluateAll(
    inputs => inputs.map(input => input.value));
  const preference = page.locator('dialog [name=preference]');
  const editAlex = async () => {
    await page.locator('[data-record-id=need-breakfast-person-1]').click();
    await ready(alex);
    await follow('Edit preferences', alex + '/edit');
  };
  const switchGuest = async (name, route) => {
    await page.getByRole('radio', {name, exact:true}).click();
    await ready(route + '/edit');
  };
  for (const viewport of [desktop, phone]) {
    await page.setViewportSize(viewport);
    await load('breakfast-drafts-' + viewport.width);
    const before = await inspect();
    await visit('/services');
    await editAlex();
    await page.getByRole('checkbox', {name:'Wed 2 Dec', exact:true}).uncheck();
    await switchGuest('Jamie Chen', jamie);
    assert.deepEqual(await mornings(), [wed, thu]);
    await switchGuest('Alex Morgan', alex);
    assert.deepEqual(await mornings(), [thu]);
    if (viewport === phone) await capture('breakfast-drafts.png');

    // An explicitly cleared preference must not revert to the default on return.
    await preference.uncheck();
    await switchGuest('Jamie Chen', jamie);
    assert(await preference.isChecked());
    await page.getByRole('checkbox', {name:'Thu 3 Dec', exact:true}).uncheck();
    await page.goBack();
    await ready(alex + '/edit');
    assert.equal(await preference.isChecked(), false);
    assert.deepEqual(await mornings(), [thu]);
    await switchGuest('Jamie Chen', jamie);
    assert.deepEqual(await mornings(), [wed]);
    assert.deepEqual((await inspect()).version, before.version);

    await follow('Save preferences', jamie);
    const receipt = await page.locator('#status').innerText();
    assert.match(receipt, /Jamie Chen/);
    assert.match(receipt, /Alex Morgan/);
    assert.match(receipt, /unsaved/i);
    const saved = await inspect();
    assert.deepEqual(breakfast(saved, 1), breakfast(before, 1));
    assert.deepEqual(breakfast(saved, 2).conditions.morning_dates, [wed]);
    assert.deepEqual(saved.view.history.map(h => [h.target_id, h.outcome]), [['need-breakfast-person-2', 'saved']]);
    await editAlex();
    assert.deepEqual(await mornings(), [thu]);
    assert.equal(await preference.isChecked(), false);
    await follow('Close', alex);
    await follow('Edit preferences', alex + '/edit');
    assert.deepEqual(await mornings(), [wed, thu]);
    assert(await preference.isChecked());
    assert.deepEqual((await inspect()).version, saved.version);

    // The same tab must not restore an old draft after the Host resets this stay.
    await page.getByRole('checkbox', {name:'Wed 2 Dec', exact:true}).uncheck();
    await switchGuest('Jamie Chen', jamie);
    const reset = await infra.call('env.reset', {expected_version:saved.version});
    assert.equal(reset.status, 'ready');
    await switchGuest('Alex Morgan', alex);
    assert.deepEqual(await mornings(), [wed, thu]);
    await follow('Close', alex);
    assert.deepEqual((await inspect()).version, reset.version);
  }
  pass('breakfast-drafts', 'Guest switches and Back keep separate breakfast drafts. Saving Jamie leaves Alex’s draft unsaved. Close and reset clear it.',
    {viewports:[desktop, phone]});
}

async function guestMessages() {
  const apply = async event => {
    const result = await infra.call('env.apply_event', {expected_version:(await inspect()).version, event});
    assert.equal(result.status, 'committed');
  };
  await load('ignored-replies', policies, initial, require('../fixtures/scenarios/f3/seed.json'));
  const original = await inspect();
  for (const event of require('../fixtures/scenarios/f3/events.json').run) await apply(event);
  const activity = await inspect();
  assert.deepEqual(activity.view.requests, original.view.requests);
  assert.equal(activity.view.history.at(-2).outcome, 'no_op/identical_final');
  await visit('/activity');
  const labels = await page.locator('.activity-timeline li strong').allTextContents();
  assert.deepEqual(labels.slice(0, 3), Array(3).fill('Reply kept for reference'));

  await load('revoked-arrival', policies, initial, require('../fixtures/scenarios/f5/seed.json'));
  for (const event of require('../fixtures/scenarios/f5/events.json').run) {
    await apply(event);
    if (event.event_id === 'f5-revoke') break;
  }
  const before = await inspect();
  await visit('/services/arrival/edit');
  await click('Save preferences');
  const denial = page.locator('dialog [role=alert][data-code=permission_denied]');
  assert.match(await denial.innerText(), /permission.*share.*arrival time/i);
  await follow('Close', '/services/arrival');
  await visit('/services/access/1/edit');
  await page.locator('[name=window_start]').fill('0002-12-01T18:00');
  await click('Save preferences');
  const bounds = page.locator('dialog [role=alert][data-code=invalid_arguments]');
  assert.match(await bounds.innerText(), /Access needed from.*check-in.*2026/);
  assert.deepEqual((await inspect()).version, before.version);
  await follow('Close', '/services/access/1');
  pass('guest-messages', 'Activity labels repeated replies as reference only. Arrival sharing and out-of-stay dates explain why saving failed.');
}

async function freshStay() {
  await load('fresh');
  await page.setViewportSize(phone);
  await visit('/requests');
  await page.locator('[data-record-id=history]').click();
  await ready('/activity');
  const before = await inspect();
  assert.equal(before.view.commitments.length, 1);
  assert.equal(before.view.history.length, 0);
  assert.match(await page.locator('.detail .empty-inbox').innerText(), /No activity yet/);
  assert.equal(await page.locator('.activity-timeline li').count(), 0);
  await capture('empty-activity.png');
  pass('empty-activity', 'A fresh stay explains the empty activity log without inventing events for the seeded arrangement');

  await visit('/services');
  assert.match(await page.locator('#records').innerText(), /meal preferences for each guest/);
  await visit('/services/arrival');
  assert.match(await page.locator('.detail').innerText(), /Alex Morgan, Jamie Chen/);
  assert.match(await page.locator('.detail').innerText(), /preferences saved for both guests/i);
  assert.doesNotMatch(await page.locator('.detail').innerText(), /this guest/);
  await follow('Edit preferences', '/services/arrival/edit');
  assert.match(await page.locator('dialog').innerText(), /preferences saved for both guests/i);
  await capture('shared-arrival.png');
  await follow('Close', '/services/arrival');
  assert.deepEqual((await inspect()).version, before.version);
  pass('guest-wording', 'Breakfast starts with a guest choice and the shared arrival page and editor address both guests');
}

async function confirmedReviews() {
  const confirmed = async () => {
    assert.match(await page.locator('#status').innerText(), /already confirmed this service/);
    assert.equal(await page.locator('#status[data-error], .request-review').count(), 0);
  };
  const before = await inspect();
  const calls = [];
  const watchCalls = req => {
    if (req.url().endsWith('/api/call')) calls.push(req.postDataJSON().name);
  };
  page.on('request', watchCalls);
  await visit('/services/access/1/review', page, '/services/access/1');
  await confirmed();
  await capture('confirmed-service.png');
  await follow('Edit preferences', '/services/access/1/edit');
  await page.keyboard.press('Escape');
  await ready('/services/access/1');
  await focused('Edit preferences');
  await page.goBack();
  await ready('/services/arrival');
  await page.goForward();
  await ready('/services/access/1');
  page.off('request', watchCalls);
  assert(calls.length && calls.every(name => name === 'stayready.inspect'));
  assert.deepEqual((await inspect()).version, before.version);

  // Two open reviews see a real confirmation through different paths.
  await page.setViewportSize({width:1024, height:768});
  await visit('/services/arrival/review');
  await follow('Send to hotel', '/requests/1');
  await visit('/services/arrival/review');
  const other = await context.newPage();
  await visit('/services/arrival/review', other);
  const reply = await infra.call('env.apply_event', {expected_version:(await inspect()).version, event:{
    event_id:'arrival-confirmation', at:'2026-12-01T18:05:00Z', operation:'stayready.hotel_reply',
    payload:{
      target:{need_id:'need-arrival', action:'arrange', request_conditions:{
        stay_id:'stay-1', service:'late_arrival', person_ids:['person-1','person-2'], arrival_at:'2026-12-01T21:30:00Z'
      }, submitted_in:{from:initial, until:'2026-12-01T18:01:00Z'}},
      outcome:'confirmed', terms:{
        stay_id:'stay-1', service:'late_arrival', person_ids:['person-1','person-2'],
        arrival_window:{start:'2026-12-01T21:00:00Z', end:'2026-12-01T22:00:00Z'},
        entrance_id:'front-ramp', access_method_id:'meet-at-reception'
      }
    }
  }});
  assert.equal(reply.status, 'committed');
  await follow('Refresh', '/services/arrival');
  await confirmed();
  await follow('Send to hotel', '/services/arrival', other);
  assert.match(await other.locator('#status').innerText(), /already confirmed this service/);
  await other.close();
  assert.deepEqual((await inspect()).version, reply.version);
  pass('confirmed-review', 'Confirmed reviews replace the URL, restore focus and recover from an external confirmation on refresh or submit');

  for (const route of ['/services/arrival/change', '/requests/1', '/arrangements', '/arrangements/2/cancel']) {
    await visit(route);
    const text = await page.locator('.detail').innerText();
    assert.match(text, /Meet you at reception/);
    assert.doesNotMatch(text, /Meet At Reception|meet-at-reception/);
    if (route === '/requests/1') {
      assert.match(await page.locator('.hotel-reply').innerText(), /Meet you at reception/);
      await capture('arrival-method.png');
    }
  }
  await visit('/activity');
  assert.equal(await page.locator('.detail .empty-inbox').count(), 0);
  assert.deepEqual((await inspect()).version, reply.version);
  pass('arrival-method', 'Reviews, hotel replies, the request thread and the arrangement show a readable arrival method');
}

async function advance(virtual_now, id) {
  const tick = await infra.call('env.advance_time', {
    expected_version:(await inspect()).version, virtual_now, request_id:'clock-' + id
  });
  assert.equal(tick.status, 'committed');
  return tick.version;
}

async function serviceClock() {
  const mornings = () => page.locator('input[name=morning_dates]').evaluateAll(
    inputs => inputs.map(input => [input.value, input.checked, input.disabled]));
  await load('clock', policies, '2026-12-01T14:59:59Z');
  await visit('/stay');
  assert.match(await page.locator('.detail h2').innerText(), /before your stay/);
  await advance(initial, 'during');
  await page.reload();
  await ready('/stay');
  assert.equal(await page.locator('.detail h2').innerText(), 'Your stay is in progress');
  const breakfastCount = page.locator('.collection-count');
  await visit('/services/breakfast');
  assert.equal(await breakfastCount.innerText(), '2 guests · 2 mornings');
  await visit('/services/access/2/edit');
  const end = page.locator('input[name=window_end]');
  await end.fill('2026-12-01T18:00');
  await click('Save preferences');
  assert.match(await page.locator('dialog [role=alert]').innerText(), /access window has ended/);
  assert(await end.evaluate(input => document.activeElement === input));
  await follow('Close', '/services/access/2');
  await advance('2026-12-01T21:30:00Z', 'arrival');
  await visit('/services/arrival/review', page, '/services/arrival');
  assert.match(await page.locator('.detail').innerText(), /arrival time has passed/);
  await follow('View preferences', '/services/arrival/edit');
  assert(await page.locator('input[name=preference]').isDisabled());
  assert(await page.locator('input[name=preference]').isChecked());
  await follow('Close', '/services/arrival');
  await visit('/services/breakfast/1/review');
  const args = {need_id:'need-breakfast-person-1', action:'arrange'};
  const preview = await agent.call('stayready.request.preview', args);
  assert.equal(preview.status, 'ok');
  // London noon is still early morning in the browser's time zone.
  const atNoon = await advance('2026-12-02T12:00:00Z', 'noon');
  const stale = await agent.call('stayready.request.submit', {
    ...args, preview_token:preview.preview.preview_token, expected_version:atNoon, request_id:'after-noon'
  });
  assert.equal(stale.status, 'service_expired');
  await follow('Send to hotel', '/services/breakfast/1');
  assert.match(await page.locator('.detail').innerText(), /breakfast morning has passed/);
  assert.equal(await byName('Review request').count(), 0);
  assert.deepEqual((await inspect()).version, atNoon);
  await visit('/services/breakfast');
  assert.equal(await breakfastCount.innerText(), '2 guests · 1 morning');
  await visit('/services/breakfast/1');
  await follow('Edit preferences', '/services/breakfast/1/edit');
  assert.deepEqual(await mornings(), [['2026-12-02',false,true], ['2026-12-03',true,false]]);
  await capture('remaining-morning.png');
  await follow('Save preferences', '/services/breakfast/1');
  await follow('Review request', '/services/breakfast/1/review');
  const tomorrow = await agent.call('stayready.request.preview', args);
  assert.deepEqual(tomorrow.preview.request_conditions.morning_dates, ['2026-12-03']);
  await follow('Close', '/services/breakfast/1');
  await visit('/stay/companion');
  await page.locator('dialog[open] button[type=submit]').click();
  await ready('/stay');
  const ended = await advance('2026-12-04T10:00:00Z', 'after');
  await page.reload();
  await ready('/stay');
  assert.equal(await page.locator('.detail h2').innerText(), 'Your stay has ended');
  assert.doesNotMatch(await page.locator('main').innerText(), /before your stay|Your room is booked/);
  await capture('stay-ended.png');
  await page.setViewportSize(phone);
  await visit('/services');
  assert.equal(await byName('Choose arrival').count(), 0);
  await follow('Breakfast options', '/services/breakfast');
  assert.equal(await byName('Choose breakfast').count(), 0);
  assert.equal(await breakfastCount.innerText(), '2 guests');
  assert.match(await page.locator('.detail').innerText(), /no breakfast mornings left/i);
  await capture('past-breakfast.png');
  pass('breakfast-count', 'Breakfast shows two mornings, one morning and just the guest count when none remain');
  for (const [slug, need_id] of [['arrival','need-arrival'], ['access/3','need-access-person-3'],
    ['breakfast/3','need-breakfast-person-3'], ['breakfast/1',args.need_id]]) {
    const path = '/services/' + slug;
    await visit(path + '/review', page, path);
    assert.match(await page.locator('.detail').innerText(), /stay has ended/);
    assert.equal(await page.locator('.request-review').count(), 0);
    const closed = await agent.call('stayready.request.preview', {need_id, action:'arrange'});
    assert.equal(closed.status, 'service_expired');
    assert.match(closed.message, /stay has ended/);
  }
  await follow('View preferences', '/services/breakfast/1/edit');
  assert.deepEqual(await mornings(), [['2026-12-02',false,true], ['2026-12-03',true,true]]);
  assert.equal(await byName('Save preferences').count(), 0);
  assert.doesNotMatch(await page.locator('dialog').innerText(), /Available to include|Choose one/);
  await capture('past-mornings.png');
  await follow('Close', '/services/breakfast/1');
  assert.match(await page.locator('.detail').innerText(), /Thu 3 Dec/);
  await focused('View preferences');
  const after = await inspect();
  assert.deepEqual(after.version, ended);
  assert.equal(after.view.requests.length, 0);
  pass('service-time', 'Hotel-local cutoffs reject elapsed reviews and old tokens, preserve tomorrow and close all three services after check-out');
}

async function preferenceRemoval() {
  await load('remove-preference');
  await page.setViewportSize(phone);
  await visit('/services/breakfast/2');
  await follow('Remove preference', '/services/breakfast/2/remove');
  await page.locator('dialog button[type=submit]').click();
  await ready('/services/breakfast/2');
  assert.equal(await page.locator('#status').innerText(), 'Preference removed.');
  const empty = async () => {
    const text = await page.locator('.detail').innerText();
    assert.match(text, /No preference selected/);
    assert.doesNotMatch(text, /Preferences saved for/);
  };
  await empty();
  const saved = await inspect();
  const access = saved.view.needs.find(n => n.id === 'need-access-person-2');
  const cleared = await agent.call('stayready.need.save', {
    need_id:access.id, conditions:null, source_ids:[], expected_version:saved.version, request_id:'remove-access'
  });
  assert.equal(cleared.status, 'committed');
  await visit('/services/access/2');
  await empty();
  await follow('Edit preferences', '/services/access/2/edit');
  await follow('Save preferences', '/services/access/2');
  const result = await inspect();
  assert.deepEqual(result.view.history.map(h => h.outcome), ['removed','removed','saved']);
  await visit('/activity');
  assert.deepEqual(await page.locator('.activity-timeline li > span').allTextContents(), [
    'Preferences saved · Step-free access for Jamie Chen',
    'Preference removed · Step-free access for Jamie Chen',
    'Preference removed · Breakfast for Jamie Chen'
  ]);
  await capture('preference-removed.png');
  pass('removed', 'GUI and MCP removals remain distinct in Activity after a later save and leave no empty saved section');
}

const waitingText = /awaiting hotel|waiting for|will confirm|new request replaces|No hotel reply yet|not yet confirmed|Hotel needs clarification/i;

async function savePreference(need, changes, step) {
  const result = await agent.call('stayready.need.save', {
    need_id:need.id, conditions:{...need.conditions, ...changes}, source_ids:need.source_ids,
    expected_version:(await inspect()).version, request_id:step + '-' + need.id
  });
  assert.equal(result.status, 'committed');
}

async function elapsedRequests() {
  const access = {start:'2026-12-01T18:30:00Z', end:'2026-12-01T20:00:00Z'};
  const cases = [
    {service:'/services/arrival', needId:'need-arrival', deadline:'2026-12-01T21:30:00Z'},
    {service:'/services/access/2', needId:'need-access-person-2', deadline:access.end,
      first:{window:access}, later:{window:{...access, end:'2026-12-01T22:00:00Z'}}},
    {service:'/services/breakfast/1', needId:'need-breakfast-person-1', deadline:'2026-12-02T12:00:00Z',
      first:{morning_dates:['2026-12-02']}, later:{morning_dates:['2026-12-03']}}
  ];
  for (const {service, needId, deadline, first, later} of cases) {
    await load('elapsed-' + needId);
    const need = baseline.needs.find(n => n.id === needId);
    if (first) await savePreference(need, first, 'shorten');
    await visit(service + '/review');
    await follow('Send to hotel', '/requests/1');
    const sent = await inspect();
    await advance(new Date(Date.parse(deadline) - 1).toISOString(), 'before-' + needId);
    await follow('Refresh', '/requests/1');
    assert.equal(await page.locator('.request-status').innerText(), 'Sent · awaiting hotel');

    await advance(deadline, 'at-' + needId);
    const elapsed = await inspect();
    assert.equal(elapsed.view.stay_phase, 'current');
    assert.deepEqual(elapsed.view.requests, sent.view.requests);
    assert.deepEqual(elapsed.view.history, sent.view.history);
    await follow('Refresh', '/requests/1');
    assert.equal(await page.locator('.request-status').innerText(), 'Service time passed');
    assert.match(await page.locator('#records').innerText(), /Service time passed/);
    assert.doesNotMatch(await page.locator('main').innerText(), waitingText);
    if (need.service === 'late_arrival') await capture('elapsed-arrival.png');
    await visit(service);
    assert.match(await page.locator('.detail').innerText(), /time passed before the hotel replied/);
    assert.doesNotMatch(await page.locator('.detail').innerText(), waitingText);
    assert.equal(await byName('Review request').count(), 0);
    if (need.service === 'step_free_access') await capture('elapsed-access.png');
    assert.deepEqual(await inspect(), elapsed);

    // Editing a preference can enable another request without reopening the old one.
    if (later) {
      await savePreference(need, later, 'later');
      await follow('Refresh', service);
      assert.equal(await byName('Review request').count(), 1);
      assert.match(await page.locator('.detail').innerText(), /Service time passed/);
    }
  }
  // A two-morning request can still receive a reply for the second morning.
  await load('both-mornings');
  await visit('/services/breakfast/1/review');
  await follow('Send to hotel', '/requests/1');
  await advance('2026-12-02T12:00:00Z', 'first-morning');
  await visit('/services/breakfast/1');
  const summary = await page.locator('.detail').innerText();
  assert.match(summary, /Sent · awaiting hotel/);
  assert.doesNotMatch(summary, /A new request replaces/);
  pass('elapsed-requests', 'Open requests use their submitted arrival, access window or last breakfast morning before check-out');
}

async function pastRequests() {
  for (const [status, explanation] of [
    ['submitted', 'Your stay ended before the hotel replied.'],
    ['acknowledged', 'The hotel received your request.'],
    ['needs_clarification', 'The hotel asked for more information.']
  ]) {
    await load('past-' + status);
    await visit('/services/access/2/review');
    await follow('Send to hotel', '/requests/1');
    assert.match(await page.locator('.detail').innerText(), /Sent · awaiting hotel/);
    const sent = await inspect();
    if (status !== 'submitted') {
      const request = sent.view.requests[0], at = '2026-12-01T18:05:00Z';
      const reply = await infra.call('env.apply_event', {expected_version:sent.version, event:{
        event_id:'reply-' + status, at, operation:'stayready.hotel_reply',
        payload:{outcome:status, target:{need_id:request.need_id, action:request.action,
          request_conditions:request.conditions, submitted_in:{from:initial, until:at}}}
      }});
      assert.equal(reply.status, 'committed');
    }
    const open = await inspect();
    assert.equal(open.view.requests[0].status, status);
    const end = await infra.call('env.advance_time', {expected_version:open.version,
      virtual_now:'2026-12-04T10:00:00Z', request_id:'end-' + status});
    assert.equal(end.status, 'committed');
    const past = await inspect();
    assert.deepEqual(past.view.requests, open.view.requests);
    assert.deepEqual(past.view.history, open.view.history);
    await follow('Refresh', '/requests/1');
    assert.doesNotMatch(await page.locator('main').innerText(), waitingText);
    assert((await page.locator('.request-guidance').innerText()).includes(explanation));
    assert.equal(await page.locator('.hotel-reply').count(), status === 'submitted' ? 0 : 1);
    if (status === 'submitted') await capture('past-request.png');
    await visit('/services/access/2');
    const service = await page.locator('.detail').innerText();
    assert(service.includes(explanation));
    assert.doesNotMatch(service, waitingText);
    if (status === 'submitted') await capture('past-service.png');
    assert.deepEqual(await inspect(), past);
  }
  pass('past-requests', 'After check-out the inbox, thread and service distinguish no reply, receipt and clarification without changing the request');
}

async function pastBooking() {
  await load('past-booking');
  const clear = need_id => ({need_id, conditions:null, source_ids:[]});
  // A cleared preference still has a source available. A later source edit
  // must not silently replace the guest's saved arrival time either.
  const cleared = await agent.call('stayready.need.save', {
    ...clear('need-breakfast-person-2'), expected_version:(await inspect()).version, request_id:'clear-before'
  });
  assert.equal(cleared.status, 'committed');
  const changed = await infra.call('env.apply_event', {expected_version:cleared.version, event:{
    event_id:'updated-arrival', at:'2026-12-01T18:01:00Z', operation:'stayready.source_updated',
    payload:{source_id:'source-arrival', expected_source_version:1, source_version:2, arrival_at:'2026-12-01T20:45:00Z'}
  }});
  assert.equal(changed.status, 'committed');
  await visit('/services/arrival/review', page, '/services/arrival');
  assert.match(await page.locator('.detail').innerText(), /20:45/);
  assert.equal(await byName('Edit preferences').count(), 1);
  assert.equal(await byName('Review request').count(), 0);
  // The new source time has passed, but the saved 21:30 is still ahead.
  const between = await infra.call('env.advance_time', {
    expected_version:changed.version, virtual_now:'2026-12-01T21:00:00Z', request_id:'between-arrivals'
  });
  assert.equal(between.status, 'committed');
  await visit('/services/arrival/review', page, '/services/arrival');
  const notice = await page.locator('.detail .preference-notice').innerText();
  assert.match(notice, /arrival time changed.*20:45.*already passed/i);
  assert.match(notice, /remove this preference or contact reception/i);
  assert.equal(await page.locator('#status[data-error], .request-review').count(), 0);
  await page.reload();
  await ready('/services/arrival');
  assert.equal(await page.locator('.detail .preference-notice').innerText(), notice);
  await capture('changed-arrival.png');
  assert.equal(await byName('Review request').count(), 0);
  await follow('View preferences', '/services/arrival/edit');
  const choice = page.locator('input[name=preference]');
  assert(await choice.isChecked() && await choice.isDisabled());
  const upcoming = await page.locator('dialog .choice-list').innerText();
  assert.match(upcoming, /21:30/);
  assert.doesNotMatch(upcoming, /20:45|Past|has passed/);
  assert((await page.locator('dialog').innerText()).includes(notice));
  await follow('Close', '/services/arrival');
  assert.deepEqual((await inspect()).version, between.version);
  pass('changed-arrival', 'An elapsed arrival update redirects a stale review and explains the saved choice, removal and reception options');
  const tick = await infra.call('env.advance_time', {
    expected_version:between.version, virtual_now:'2026-12-04T10:00:00Z', request_id:'past-booking-clock'
  });
  assert.equal(tick.status, 'committed');
  const past = await inspect();
  for (const [name, args] of [
    ['people.replace', {old_person_id:'person-2', new_person_id:'person-3'}],
    ['need.save', clear('need-breakfast-person-1')]
  ]) {
    const result = await agent.call('stayready.' + name, {
      ...args, expected_version:past.version, request_id:'past-' + name
    });
    assert.equal(result.status, 'service_expired');
    assert.match(result.message, /^Your stay has ended/);
    assert.deepEqual(await inspect(), past);
  }
  await visit('/stay/companion', page, '/stay');
  assert.equal(await byName('Change companion').count(), 0);
  await visit('/services/breakfast/1/remove', page, '/services/breakfast/1');
  assert.equal(await byName('Remove preference').count(), 0);
  pass('past-writes', 'After check-out MCP rejects replacement and removal without changing the stay, just like the public booking links');

  await visit('/services/arrival');
  const savedArrival = await page.locator('.detail').innerText();
  assert.match(savedArrival, /21:30/);
  assert.doesNotMatch(savedArrival, /20:45/);
  await follow('View preferences', '/services/arrival/edit');
  assert(await choice.isChecked() && await choice.isDisabled());
  assert.match(await page.locator('dialog').innerText(), /21:30/);
  assert.match(await page.locator('.choice-list').innerText(), /Past/);
  assert.doesNotMatch(await page.locator('dialog').innerText(), /20:45/);
  await capture('past-arrival.png');
  await page.keyboard.press('Escape');
  await ready('/services/arrival');
  await focused('View preferences');
  for (const guest of [1,2]) {
    await visit('/services/breakfast/' + guest + '/edit');
    assert.equal(await page.locator('dialog input:enabled, dialog button[type=submit]').count(), 0);
    assert.equal(await page.locator('[name=morning_dates]:checked').count(), guest === 1 ? 2 : 0);
    assert.equal(await page.locator('[name=preference]:checked').count(), guest === 1 ? 1 : 0);
    await follow('Close', '/services/breakfast/' + guest);
  }
  assert.deepEqual(await inspect(), past);
  pass('saved-preferences', 'Read-only forms keep the saved arrival and breakfast dates checked and disabled, even after a source changes');
}

async function restrictedPolicy() {
  await load('before-policy');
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
    // Independent stays do not need a shared history. A single automated
    // tab can exceed WebKit's History API rate limit across these groups.
    await page.close();
    page = await context.newPage();
    await scrollAndFeedback();
    await repeatedTap();
    await sameTimeActions();
    await breakfastDrafts();
    await guestMessages();
    await page.close();
    page = await context.newPage();
    await freshStay();
    await confirmedReviews();
    await serviceClock();
    await preferenceRemoval();
    await elapsedRequests();
    await pastRequests();
    await pastBooking();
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
