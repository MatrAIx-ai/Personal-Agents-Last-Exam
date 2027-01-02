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

  page.setDefaultTimeout(15000);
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
    await page.screenshot({ path: path.join(__dirname, '../evidence', file), quality: 80 });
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
    // W1: Home Page, DevTools Computed-Style Audit (Point 3), & Map "Mid-Atlantic & Southeast" + All Pins (Point 5)
    await page.goto(host.accessUrl);
    await ready();
    const homeStyles = await page.evaluate(() => {
      const cs = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const s = getComputedStyle(el);
        return {
          fontSize: s.fontSize,
          color: s.color,
          bg: s.backgroundColor,
          borderTop: s.borderTopWidth,
          borderBottomColor: s.borderBottomColor,
          width: Math.round(el.getBoundingClientRect().width),
        };
      };
      return {
        emblem: cs('.noaa-emblem-img'),
        wordmark: cs('.noaa-wordmark-img'),
        activeNav: cs('.nav-top.active'),
        chooseHeading: cs('.home-hero-copy h2'),
        gatewayBand: cs('.home-gateways-band'),
        gatewayCard: cs('.gateway-card'),
        gatewayTitle: cs('.gateway-card h3'),
        gatewayText: cs('.gateway-card p'),
        featuredNewsKicker: cs('.featured-news-kicker'),
        recentNewsHead: cs('.home-recent-head h4'),
        readMoreBtn: cs('.home-news-copy .btn-primary'),
        alertText: document.querySelector('.alert-banner a')?.textContent?.trim(),
        extraBelowSearch: document.querySelectorAll('#home-search-form select, #home-region').length,
        homeSvgStates: document.querySelectorAll('.tac_map .states').length,
      };
    });
    assert.equal(homeStyles.emblem.width, 60, 'Official NOAA emblem is 60 px wide');
    assert.equal(homeStyles.wordmark.width, 144, 'Tides & Currents wordmark is 144 px wide');
    assert.equal(homeStyles.activeNav.fontSize, '16px', 'Header menu is 16 px');
    assert.equal(homeStyles.chooseHeading.fontSize, '20px', 'Choose a region heading is 20 px');
    assert.equal(homeStyles.chooseHeading.color, 'rgb(21, 73, 146)', 'Choose a region heading is rgb(21, 73, 146)');
    assert.equal(homeStyles.extraBelowSearch, 0, 'Nothing below the Home search field');
    assert.equal(homeStyles.alertText, 'High and Low Water Conditions.', 'Exact NOAA alert bar text');
    assert.equal(homeStyles.gatewayBand.bg, 'rgb(255, 255, 255)', 'Product gateways on pure white background');
    assert.equal(homeStyles.gatewayCard.borderTop, '0px', 'Product gateways have no boxes/borders');
    assert.equal(homeStyles.gatewayTitle.fontSize, '20px', 'Product gateway title is 20 px');
    assert.equal(homeStyles.gatewayText.fontSize, '16px', 'Product gateway text is 16 px');
    assert.equal(homeStyles.featuredNewsKicker.fontSize, '16px', 'Featured News kicker is 16 px');
    assert.equal(homeStyles.recentNewsHead.fontSize, '24px', 'Recent News heading is 24 px');
    assert.equal(homeStyles.readMoreBtn.bg, 'rgb(21, 73, 146)', 'Read More button is rgb(21, 73, 146)');
    assert(homeStyles.homeSvgStates >= 25, 'Official clickable US state + insets SVG map rendered');
    await step('W1-01-home');

    // Tides & Currents Map: all 302 pins (zero 160-pin cap) + "Mid-Atlantic & Southeast"
    await go('map');
    const totalPins = await page.locator('.all-station-pins circle').count();
    assert.equal(totalPins, 302, `Expected all 302 active WL pins on map (no 160 cap), got ${totalPins}`);
    await go('map?region=Mid-Atlantic+%26+Southeast');
    const midSePins = await page.locator('.all-station-pins circle').count();
    assert(midSePins >= 50, `Mid-Atlantic & Southeast map shows ${midSePins} pins`);

    // Universal Search: Oakland, Golden Gate, ZIP 94123, lat,lon 38,-122
    for (const q of ['Oakland', 'Golden Gate', '94123']) {
      await go(`all-stations?q=${encodeURIComponent(q)}`);
      assert((await page.locator('table.noaa-table tbody tr').count()) >= 1, `Search "${q}" returned rows`);
    }

    // Active & Historic Water-Level Directory (302 -> 3,234) + Mobile 390px "Jump to area" <select>
    await go('stations');
    const activeLinks = await page.locator('#stations-results a').count();
    assert.equal(activeLinks, 302);
    await page.locator('[data-action="stations-mode"][data-mode="historic"]').click();
    await ready();
    const allLinks = await page.locator('#stations-results a').count();
    assert(allLinks >= 3230, `Expected >= 3,230 active + historic links, got ${allLinks}`);
    await step('W1-02-stations-directory');

    // Check 390x844 mobile "Jump to area" compact <select> (sidebar hidden)
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileJumpVisible = await page.locator('#mobile-area-select').isVisible();
    const desktopSidebarVisible = await page.locator('.desktop-area-sidebar').isVisible();
    assert.equal(mobileJumpVisible, true, 'Mobile 390px shows compact Jump to area select');
    assert.equal(desktopSidebarVisible, false, 'Mobile 390px hides 39-area sidebar list');
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.locator('[data-action="stations-mode"][data-mode="active"]').click();
    await ready();

    // W2: Station Home (DMM coords, Real USGS static map, Photo gallery, Wind arrows, Open-tab subnav, Favorite)
    await go('station/9414290');
    const stHomeText = await page.locator('body').innerText();
    assert(stHomeText.includes("37° 48.4' N") && stHomeText.includes("122° 28.0' W"), 'Degrees & decimal minutes coordinates shown');
    assert.equal(await page.locator('.obs-plot-row').count(), 4, 'All 4 Station Home observation plots rendered');
    const mapNaturalW = await page.evaluate(() => document.querySelector('#sec-directions .static-map-box img')?.naturalWidth || 0);
    assert(mapNaturalW >= 400, 'Real USGS/NOAA static map image loaded beside How to reach');
    await step('W2-01-station-home');

    await page.locator('[data-action="open-photos"]').first().click();
    await page.waitForSelector('#photo-modal:not([hidden]) img');
    await page.waitForFunction(() =>
      [...document.querySelectorAll('#photo-modal img')].every((img) => img.complete && img.naturalWidth > 0),
    );
    await step('W2-02-photo-gallery');
    await page.locator('[data-action="close-modal"]').click();

    await page.locator('.star-btn[data-action="toggle-fav"]').click();
    await ready();
    const favMcp = await agent.call('datumline.favorites.list', {});
    assert(favMcp.favorites.some((f) => f.station_id === '9414290'), 'MCP reflects browser favorite.add');
    await page.reload();
    await ready();
    assert((await page.locator('.star-btn').innerText()).includes('★'));
    await step('W2-03-favorited-persisted');

    await page.locator('[data-action="toggle-nearby"]').click();
    await ready();
    await step('W2-04-nearby-stations');

    // Verify Honolulu (1612340 — no OFS) omits OFS link, Guam (1630000) shows East, Pago Pago (1770000) shows South
    await go('station/1612340');
    assert.equal(await page.locator('.station-subnav a[href$="/ofs"]').count(), 0, 'No OFS tab on Honolulu 1612340');
    await go('station/1770000');
    assert((await page.locator('body').innerText()).includes("14° 16.8' S"), 'Pago Pago shows South latitude');

    // W3: Water Levels (Month/Day/Year selects, Visual Datums SVG, Separate Verified/Preliminary, Round Y ticks, San Diego June 2025)
    await go('station/9410170/water-levels?from=2025-06-10&to=2025-06-11&interval=6m&tz=GMT');
    assert((await page.locator('#toggle-wl-listing-btn').innerText()).includes('480 rows'), 'San Diego June 10-11, 2025 has all 480 6-min rows');

    await go('station/9414290/water-levels');
    assert.equal(await page.locator('#wl-options-form input[type="date"]').count(), 0, 'Replaced raw input[type=date] with Month/Day/Year selects');
    assert.equal(await page.locator('.visual-datums-box svg').count(), 1, 'Visual height-scaled Datums SVG rendered beside chart');
    assert.equal(await page.locator('#wl-data-listing').count(), 0, 'Data listing collapsed by default');
    assert((await page.locator('#toggle-wl-listing-btn').innerText()).includes('480 rows'));
    await step('W3-01-water-levels-6min');

    await page.locator('#toggle-wl-listing-btn').click();
    await ready();
    assert.equal(await page.locator('#wl-data-listing tbody tr').count(), 480);
    await step('W3-02-water-levels-expanded');

    await page.locator('[data-action="wl-interval"][data-interval="1h"]').click();
    await ready();
    assert.equal(await page.locator('#wl-data-listing tbody tr').count(), 48);
    await step('W3-03-water-levels-1hr');

    const wlDl = page.waitForEvent('download');
    await page.locator('[data-action="wl-export"][data-fmt="csv"]').click();
    assert(fs.readFileSync(await (await wlDl).path(), 'utf8').includes('Date Time'));

    // W4: Tide Predictions (Nationwide 3,502 + "38,-122" search + Intervals + Calendar + Annual + Subordinate error)
    await go('tide-predictions');
    assert((await page.locator('body').innerText()).includes('3502'));
    await step('W4-01-tide-predictions-dir');

    await go('tide-predictions?q=38,-122');
    assert((await page.locator('table.noaa-table tbody tr').count()) >= 10, '38,-122 search works on Tide Predictions');

    await go('station/9414290/predictions');
    assert((await page.locator('#tp-data-listing-wrap tbody tr').count()) >= 6);
    await step('W4-02-tide-predictions-hilo');

    await page.locator('#tp-options-form [name="interval"]').selectOption('6m');
    await page.locator('#tp-options-form button[type="submit"]').click();
    await ready();
    assert.equal(await page.locator('#tp-data-listing-wrap tbody tr').count(), 480);
    await step('W4-03-tide-predictions-6min');

    await page.locator('[data-action="tp-view"][data-view="calendar"]').click();
    await ready();
    assert((await page.locator('.cal-cell').count()) >= 28);
    await step('W4-04-tide-calendar');

    await page.locator('[data-action="tp-view"][data-view="annual"]').click();
    await ready();
    assert((await page.locator('body').innerText()).includes('Annual Published Tide Table'));
    await step('W4-05-annual-tide-table');

    await go('station/9414792/predictions');
    await page.locator('#tp-options-form [name="datum"]').selectOption('NAVD88');
    await page.locator('#tp-options-form button[type="submit"]').click();
    await page.waitForSelector('#message.error');
    await step('W4-06-datum-not-supported');

    // W5: Currents Directory (California = 334, SFB1203 = 3 bins) & Dedicated Current Predictions Page
    await go('currents');
    assert((await page.locator('body').innerText()).includes('California (334)'));
    await page.locator('#currents-q-input').fill('SFB1203');
    await page.locator('#currents-search-form button[type="submit"]').click();
    await ready();
    assert.equal(await page.locator('table.noaa-table tbody tr').count(), 3);
    await step('W5-01-currents-search-bins');

    await page.locator('table.noaa-table tbody tr a').first().click();
    await ready();
    assert(page.url().includes('#/currents/predictions?id=SFB1203_'));
    await step('W5-02-current-predictions-page');

    // W6: Complete NOAA Product Pages (6-tab Coastal Inundation, Monthly/Annual HTF, Inundation Analysis, Sea Level Trends 3 tabs + unpublished Guam, PORTS, OFS, Datums HAT/LAT, Data Inventory timeline, Astronomical, News, About, Education)
    await go('station/9414290/meteorological');
    await step('W6-01-meteorological');

    await go('station/9414290/harcon');
    await step('W6-02-harmonics');

    await go('station/9414290/datums');
    const datTxt = await page.locator('body').innerText();
    assert(datTxt.includes('HAT') && datTxt.includes('LAT') && datTxt.includes('Max Tide') && datTxt.includes('Min Tide'));
    await step('W6-03-datums');

    await go('station/9414290/inundation');
    assert.equal(await page.locator('.product-tabs button').count(), 6, 'Coastal Inundation Dashboard has all 6 tabs');
    for (const tabKey of ['historical', 'frequency', 'topten', 'sltrend', 'exceedance', 'water']) {
      await page.locator(`[data-action="inund-tab"][data-tab="${tabKey}"]`).click();
      await ready();
    }
    await step('W6-04-inundation');

    await go('station/9414290/htf-monthly');
    await go('station/9414290/htf');
    await go('station/9414290/inundation-analysis');

    await go('station/1630000/sltrends');
    const guamSltTxt = await page.locator('body').innerText();
    assert(guamSltTxt.includes('No sea level trend is published') && !guamSltTxt.includes('0 ± 0'));

    await go('station/9414290/sltrends');
    assert.equal(await page.locator('.product-tabs button').count(), 3, 'Sea Level Trends has Trends, Extremes, Variability tabs');
    await page.locator('[data-action="slt-tab"][data-tab="variability"]').click();
    await ready();
    await page.locator('[data-action="slt-tab"][data-tab="trends"]').click();
    await ready();
    await step('W6-05-sltrends');

    await go('ports');
    await go('station/9414290/ports');
    assert((await page.locator('body').innerText()).includes('San Francisco Bay PORTS'));

    await go('models');
    await go('station/9414290/ofs');
    const ofsPlotW = await page.evaluate(() => document.querySelector('.ofs-plot-card img')?.naturalWidth || 0);
    assert(ofsPlotW >= 300, 'Real NOAA saved static OFS forecast PNG loaded');

    for (const slug of [
      'station/9414290/inventory',
      'station/9414290/benchmarks',
      'station/9414290/reports',
      'station/9414290/extremes',
      'station/9414290/physocean',
      'station/9414290/astronomical',
      'currents/active-historic',
      'historic-tide-tables',
      '1min',
      'publications',
      'products',
      'news',
      'about',
      'about?page=navigation_services',
      'about?page=coastal_hazards',
      'education?page=glossary',
      'education?page=faq',
    ]) {
      await go(slug);
    }

    await go('favorites');
    await step('W6-06-favorites');

    // Security boundary: direct management call from Web Host session returns HTTP 403
    const sess = await (await page.context().request.get(host.url + '/session')).json();
    const denied = await page.context().request.post(host.url + '/api/call', {
      headers: { origin: host.url, 'x-pale-csrf': sess.csrf },
      data: { name: 'env.snapshot', arguments: {} },
    });
    assert.equal(denied.status(), 403);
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
