'use strict';

const assert = require('node:assert/strict');
const { join } = require('node:path');
const { episodes } = require('../data/episodes.cjs');

// Exercise the real inventory and buyer accounts. The host and all records are
// local. The only network faults are deliberate interruptions of page requests.
module.exports = async function regressions(instance, browser, report, dir) {
  const run = 'review';
  const host = await instance.web('sandbox', run);
  const agent = await instance.client('agent', run);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const ready = () => page.locator('main[aria-busy=false]').waitFor();
  const goto = async (path) => {
    await page.goto(host.url + path);
    await ready();
  };
  const choose = async (selector) => {
    await page.locator(selector).first().press('Enter');
    await ready();
  };
  const focused = (selector) => page.evaluate((s) => document.activeElement.matches(s), selector);
  const scroll = () => page.evaluate(() => scrollY);
  const query = page.locator('input[name=query]');
  const maximum = page.locator('input[name=max_price]');
  const account = () => agent.call('forecourt.account');
  const checks = [];
  try {
    await page.goto(host.accessUrl);
    await ready();
    assert.equal(await page.evaluate(async () => (await fetch('/favicon.ico')).status), 200);
    const icon = await page.locator('link[rel=icon]').getAttribute('href');
    assert.equal(icon, '/favicon.ico');
    checks.push('Local favicon');
    const matching = await agent.call('forecourt.list', { filters: { query: 'Model Y' } });
    assert.equal(matching.total, 23);
    const cheapest = matching.items.slice(0, 3).map((item) => item.listing_id);
    assert.deepEqual(cheapest, ['F13', 'F05', 'F26']);
    report.search = [];
    for (const width of [1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await goto('/');
      await query.fill('Model Y');
      await query.press('Enter');
      await ready();
      assert.ok(await focused('input[name=query]'));
      assert.equal(await query.inputValue(), 'Model Y');
      assert.equal(await scroll(), 0);
      const count = page.locator('.heading p');
      assert.match(await count.innerText(), /^23 vehicles/);
      const cards = page.locator('[data-card]');
      await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
      const ids = (await cards.evaluateAll((items) => items.map((el) => el.dataset.card))).slice(
        0,
        3,
      );
      assert.deepEqual(ids, cheapest);
      const bounds = [];
      for (const el of [count, cards.nth(0), cards.nth(1), cards.nth(2)]) {
        const box = await el.boundingBox();
        assert.ok(box && box.y >= 0 && box.y + box.height <= 900);
        bounds.push([box.y, box.y + box.height]);
      }
      const file = 'search-' + width + '.jpg';
      await page.screenshot({ path: join(dir, file), type: 'jpeg', quality: 80 });
      report.search.push({
        file,
        run,
        viewport: page.viewportSize(),
        query: await query.inputValue(),
        focus: await page.evaluate(() => document.activeElement.name),
        scrollY: await scroll(),
        total: matching.total,
        ids,
        verticalBounds: bounds,
      });
      checks.push('Enter keeps search, total and cheapest row visible at ' + width);
    }
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.locator('select[name=colour]').selectOption('Blue');
    await ready();
    const blue = await agent.call('forecourt.list', {
      filters: { query: 'Model Y', colour: 'Blue' },
    });
    const visible = await page
      .locator('[data-card]')
      .evaluateAll((items) => items.map((el) => el.dataset.card));
    assert.deepEqual(
      visible,
      blue.items.map((item) => item.listing_id),
    );
    for (const id of ['F13', 'F21', 'F39']) {
      assert.ok(visible.includes(id));
      assert.match(
        await page.locator('[data-card=' + id + '] img').getAttribute('alt'),
        /^Blue Model Y/,
      );
    }
    assert.ok(!visible.includes('F09'));
    await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode())));
    await page.screenshot({
      path: join(dir, 'blue-model-y.jpg'),
      type: 'jpeg',
      quality: 80,
      fullPage: true,
    });
    report.paint = { file: 'blue-model-y.jpg', run, viewport: page.viewportSize(), ids: visible };
    checks.push('Blue Model Y filter pairs the two pale blue images and excludes Stealth Grey');
    await goto('/?model=Model+Y&sort=price:desc');
    assert.equal(
      await page.locator('[data-card] figcaption').count(),
      await page.locator('[data-card]').count(),
    );
    assert.match(await page.locator('[data-card] small').first().textContent(), /Delivery/);
    const before = page.url();
    await page.evaluate(() => window.scrollTo(0, 600));
    const offset = await scroll();
    assert.ok(offset > 0);
    // Programmatic activation avoids the test driver scrolling to the link.
    await page
      .locator('[data-card] .primary')
      .first()
      .evaluate((a) => a.click());
    await ready();
    assert.match(await page.locator('.specs').innerText(), /WLTP/);
    assert.match(await page.locator('.specs a').innerText(), /\d{4}-\d\d-\d\d/);
    await choose('[data-return]');
    assert.equal(page.url(), before);
    assert.equal(await scroll(), offset);
    await page
      .locator('[data-card] .primary')
      .first()
      .evaluate((a) => a.click());
    await ready();
    await page.goBack();
    await ready();
    assert.equal(await scroll(), offset);
    await page.evaluate(() => window.scrollTo(0, 0));
    await choose('#refresh');
    assert.equal(await scroll(), 0);
    checks.push(
      'Delivery and representative image labels',
      'Detail specifications with dated source',
      'Inventory return restores filters, sort and scroll',
      'Back then Refresh uses current scroll',
    );
    await goto('/?sort=year:desc');
    await query.fill('Model 3');
    await maximum.fill('63100');
    await choose('.pager button:last-child');
    assert.ok(await focused('.grid .picture'));
    assert.equal(await query.inputValue(), 'Model 3');
    assert.equal(await maximum.inputValue(), '63100');
    assert.ok(!new URL(page.url()).searchParams.has('query'));
    await choose('#refresh');
    assert.equal(await query.inputValue(), 'Model 3');
    assert.equal(await maximum.inputValue(), '63100');
    const second = page.url();
    for (const button of (await page.locator('[data-compare]').all()).slice(0, 4))
      await button.press('Enter');
    const prior = await scroll();
    await choose('#tray .primary');
    assert.equal(await page.locator('.column figcaption').count(), 4);
    assert.equal(await page.locator('.column .specs a').count(), 4);
    const moneyFits = () =>
      page.locator('.column .line strong').evaluateAll((cells) => {
        const amounts = cells.filter((x) => x.textContent.startsWith('A$'));
        return (
          amounts.length >= 20 &&
          amounts.every((x) => {
            const range = document.createRange();
            range.selectNodeContents(x);
            return range.getClientRects().length === 1 && x.scrollWidth <= x.clientWidth + 1;
          })
        );
      });
    assert.ok(await moneyFits());
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await moneyFits());
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.setViewportSize({ width: 1280, height: 900 });
    await choose('[data-return]');
    assert.equal(page.url(), second);
    assert.equal(await scroll(), prior);
    await choose('#tray .chip');
    assert.ok(await focused('#tray .chip'));
    for (let i = 0; i < 3; i++) await choose('#tray .chip');
    assert.ok(await focused('[data-compare]'));
    checks.push(
      'Next keeps draft text and focuses first result',
      'Refresh preserves draft text',
      'Four-car compare amounts at 1280 and 390',
      'Compare return restores page and scroll',
      'Remove chip restores focus',
    );
    await goto('/');
    await query.fill('x'.repeat(121));
    await choose('form button');
    assert.ok(await focused('[name=query]'));
    assert.match(await page.locator('#query-error').textContent(), /120/);
    assert.equal((await query.inputValue()).length, 121);
    await query.fill('7 seats');
    await maximum.fill('100000001');
    await choose('form button');
    assert.ok(await focused('[name=max_price]'));
    assert.match(await page.locator('#max_price-error').textContent(), /100,000,000/);
    await maximum.fill('');
    await choose('form button');
    assert.ok(await page.locator('[data-card]').count());
    assert.ok(
      (await page.locator('[data-card] .body').allTextContents()).every((text) =>
        text.includes('7 seats'),
      ),
    );
    checks.push('Long search and high price show inline errors without losing form');
    const words = ['Model Y Parramatta', 'red model y', 'demonstrator', '7 seats', '2026'];
    for (const term of words) {
      const r = await agent.call('forecourt.list', { filters: { query: term } });
      assert.ok(r.total > 0, term);
      for (const item of r.items) {
        if (term === 'Model Y Parramatta')
          assert.ok(item.model === 'Model Y' && item.location === 'Parramatta');
        if (term === 'red model y')
          assert.ok(item.model === 'Model Y' && item.colour.toLowerCase().includes('red'));
        if (term === 'demonstrator') assert.equal(item.condition, 'demonstrator');
        if (term === '7 seats') assert.equal(item.seats, 7);
        if (term === '2026') assert.equal(item.year, 2026);
      }
    }
    const year = await agent.call('forecourt.list', { filters: { query: '2026' } });
    assert.equal(
      year.total,
      (await agent.call('forecourt.list', { filters: { year: 2026 } })).total,
    );
    const vin = year.items[0].vin;
    assert.equal(
      (await agent.call('forecourt.list', { filters: { query: vin } })).items[0].vin,
      vin,
    );
    checks.push('Word search by field, year and complete VIN');
    await page.setViewportSize({ width: 390, height: 844 });
    await goto('/');
    await choose('summary');
    for (const [name, value] of [
      ['model', 'Model Y'],
      ['location', 'Parramatta'],
    ]) {
      const selector = 'select[name=' + name + ']';
      await page.locator(selector).focus();
      await page.locator(selector).selectOption(value);
      await ready();
      assert.ok(await focused(selector));
      assert.ok(await page.locator('details[open] form').isVisible());
    }
    checks.push('Mobile filter panel stays open with focus');
    await goto('/vehicle?id=F03');
    const original = await account();
    await choose('[data-offer=F03-cash]');
    await choose('dialog .primary');
    await page.getByText('Request declined').waitFor();
    assert.ok(await page.locator('dialog .primary').isDisabled());
    assert.match(await page.locator('dialog [role=alert]').innerText(), /insufficient/i);
    assert.deepEqual(await account(), original);
    await choose('dialog .soft');
    checks.push('Definitive refusal is distinct from lost response');
    await goto('/vehicle?id=F04');
    await choose('[data-offer=F04-cash]');
    let interrupted = false;
    await page.route('**/api/call', async (route) => {
      if (!interrupted && route.request().postDataJSON().name === 'forecourt.account') {
        interrupted = true;
        await route.abort();
      } else await route.continue();
    });
    await choose('dialog .primary');
    await page.getByText('Could not load My holds.', { exact: false }).waitFor();
    assert.doesNotMatch(await page.locator('#alert').innerText(), /balances are shown/);
    assert.ok(await focused('main button'));
    const committed = await account();
    assert.equal(committed.holds.length, original.holds.length + 1);
    await choose('main button');
    assert.deepEqual(await account(), committed);
    await page.locator('.balance').waitFor();
    checks.push('Committed hold survives failed account read and read-only recovery');
    const listing = (await agent.call('forecourt.detail', { listing_id: 'F04' })).item;
    const contents = async (selector) => {
      const car = page.locator(selector);
      const text = await car.innerText();
      for (const field of ['model', 'trim', 'colour', 'location', 'vin'])
        assert.ok(text.includes(listing[field]), field);
      assert.equal(await car.locator('img').getAttribute('src'), '/photos/' + listing.photo);
    };
    await contents('.panel:has([data-release=H3]) .hold-car');
    await choose('[data-release=H3]');
    await contents('dialog .hold-car');
    await choose('dialog .primary');
    await page.locator('dialog').waitFor({ state: 'hidden' });
    await ready();
    assert.ok(await focused('main h1'));
    checks.push('Hold and release show matching car and photograph', 'Focus after release');
    const infra = await instance.client('infra', run);
    const initial = await infra.call('env.snapshot');
    const empty = Array.from(episodes()).find((e) => e.data.holds.length === 0);
    const bundle = structuredClone(initial.snapshot.resources.bundle);
    bundle.dataset.expected_counts.records = empty.data.listings.length;
    bundle.dataset.dataset_id = 'forecourt-browser-empty';
    const loaded = await infra.call('env.load_seed', {
      expected_version: initial.version,
      request_id: 'empty-account',
      virtual_now: empty.now,
      data: empty.data,
      bundle,
    });
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 250));
    await choose('#refresh');
    await page.getByText('No holds yet').waitFor();
    assert.equal((await account()).holds.length, 0);
    checks.push('Empty buyer account with real historical seed');
    assert.deepEqual(errors, []);
    return checks;
  } finally {
    await page.close();
  }
};
