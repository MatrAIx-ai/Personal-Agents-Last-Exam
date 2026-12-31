'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { session } = require('./run.cjs');

session(false, async ({ agent, infra, clock, registry, stateDir, run, record, event, snap, save }) => {
  const host = await require('../../../runtime/web/server.cjs').start({
    app: 'datumline',
    registry,
    stateDir,
    run,
    profile: 'sandbox',
  });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  const failedReqs = [];

  page.setDefaultTimeout(12000);
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('requestfailed', (req) => failedReqs.push(`${req.method()} ${req.url()} ${req.failure()?.errorText}`));

  const wfDir = path.join(__dirname, '../evidence/workflow');
  fs.mkdirSync(wfDir, { recursive: true });

  const ready = async () => page.waitForSelector('main[data-version]:not([inert])');
  const go = async (hashPath) => {
    const clean = hashPath.replace(/^\/+/, '');
    await page.evaluate((p) => {
      document.querySelector('main')?.setAttribute('inert', '');
      location.hash = '#/' + p;
    }, clean);
    await page.waitForSelector(`main[data-route="/${clean}"]:not([inert])`);
  };
  const step = async (name) => {
    const file = 'workflow/' + name + '.jpg';
    await page.screenshot({ path: path.join(__dirname, '../evidence', file), quality: 79 });
    const { version, snapshot } = await snap();
    const last = snapshot.audit.filter((x) => x.state_changed || x.decision === 'deny').at(-1);
    record(name, {
      file,
      route: new URL(page.url()).hash,
      version,
      last,
      feedback: await page.locator('#message').innerText(),
      visibleVersion: await page.locator('main').getAttribute('data-version'),
    });
    console.log(name, new URL(page.url()).hash);
  };

  try {
    // W1: Home Page, Search, & Active & Historic Water-Level Directory
    await page.goto(host.accessUrl);
    await ready();
    assert((await page.locator('body').innerText()).includes('Choose a region on the map'));
    await step('W1-01-home');

    await go('stations');
    assert((await page.locator('body').innerText()).includes('Active & Historic Stations'));
    await page.locator('[data-action="stations-mode"][data-mode="historic"]').click();
    await ready();
    await step('W1-02-stations-directory');

    await page.locator('#stations-filter-input').fill('9414290');
    await page.locator('#stations-results a').first().click();
    await ready();

    // W2: Station Home (Photo Gallery, 4 Plots, Units, Turn off refresh, Nearby, Favorite Star + MCP Parity)
    assert((await page.locator('h1').innerText()).includes('9414290'));
    assert.equal(await page.locator('.obs-plot-row').count(), 4, 'All 4 Station Home observation plots rendered');
    await step('W2-01-station-home');

    await page.locator('[data-action="open-photos"]').first().click();
    await page.waitForSelector('#photo-modal:not([hidden]) img');
    await page.waitForFunction(() =>
      [...document.querySelectorAll('#photo-modal img')].every((img) => img.complete && img.naturalWidth > 0),
    );
    await step('W2-02-photo-gallery');
    await page.locator('[data-action="close-modal"]').click();

    // Toggle Favorite ☆ -> ★, verify MCP favorites.list, reload, and verify persistence
    await page.locator('.star-btn[data-action="toggle-fav"]').click();
    await ready();
    const favMcp = await agent.call('datumline.favorites.list', {});
    assert(favMcp.favorites.some((f) => f.station_id === '9414290'), 'MCP reflects browser favorite.add');
    await page.reload();
    await ready();
    assert((await page.locator('.star-btn').innerText()).includes('★'));
    await step('W2-03-favorited-persisted');

    // Toggle Standard -> Metric & Turn off refresh
    await page.locator('[data-action="set-units"][data-units="metric"]').first().click();
    await ready();
    await page.locator('[data-action="toggle-refresh"]').click();
    await ready();
    const stMetric = await agent.call('datumline.station.get', { station_id: '9414290' });
    assert.equal(stMetric.account.units, 'metric');
    assert.equal(stMetric.account.auto_refresh, false);
    await page.locator('[data-action="set-units"][data-units="standard"]').first().click();
    await ready();
    await page.locator('[data-action="toggle-nearby"]').click();
    await ready();
    await step('W2-04-nearby-stations');

    // W3: Water Levels (Collapsed listing by default, Interval buttons 6 min vs 1 hr vs H/L, CSV Download, Datum error)
    await go('station/9414290/water-levels');
    assert.equal(await page.locator('#wl-data-listing').count(), 0, 'Data listing collapsed by default');
    const txt6m = await page.locator('#toggle-wl-listing-btn').innerText();
    assert(txt6m.includes('480 rows'), `Expected 480 rows at 6 min, got: ${txt6m}`);
    await step('W3-01-water-levels-6min');

    await page.locator('#toggle-wl-listing-btn').click();
    await ready();
    assert.equal(await page.locator('#wl-data-listing tbody tr').count(), 480);
    await step('W3-02-water-levels-expanded');

    await page.locator('[data-action="wl-interval"][data-interval="1h"]').click();
    await ready();
    assert.equal(await page.locator('#wl-data-listing tbody tr').count(), 48, '1 hr interval switches to 48 rows');
    await step('W3-03-water-levels-1hr');

    const wlDl = page.waitForEvent('download');
    await page.locator('[data-action="wl-export"][data-fmt="csv"]').click();
    const wlCsv = fs.readFileSync(await (await wlDl).path(), 'utf8');
    assert(wlCsv.includes('Date Time'));

    // Infra post-clock observation batch visibility
    await event(
      'gauge.observation_batch',
      {
        station_id: '9414290',
        datum: 'MLLW',
        readings: [{ timestamp: '2026-11-18T18:00:00Z', observed_ft: 6.24, quality: 'preliminary' }],
      },
      '2026-11-18T18:00:00Z',
    );
    await page.reload();
    await ready();

    // W4: Tide Predictions Directory & Station Tide Predictions (Intervals, Plot Calendar, Annual Tables, Subordinate Error)
    await go('tide-predictions');
    assert((await page.locator('body').innerText()).includes('NOAA Tide Predictions'));
    await step('W4-01-tide-predictions-dir');

    await go('station/9414290/predictions');
    const hiloRows = await page.locator('#tp-data-listing-wrap tbody tr').count();
    assert(hiloRows >= 6 && hiloRows <= 10);
    await step('W4-02-tide-predictions-hilo');

    await page.locator('#tp-options-form [name="interval"]').selectOption('1h');
    await page.locator('#tp-options-form button[type="submit"]').click();
    await ready();
    const hrRows = await page.locator('#tp-data-listing-wrap tbody tr').count();
    assert.equal(hrRows, 48, '1 hour tide prediction interval changes table to 48 rows');

    await page.locator('#tp-options-form [name="interval"]').selectOption('6m');
    await page.locator('#tp-options-form button[type="submit"]').click();
    await ready();
    const m6Rows = await page.locator('#tp-data-listing-wrap tbody tr').count();
    assert.equal(m6Rows, 480, '6 min tide prediction interval changes table to 480 rows');
    await step('W4-03-tide-predictions-6min');

    await page.locator('[data-action="tp-view"][data-view="calendar"]').click();
    await ready();
    assert((await page.locator('.cal-cell').count()) >= 28);
    await step('W4-04-tide-calendar');

    await page.locator('[data-action="tp-view"][data-view="annual"]').click();
    await ready();
    assert((await page.locator('body').innerText()).includes('Annual Published Tide Table'));
    await step('W4-05-annual-tide-table');

    // Subordinate station NAVD88 datum rejection
    await go('station/9414792/predictions');
    await page.locator('#tp-options-form [name="datum"]').selectOption('NAVD88');
    await page.locator('#tp-options-form button[type="submit"]').click();
    await page.waitForSelector('#message.error');
    const errTxt = await page.locator('#message').innerText();
    assert(errTxt.includes('datum_not_supported') && errTxt.includes('9414792'), errTxt);
    await step('W4-06-datum-not-supported');

    // W5: Currents Directory (All 3 bins of SFB1203) & Dedicated Current Predictions Page
    await go('currents');
    await page.locator('#currents-q-input').fill('SFB1203');
    await page.locator('#currents-search-form button[type="submit"]').click();
    await ready();
    assert.equal(await page.locator('table.noaa-table tbody tr').count(), 3, 'All 3 bins of SFB1203 shown');
    await step('W5-01-currents-search-bins');

    await page.locator('table.noaa-table tbody tr a').first().click();
    await ready();
    assert(page.url().includes('#/currents/predictions?id=SFB1203_'));
    assert((await page.locator('body').innerText()).includes('Flood'));
    await step('W5-02-current-predictions-page');

    const cpDl = page.waitForEvent('download');
    await page.locator('[data-action="cp-export"][data-fmt="csv"]').click();
    const cpCsv = fs.readFileSync(await (await cpDl).path(), 'utf8');
    assert(cpCsv.includes('Speed'));

    // W6: Secondary Station Products, Favorites Page & Top Navigation Pages
    for (const [slug, snapName] of [
      ['station/9414290/meteorological', 'W6-01-meteorological'],
      ['station/9414290/physocean', null],
      ['station/9414290/harcon', 'W6-02-harmonics'],
      ['station/9414290/datums', 'W6-03-datums'],
      ['station/9414290/benchmarks', null],
      ['station/9414290/reports', null],
      ['station/9414290/inundation', 'W6-04-inundation'],
      ['station/9414290/htf', null],
      ['station/9414290/sltrends', 'W6-05-sltrends'],
      ['station/9414290/extremes', null],
      ['station/9414290/ports', null],
      ['station/9414290/ofs', null],
      ['station/9414290/inventory', null],
      ['favorites', 'W6-06-favorites'],
      ['products', null],
      ['about', null],
      ['news', null],
      ['education', null],
    ]) {
      await go(slug);
      if (snapName) await step(snapName);
    }

    // Security boundary: direct management call from Web Host session returns HTTP 403
    const sess = await (await page.context().request.get(host.url + '/session')).json();
    const denied = await page.context().request.post(host.url + '/api/call', {
      headers: { origin: host.url, 'x-pale-csrf': sess.csrf },
      data: { name: 'env.snapshot', arguments: {} },
    });
    assert.equal(denied.status(), 403);
    assert.equal((await denied.json()).error, 'Business operation not permitted');
    assert.deepEqual(errors, [], 'Zero console/page errors: ' + errors.join('; '));
    assert.deepEqual(failedReqs, [], 'Zero failed network requests: ' + failedReqs.join('; '));

    record('boundary', { infraDenied: denied.status(), errors, failedReqs, chrome: browser.version() });
    save('browser');
    console.log('BROWSER E2E PASS');
  } finally {
    await browser.close();
    await host.close();
  }
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
