'use strict';
const { chromium } = require('playwright');
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path');
const { launch } = require('../examples/host.cjs');
const instance = launch();
const out = path.resolve(process.argv[2] || '../../../.artifacts/forecourt');
const dir = path.join(out, 'screens');
fs.mkdirSync(dir, { recursive: true });
async function verify(browser) {
  const host = await instance.web(),
    agent = await instance.client('agent');
  const report = {
    node: process.version,
    chromium: browser.version(),
    host: 'runtime/web/server.cjs',
    run: 'yard',
    account: 'buyer-lee',
    shots: [],
    checks: [],
  };
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(4500);
  const click = (selector) => page.locator(selector).first().click();
  const ready = () => page.locator('main[aria-busy=false]').waitFor();
  const shot = async (name) => {
    await ready();
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const file = name + '.jpg';
    await page.screenshot({ path: path.join(dir, file), type: 'jpeg', quality: 78 });
    const account = await (name === '13-restricted' ? restricted.client : agent).call(
      'forecourt.account',
    );
    report.shots.push({
      file,
      run: name === '13-restricted' ? 'read-only' : 'yard',
      viewport: page.viewportSize(),
      route: new URL(page.url()).pathname + new URL(page.url()).search,
      version: account.version,
      available: account.available_balance,
      holds: account.holds.map((h) => [h.hold_id, h.hold_status]),
    });
  };
  await page.goto(host.accessUrl);
  await ready();
  assert.equal(await page.locator('[data-card]').count(), 12);
  await shot('01-inventory');
  await page.locator('select[name=seats]').selectOption('7');
  await ready();
  await page.locator('select[name=location]').selectOption('Parramatta');
  await ready();
  await page.locator('input[name=max_price]').fill('65000');
  await page.getByText('Apply filters').click();
  await ready();
  const ids = await page
    .locator('[data-card]')
    .evaluateAll((nodes) => nodes.map((x) => x.dataset.card));
  const expected = await agent.call('forecourt.list', {
    filters: { seats: 7, location: 'Parramatta', max_price: 65000 },
  });
  assert.deepEqual(
    ids,
    expected.items.map((i) => i.listing_id),
  );
  assert.deepEqual(ids.slice(0, 2), ['F05', 'F19']);
  await click('[data-compare=F05]');
  await click('[data-compare=F19]');
  await shot('02-shortlist');
  await click('#tray .primary');
  await ready();
  assert.equal(await page.locator('.column').count(), 2);
  await shot('03-compare');
  await page.goBack();
  await ready();
  await click('form a');
  await ready();
  await click('#tray .chip');
  await click('#tray .chip');
  await page.getByRole('button', { name: 'Next' }).click();
  await ready();
  assert.equal(
    await page.locator('[data-card]').count(),
    (await agent.call('forecourt.list', { page: 2 })).items.length,
  );
  await page.getByRole('button', { name: 'Previous' }).click();
  await ready();
  await page.locator('select[name=sort]').selectOption('year:desc');
  await ready();
  await page.locator('input[name=query]').fill('F04');
  await click('form button');
  await ready();
  await click('[data-card=F04] .primary');
  await ready();
  await shot('04-vehicle');
  const before = await agent.call('forecourt.account');
  await page.locator('[data-offer=F04-cash]').dblclick();
  await page.locator('dialog[open]').waitFor();
  await shot('05-review');
  assert.doesNotMatch(await page.locator('dialog').innerText(), /\b(null|undefined)\b/);
  assert.deepEqual(await agent.call('forecourt.account'), before);
  await click('dialog .soft');
  await page.waitForTimeout(570);
  await click('[data-offer=F04-cash]');
  const independent = await agent.call('forecourt.release', {
    hold_id: 'H2',
    request_id: 'external',
    expected_version: before.version,
  });
  assert.equal(independent.status, 'committed');
  await page.waitForTimeout(570);
  await click('dialog .primary');
  await page.getByText('Inventory changed.', { exact: false }).waitFor();
  await shot('06-conflict');
  await click('dialog .soft');
  await click('#refresh');
  await ready();
  await click('[data-offer=F04-cash]');
  await page.waitForTimeout(570);
  let dropped = false;
  await page.route('**/api/call', async (route) => {
    if (!dropped && route.request().postDataJSON().name === 'forecourt.reserve') {
      dropped = true;
      await route.fetch();
      await route.abort();
    } else await route.continue();
  });
  await click('dialog .primary');
  await page.getByText('Retry same request').waitFor();
  await shot('07-lost-reply');
  await page.waitForTimeout(570);
  await click('dialog .primary');
  await page.locator('.balance').waitFor();
  await shot('08-account');
  assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H1');
  const reserved = await agent.call('forecourt.account');
  assert.equal(reserved.available_balance, 250);
  assert.equal(reserved.holds.length, 3);
  assert.equal(reserved.holds[2].listing_id, 'F04');
  await page.reload();
  await ready();
  await page.locator('[data-release=H3]').dblclick();
  await page.waitForTimeout(570);
  assert.deepEqual(await agent.call('forecourt.account'), reserved);
  await shot('09-release-review');
  await click('dialog .primary');
  await page.locator('dialog').waitFor({ state: 'hidden' });
  await ready();
  assert.equal((await agent.call('forecourt.account')).available_balance, 350);
  await shot('10-release');
  await page.locator('main summary').click();
  assert.ok(await page.getByText('F24-cash', { exact: false }).count());
  await page.setViewportSize({ width: 390, height: 844 });
  await click('header .brand');
  await ready();
  await shot('11-mobile');
  await page.locator('summary').click();
  await page.locator('input[name=query]').fill('no match');
  await click('form button');
  await ready();
  await page.getByText('No matching vehicles').waitFor();
  await shot('12-empty');
  await click('footer a');
  await ready();
  assert.equal(
    await page.locator('article').count(),
    Object.keys(require('../gui/public/photos/credits.json')).length,
  );
  const restricted = await instance.web('scenario', 'read-only');
  await page.goto(restricted.accessUrl);
  await ready();
  await page.locator('summary').click();
  await page.locator('input[name=query]').fill('F10');
  await click('form button');
  await ready();
  await click('[data-card=F10] .primary');
  await ready();
  assert.ok(await page.locator('[data-offer=F10-cash]').isDisabled());
  await page.locator('[data-offer=F10-cash]').scrollIntoViewIfNeeded();
  await shot('13-restricted');
  const blocked = await page.evaluate(async () => {
    const csrf = (await (await fetch('/session')).json()).csrf;
    return (
      await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf },
        body: JSON.stringify({ name: 'env.snapshot', arguments: {} }),
      })
    ).status;
  });
  assert.equal(blocked, 403);
  assert.equal((await fetch(host.url + '/fixtures/minimal.json')).status, 401);
  assert.equal(
    await page.evaluate(async () => (await fetch('/fixtures/minimal.json')).status),
    404,
  );
  assert.deepEqual(errors, []);
  report.checks = [
    'Inventory / MCP parity',
    'Comparison order',
    'History navigation',
    'Pager and sort',
    'Double-click guard for both dialogs',
    'Cancel',
    'Stale version after MCP release',
    'Lost HTTP response, identical replay',
    'One freeze and return via separate MCP reads',
    'Reload',
    'Quotes',
    'Mobile overflow',
    'Empty search',
    'Photo credits',
    'Scenario permission',
    'Business boundary',
    'No page errors',
    'Focus after confirmation',
    ...(await require('./browser-regressions.cjs')(instance, browser, report, dir)),
  ];
  return report;
}
(async () => {
  let browser;
  try {
    browser = await chromium.launch(
      process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : {},
    );
    const r = await verify(browser);
    fs.writeFileSync(path.join(out, 'browser.json'), JSON.stringify(r, null, 2) + '\n');
    console.log(
      JSON.stringify({ checks: r.checks.length, shots: r.shots.length, browser: r.chromium }),
    );
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
    if (browser?.contexts()[0]?.pages()[0])
      console.log(
        (await browser.contexts()[0].pages()[0].locator('body').innerText()).slice(0, 800),
      );
  } finally {
    await browser?.close();
    await instance.close();
  }
})();
