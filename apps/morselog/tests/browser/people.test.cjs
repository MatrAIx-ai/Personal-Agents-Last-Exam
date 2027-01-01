'use strict';
// Browser tests of other people than Maya Chen (Playwright + node:test): six of the hundred of seeds/index.json, among them
// Ukrainian, Spanish and Vietnamese names, a pregnancy, a ketogenic diet, insulin, and diaries that stopped months ago. Each is
// opened as gui/README.md says, on the pages that show their records, at 1280 and 390 px.
//
//   node --test apps/morselog/tests/browser/people.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const {startMorselog, REGISTRY} = require('./support/host.cjs');
const {launch, openPage, idle, visit} = require('./support/browser.cjs');
const {load} = require('../../tools/load-seed.cjs');

const {users} = require('../../seeds/index.json'), TODAY = '2026-11-18';
const PEOPLE = ['philadelphia-oksana-bondarenko', 'san-diego-xochitl-rivas', 'houston-linh-tran', 'houston-adaeze-nwosu', 'san-diego-ian-prescott', 'philadelphia-abby-stoltzfus'];
const PAGES = ['/diary/DAY', '/dashboard', '/trends/charts', '/trends/report', '/targets', '/foods/custom', '/foods/recipes', '/more/sharing', '/more/account'];
let browser;
test.before(async () => { browser = await launch(); });
test.after(async () => { if (browser) await browser.close(); });
const open = async host => { const page = await openPage(await browser.newContext({viewport: {width: 1280, height: 1000}})); await page.goto(host.accessUrl); await idle(page); return page; };
const act = async (page, locator) => { await locator.click(); await idle(page); };

for (const id of PEOPLE) {
  const user = users.find(u => u.id === id);
  test(user.name + ': their own pages, whole at 1280 and 390 px, and the last day they logged', {timeout: 600000}, async () => {
    const host = await startMorselog({user: id});
    try {
      const page = await open(host), agent = (name, args) => host.agent.call('morselog.' + name, args);
      const last = (await agent('account.get', {})).last_date;
      assert.equal((await page.locator('.account-name').innerText()).trim(), user.name);
      for (const width of [1280, 390]) {
        await page.setViewportSize({width, height: width < 500 ? 844 : 1000});
        for (const at of PAGES) {
          await visit(page, host.url, at.replace('DAY', last));
          assert.equal(await page.locator('.page-error, .fatal').count(), 0, at);
          assert.doesNotMatch(await page.locator('body').innerText(), /\bMaya\b|Ana Rivera/, at + ' is about this person');
          assert.deepEqual(await page.evaluate(() => [document.documentElement.scrollWidth > innerWidth ? 'the page scrolls sideways' : null,
            ...[...document.querySelectorAll('main td:not(.n-bar), main th, main button, main h1:not(.visually-hidden), main h2, main h3, main .entry *, main .row-name, .account-chip')]
              .filter(e => e.clientWidth && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline').map(e => 'cut off: ' + e.innerText)].filter(Boolean)), [], at + ' at ' + width + ' px');
        }
      }
      await page.setViewportSize({width: 1280, height: 1000});
      assert.match((await page.locator('.account-facts').first().innerText()).replace(/_/g, ' '), new RegExp(user.time_zone.replace(/_/g, ' ')));
      // Protein and fat are measured against the split, or without one against their own nutrient target.
      await visit(page, host.url, '/diary/' + last);
      const {macros, targets} = await agent('diary.get', {date: last}), row = n => targets.rows.find(r => r.nutrient === n);
      for (const [i, key] of [[1, 'protein'], [3, 'fat']]) {
        const target = macros[key].target ?? row(key).minimum ?? row(key).maximum;
        assert.match(await page.locator('.macro').nth(i).innerText(), target === null ? /No target/ : new RegExp(' / ' + target.toLocaleString('en-US', {maximumFractionDigits: 1}).replace('.', '\\.') + ' g'), key);
      }
      // A diary that stopped long ago leads back to where it stopped.
      const stopped = last < '2026-11-16', line = page.locator('.last-food:visible');
      await visit(page, host.url, '/diary/' + TODAY);
      assert.equal(await line.count(), stopped ? 1 : 0);
      if (stopped) {
        await act(page, line.locator('a'));
        assert.equal(new URL(page.url()).pathname, '/diary/' + last);
        assert.ok(await page.locator('.entry[data-entry-id]').count() > 0, 'that day has food');
        await visit(page, host.url, '/trends/report');
        assert.ok(await page.getByText('Nothing to average yet').isVisible());
        await act(page, line.locator('a'));
        assert.equal(new URL(page.url()).searchParams.get('to'), last);
        assert.ok(await page.locator('[data-tile="energy"]').isVisible(), 'the four weeks have averages');
        await visit(page, host.url, '/dashboard?open=coach');
        await act(page, page.locator('[data-ask="habits"]'));
        assert.match(await page.locator('.coach-answer').last().innerText(), /The last 28 days hold no food\. The diary stops on/);
      }
      assert.deepEqual(page.morselog.errors, []);
      assert.deepEqual(page.morselog.strays, []);
      await page.context().close();
    } finally { await host.close(); }
  });
}

test('a Host that is open changes person when the loader puts another one into its run', async () => {
  const host = await startMorselog({seed: 'default'});
  try {
    const page = await open(host);
    assert.equal((await page.locator('.account-name').innerText()).trim(), 'Maya Chen');
    const {status} = await load({user: 'san-diego-xochitl-rivas', run: host.run, state_dir: host.stateDir, registry: REGISTRY, profile: null});
    assert.equal(status, 'ok');
    await page.reload();
    await idle(page);
    assert.equal((await page.locator('.account-name').innerText()).trim(), 'Xochitl Rivas');
    await page.context().close();
  } finally { await host.close(); }
});
