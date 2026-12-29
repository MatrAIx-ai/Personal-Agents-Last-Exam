#!/usr/bin/env node
'use strict';
// Drives Switchback's twelve pages in Chromium on the public business Web Host
// and compares what they show with the same Agent tools and Infra snapshots.
// Needs the repository's dev dependency: npm ci && npx playwright install chromium
// Run from a full checkout: node apps/switchback/tests/browser.cjs
// Screenshots and a report go to .artifacts/web/switchback/. The curated,
// annotated workflow sequences are written by evidence/capture.cjs instead.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const root = path.resolve(__dirname, '../../..');
const {chromium} = require('playwright');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {prepare} = require(path.join(root, 'runtime/prepare.cjs'));
const {prepareRun} = require('../examples/web-demo.cjs');
const out = path.join(root, '.artifacts/web/switchback');

// A record number as the pages print it: the digits of the stored ID.
const refNo = id => id.replace(/^[a-z-]+-(?=\d+$)/, '');
// Stored IDs that must not be printed to the user (reservations, payments, holds, closures, alerts, saved records, sites).
const RAW_ID = /\b(?:res|pay|hold|cl|al|equip|comp|card|pol|sb-notice)-[a-z0-9-]+|\bsb-dana\b|\b[a-z]{2}-[A-Z]\d{2}\b/;
const addDaysTest = (date, n) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
// Every visible text node inside #app must render at 12px or more.
async function smallText(page) {
  return page.evaluate(() => {
    const bad = [], walker = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue;
      const e = n.parentElement, s = getComputedStyle(e), r = e.getBoundingClientRect();
      if (s.display === 'none' || s.visibility === 'hidden' || !r.width || !r.height || e.closest('dialog:not([open])')) continue;
      if (parseFloat(s.fontSize) < 12) bad.push(`${e.tagName}.${e.className}: ${parseFloat(s.fontSize)}px "${n.textContent.trim().slice(0, 30)}"`);
    }
    return bad;
  });
}

(async () => {
  fs.mkdirSync(out, {recursive: true});
  // A disposable registry whose initial_time is fixtures/clock.json (2027-05-20).
  const prepared = prepare(path.join(root, 'apps/switchback'));
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'switchback-browser-'));
  const browser = await chromium.launch({headless: true});
  const checks = [], errors = [], report = {app: 'switchback', checked_at: new Date().toISOString(), node: process.version, browser: browser.version(), checks, passed: false};
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  let host, readOnlyHost, desertHost, highHost, infra, context, page;
  try {
    host = await start({app: 'switchback', registry: prepared.registry, stateDir, run: 'browser', profile: 'sandbox'});
    infra = new Client('switchback', 'infra', 'browser', stateDir, 'switchback-browser-inspector', {registry: prepared.registry});
    await infra.initialize();
    // An independent Agent MCP client on the same run, as another session would be.
    const other = new Client('switchback', 'agent', 'browser', stateDir, 'switchback-browser-other-agent', {registry: prepared.registry});
    await other.initialize();
    const agent = (name, args = {}) => host.client.call('switchback.' + name, args);
    const snapshot = async () => (await infra.call('env.snapshot')).snapshot.data;
    const version = async () => (await infra.call('env.snapshot')).version;
    let otherN = 0;
    const otherWrite = async (name, args) => {
      const r = await other.call('switchback.' + name, {expected_version: await version(), request_id: 'other-' + (++otherN), ...args});
      assert.equal(r.status, 'committed', name + ': ' + JSON.stringify(r).slice(0, 200)); return r;
    };
    context = await browser.newContext({viewport: {width: 1280, height: 900}});
    page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    // In-app navigation to a path, as a link click does (History API), then wait for that page.
    const visit = (p, path) => p.evaluate(u => { history.pushState(null, '', u); dispatchEvent(new PopStateEvent('popstate')); }, path);
    const go = async (path, name) => { await visit(page, path); await page.locator(`#page[data-page=${name}]`).waitFor(); await idle(); };
    // After a control that navigates (a select, a pager button), wait for the new render.
    const settled = async () => { await page.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false'); };
    const text = () => page.locator('#page').innerText();
    const flash = async kind => { const f = page.locator(`[data-flash=${kind}]`); await f.waitFor(); await idle(); return f.innerText(); };
    const inlineError = async scope => { const e = (scope ? page.locator(scope) : page).locator('.sb-error[data-error-code]').first(); await e.waitFor(); return e.getAttribute('data-error-code'); };
    const shots = [];
    const shot = async name => { await page.screenshot({path: path.join(out, name + '.png'), fullPage: true}); shots.push(name + '.png'); };
    const isoLike = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
    // A "Sort by" menu: open it, pick the order, wait for the page in that order.
    const sortBy = async (menu, key) => { await page.locator(`[data-action=sort-${menu}]`).click(); await page.locator(`[data-sort-menu=${menu}] [data-sort-option=${key}]`).click(); await settled(); };

    await page.goto(host.accessUrl);
    await page.locator('#page[data-page=home]').waitFor(); await idle();
    record('Host serves the Switchback controller; the access link opens the home page and leaves the token out of the address', new URL(page.url()).hash === '' && new URL(page.url()).pathname === '/');
    const homeCards = await page.locator('[data-campgrounds] [data-facility-id]').evaluateAll(l => l.map(e => e.dataset.facilityId));
    const byDistance = (await agent('facilities.search')).facilities.sort((a, b) => a.distance_miles - b.distance_miles).map(x => x.id);
    record('Home lists the campgrounds nearest the account home first, each with its photo', JSON.stringify(homeCards) === JSON.stringify(byDistance) &&
      (await page.locator('[data-campgrounds] img[data-photo]').evaluateAll(l => l.every(i => i.complete && i.naturalWidth > 0))));
    const upcoming0 = (await agent('reservations.list', {state: 'confirmed'})).reservations.map(r => r.id);
    record('Home shows the upcoming confirmed trips by reservation number', JSON.stringify(await page.locator('[data-reservation-id]').evaluateAll(l => l.map(e => e.dataset.reservationId))) === JSON.stringify(upcoming0.slice(0, 4)));
    const header = await page.evaluate(() => { const h = document.querySelector('.sb-header'); return {search: !!h.querySelector('[role=search] input[type=search]'), help: h.querySelector('[data-nav=help-head]')?.innerText, helpHref: h.querySelector('[data-nav=help-head]')?.getAttribute('href'),
      account: h.querySelector('[data-nav=account-head]')?.innerText, menu: h.querySelector('[data-action=menu]')?.getAttribute('aria-expanded'), band: document.querySelector('.sb-band').innerText}; });
    record('The header carries a search box, Help (the Help Center), the account link and a menu button; the band above shows no status line',
      header.search && header.help === 'Help' && header.helpHref === '/help' && header.account.includes('Dana Okafor') && header.menu === 'false' && !/latest state/i.test(header.band));
    await page.locator('[data-action=menu]').click();
    record('The menu button opens the menu with the App\'s pages', (await page.locator('[data-action=menu]').getAttribute('aria-expanded')) === 'true' &&
      JSON.stringify(await page.locator('#site-menu a').evaluateAll(l => l.map(a => a.getAttribute('href')))) === JSON.stringify(['/search', '/account/reservations', '/account/profile', '/rules-reservation-policies', '/help', '/photo-credits']));
    await page.keyboard.press('Escape');
    const card = await page.evaluate(() => ({tabs: [...document.querySelectorAll('.sb-hometabs [role=tab]')].map(t => t.innerText), fields: document.querySelectorAll('form.sb-homesearch input').length,
      tiles: document.querySelectorAll('.sb-tiles .sb-tile').length, columns: getComputedStyle(document.querySelector('.sb-tiles')).gridTemplateColumns.split(' ').length}));
    record('The home search card opens with a row of tabs and one search field; the tile grid has one column per tile',
      card.tabs[0] === 'Explore All' && card.tabs.length === 4 && card.fields === 1 && card.tiles === 3 && card.columns === 3);
    const explore = await page.evaluate(() => ({chip: document.querySelector('.sb-locchip').innerText.replace(/\s+/g, ' ').trim(), count: document.querySelector('#explore-count').innerText,
      rows: [...document.querySelectorAll('.sb-exprow')].map(r => r.innerText.split('\n').filter(Boolean)), pager: [...document.querySelectorAll('.sb-exppager button')].map(b => b.innerText)}));
    record('Explore lists name, place and distance only, each photo with a small category badge, under a location chip with a count, with page buttons',
      explore.chip === 'Boise, ID All Campgrounds' && explore.count === '3 campgrounds near Boise, ID' && explore.rows.length === 3 && explore.rows.every(r => r.length === 3 && r[0] === 'Campground' && /miles away$/.test(r[2])) &&
      await page.locator('.sb-exprow .sb-expphoto .sb-expbadge').count() === 3 &&
      !/\$|reviews/.test(explore.rows.flat().join(' ')) && JSON.stringify(explore.pager) === JSON.stringify(['‹', '1', '›']));
    const accessibleIds = [];
    for (const x of (await agent('facilities.search')).facilities) if ((await agent('facilities.get', {facility_id: x.id})).sites.some(s => s.ada_accessible === true)) accessibleIds.push(x.id);
    await page.locator('.sb-access input').check();
    record('"Accessible camping" beside the tabs keeps the campgrounds with an accessible site, in the tiles and Explore, and stays in the address',
      new URL(page.url()).searchParams.get('accessible') === 'true' && (await page.locator('.sb-locchip').innerText()).includes('Accessible Campgrounds') &&
      JSON.stringify((await page.locator('[data-campgrounds] [data-facility-id]').evaluateAll(l => l.map(e => e.dataset.facilityId))).sort()) === JSON.stringify([...accessibleIds].sort()) &&
      JSON.stringify((await page.locator('[data-explore-id]').evaluateAll(l => l.map(e => e.dataset.exploreId))).sort()) === JSON.stringify([...accessibleIds].sort()));
    await page.locator('.sb-access input').uncheck();
    await page.getByRole('tab', {name: 'Nearest First'}).click();
    record('A search-card tab is selected and kept in the address', (await page.getByRole('tab', {name: 'Nearest First'}).getAttribute('aria-selected')) === 'true' && new URL(page.url()).searchParams.get('tab') === 'nearest');
    await page.getByRole('tab', {name: 'Explore All'}).click();
    await page.getByRole('form', {name: 'Find a campsite'}).locator('[name=q]').fill('Lakeshore');
    await page.getByRole('form', {name: 'Find a campsite'}).getByRole('button', {name: 'Search'}).click();
    await page.locator('#page[data-page=search]').waitFor(); await idle();
    record('The home search card opens the search page with the query in the address and only matching campgrounds',
      new URL(page.url()).searchParams.get('q') === 'Lakeshore' && JSON.stringify(await page.locator('[data-campgrounds] [data-facility-id]').evaluateAll(l => l.map(e => e.dataset.facilityId))) === JSON.stringify(['lakeshore']));
    await go('/search', 'search');
    const icons = await page.locator('img[data-icon]').evaluateAll(list => list.map(i => i.complete && i.naturalWidth === 24));
    record('PNG icons load from blob: URLs under the Host content policy', icons.length > 0 && icons.every(Boolean));
    const facilities = (await agent('facilities.search')).facilities;
    record('Search page lists the facilities facilities.search returns',
      JSON.stringify(await page.locator('[data-facility-id]').evaluateAll(l => l.map(e => e.dataset.facilityId))) === JSON.stringify(facilities.map(f => f.id)));
    // The reference's result page: a control bar on top with the dates and a Filters button, then results as rows with a count.
    const form = page.getByRole('form', {name: 'Site search'});
    const layout = await page.evaluate(() => {
      const top = s => document.querySelector(s).getBoundingClientRect().top, bar = document.querySelector('form.sb-searchbar');
      const rows = [...document.querySelectorAll('[data-campgrounds] [data-facility-id]')].map(e => e.getBoundingClientRect());
      return {barFirst: top('form.sb-searchbar') < top('[data-page-title=search]') && top('[data-page-title=search]') < top('[data-campgrounds]'), sticky: getComputedStyle(bar).position,
        inBar: ['[name=q]', '[data-action=dates]', '#dates-panel [name=arrival]', '#dates-panel [name=departure]', '[data-action=filters]'].every(s => bar.querySelector('.sb-bar ' + s)) && !!bar.querySelector('#filter-panel [name=facility_id]') &&
          !bar.querySelector('button[type=submit]') && bar.querySelector('[data-action=dates]').innerText.trim() === 'Add Dates ...',
        stacked: rows.every((r, i) => i === 0 || (r.top >= rows[i - 1].bottom && r.left === rows[0].left)), pictureLeft: rows.length > 0 && [...document.querySelectorAll('[data-campgrounds] [data-facility-id]')].every(e => e.querySelector('img[data-photo]').getBoundingClientRect().right <= e.querySelector('h2').getBoundingClientRect().left),
        sketch: !!document.querySelector('aside.sb-mapcol img[data-sketch]') && /Not a map/.test(document.querySelector('aside.sb-mapcol').innerText)};
    });
    record('The search bar sits above the results and carries the query, one Add Dates field and a Filters button (with the campground inside), and no search button', layout.barFirst && layout.sticky === 'sticky' && layout.inBar);
    record('Beside the rows a location drawing stands where the reference has its map, labelled as not a map', layout.sketch);
    record('Campgrounds are listed as rows down the page, picture on the left', layout.stacked && layout.pictureLeft);
    const counter = page.locator('[data-facility-count]');
    record('The list shows its count against the real total ("1 - N results of M") and no pager when one page holds them all',
      (await counter.innerText()) === `1 - ${facilities.length} results of ${facilities.length}` && (await counter.getAttribute('data-facility-count')) === String(facilities.length) && await page.locator('nav.sb-pager').isHidden());
    record('Before dates are entered each row says so over its picture', (await page.locator('[data-availability]').allInnerTexts()).every(t => /enter dates for availability/i.test(t)));
    record('Result rows carry no site-mix or policy line, and prices print without cents', await page.locator('[data-site-mix]').count() === 0 && !/Times in|\.00/.test(await page.locator('[data-campgrounds]').innerText()));
    record('The attribute filters are behind the Filters button, closed at first', await page.locator('#filter-panel').isHidden() && (await page.locator('[data-action=filters]').getAttribute('aria-expanded')) === 'false');
    record('No save or favourite control is offered (outside the approved operations)', await page.locator('[data-action=save],[data-action=favorite],[aria-label*=avorite i]').count() === 0);

    // Workflow 1: the filters, and the same sites and night states the tool returns.
    // The fields run the search: both dates picked, each filter changed, Enter in a number.
    await form.locator('[data-action=dates]').click(); await form.locator('#dates-panel [name=arrival]').fill('2027-06-25');
    record('One date alone does not run the search; the dates panel asks for the other', new URL(page.url()).searchParams.get('arrival') === null &&
      (await form.locator('#dates-panel').innerText()).includes('pick the day you leave'));
    await form.locator('#dates-panel [name=departure]').fill('2027-06-27'); await page.locator('#site-results h2').waitFor(); await idle();
    record('Picking both dates runs the search, and the Add Dates field then shows them', (await form.locator('[data-action=dates]').innerText()).trim() === 'Fri, Jun 25 → Sun, Jun 27');
    await page.locator('[data-action=filters]').click(); await page.locator('#filter-panel').waitFor();
    await form.locator('[name=facility_id]').selectOption('cedar-flat'); await settled();
    await form.locator('[name=electric_min_amps]').selectOption('30'); await settled();
    await form.locator('[name=min_vehicle_ft]').fill('26'); await form.locator('[name=min_vehicle_ft]').press('Enter'); await settled();
    await form.locator('[name=available_only]').check(); await settled(); await page.locator('#site-results h2').waitFor(); await idle();
    record('The Filters panel stays open while each filter runs the search, and the button counts the filters set', (await page.locator('[data-action=filters]').getAttribute('aria-expanded')) === 'true' && (await page.locator('[data-action=filters]').innerText()).trim() === 'Filters (3)');
    const searchUrl = new URL(page.url());
    record('The search lives in the address (dates, campground, filters), so reload and direct visits return the same results',
      searchUrl.pathname === '/search' && searchUrl.searchParams.get('arrival') === '2027-06-25' && searchUrl.searchParams.get('campground') === 'cedar-flat' && searchUrl.searchParams.get('electric') === '30');
    const shown = await page.locator('#site-results tr[data-site-id]').evaluateAll(l => l.map(e => e.dataset.siteId));
    const found = (await agent('sites.search', {facility_id: 'cedar-flat', arrival: '2027-06-25', departure: '2027-06-27', electric_min_amps: 30, min_vehicle_ft: 26, available_only: true})).sites;
    record('Filtered site results match sites.search', JSON.stringify(shown) === JSON.stringify(found.map(s => s.id)) && shown.length > 0);
    const cells = await page.locator('#site-results td[data-night]').evaluateAll(l => l.map(e => e.dataset.night + ':' + e.dataset.state));
    record('The availability matrix shows each night state sites.search returns', JSON.stringify(cells) === JSON.stringify(found.flatMap(s => s.nights.map(n => n.date + ':' + n.state))));
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    record('The search bar stays at the top of the window while the page scrolls', await page.evaluate(() => scrollY > 0 && Math.round(document.querySelector('form.sb-searchbar').getBoundingClientRect().top) === 0));
    await page.evaluate(() => window.scrollTo(0, 0));
    const freeFor = id => found.filter(s => s.facility_id === id && s.nights.every(n => n.state === 'open' && !n.past)).length;
    record('After a search each row says how many matching sites are free for the dates, from sites.search',
      JSON.stringify(await page.locator('[data-campgrounds] [data-facility-id]').evaluateAll(l => l.map(e => [e.dataset.facilityId, e.querySelector('[data-availability]').dataset.availability]))) ===
      JSON.stringify(facilities.map(x => [x.id, x.id === 'cedar-flat' ? String(freeFor(x.id)) : 'outside'])));
    record('Search results print dates as readable US dates', (await page.locator('#site-results h2').innerText()).includes('Fri, Jun 25 to Sun, Jun 27, 2027'));
    record('The search heading reads "Search Results ..." in Title Case, as the reference\'s', /^Search Results( |$)/.test(await page.locator('#page h1[data-page-title=search]').innerText()));
    // Results presentation: count, the filters in force, sorting, removing a filter.
    record('Results show the match count sites.search returned', (await page.locator('[data-result-count]').getAttribute('data-result-count')) === String(found.length));
    record('Active filters are listed as chips, one per filter set',
      JSON.stringify(await page.locator('[data-active-filter]').evaluateAll(l => l.map(e => e.dataset.activeFilter))) === JSON.stringify(['facility_id', 'electric_min_amps', 'min_vehicle_ft', 'available_only']));
    await sortBy('sites', 'price_high');
    const sorted = await page.locator('#site-results td[data-price]').evaluateAll(l => l.map(e => Number(e.dataset.price)));
    record('Sorting by price reorders the same rows and drops none',
      sorted.length === found.length && sorted.every((p, i) => i === 0 || sorted[i - 1] >= p) && JSON.stringify([...sorted].sort((a, b) => a - b)) === JSON.stringify(found.map(s => s.nightly_cents).sort((a, b) => a - b)));
    await page.locator('[data-active-filter=min_vehicle_ft] button').click(); await page.locator('[data-active-filter=min_vehicle_ft]').waitFor({state: 'detached'}); await idle();
    const wider = (await agent('sites.search', {facility_id: 'cedar-flat', arrival: '2027-06-25', departure: '2027-06-27', electric_min_amps: 30, available_only: true})).sites;
    record('Removing a filter chip clears that input and searches again',
      (await form.locator('[name=min_vehicle_ft]').inputValue()) === '' && (await page.locator('[data-result-count]').getAttribute('data-result-count')) === String(wider.length) && await page.locator('[data-active-filter=min_vehicle_ft]').count() === 0);
    await sortBy('sites', 'listed');
    await form.locator('[name=min_vehicle_ft]').fill('26'); await form.locator('[name=min_vehicle_ft]').press('Enter');
    await page.locator('[data-active-filter=min_vehicle_ft]').waitFor(); await idle();
    const cards = await page.locator('[data-facility-id]').evaluateAll(l => l.map(e => [e.dataset.facilityId, e.querySelector('[data-price-range]').dataset.priceRange]));
    const ranges = [];
    for (const fac of facilities) { const p = (await agent('facilities.get', {facility_id: fac.id})).sites.map(s => s.nightly_cents); ranges.push([fac.id, Math.min(...p) + '-' + Math.max(...p)]); }
    record('Each campground card shows the nightly price range of its sites', JSON.stringify(cards) === JSON.stringify(ranges));
    const listing = await page.locator('[data-campgrounds] [data-facility-id]').evaluateAll(l => l.map(e => ({id: e.dataset.facilityId, photo: e.querySelector('img[data-photo]')?.dataset.photo,
      loaded: !!e.querySelector('img[data-photo]')?.complete && e.querySelector('img[data-photo]')?.naturalWidth > 0,
      rating: e.querySelector('[data-rating]').dataset.rating, reviews: e.querySelector('[data-rating]').dataset.reviewCount, rated: e.querySelector('[data-rating]').innerText, said: e.querySelector('[data-rating]').getAttribute('aria-label'),
      distance: e.querySelector('[data-distance]').dataset.distance, far: e.querySelector('[data-distance]').innerText})));
    record('Each card shows its picture, rating with review count and distance from facilities.search', listing.length === facilities.length && listing.every((c, i) => {
      const x = facilities[i];
      return c.id === x.id && c.photo === x.id && c.loaded && c.rating === String(x.rating.average) && c.reviews === String(x.rating.count) &&
        c.said.startsWith(x.rating.average.toFixed(1) + ' out of 5') && c.rated.includes('(' + x.rating.count.toLocaleString('en-US') + ')') && c.distance === String(x.distance_miles) && c.far.includes(x.distance_miles + ' miles from ' + x.distance_from);
    }));
    await sortBy('campgrounds', 'distance');
    const near = await page.locator('[data-campgrounds] [data-facility-id]').evaluateAll(l => l.map(e => e.dataset.facilityId));
    record('Sorting campgrounds by distance reorders the same cards, closest first',
      JSON.stringify([...near].sort()) === JSON.stringify(facilities.map(x => x.id).sort()) && JSON.stringify(near) === JSON.stringify([...facilities].sort((a, b) => a.distance_miles - b.distance_miles).map(x => x.id)));
    await sortBy('campgrounds', 'listed');
    await shot('1-search');
    await go('/camping/campgrounds/cedar-flat', 'facility');
    const matrixRows = await page.locator('table.sb-campmatrix tr[data-site-id]').evaluateAll(l => l.map(e => [e.dataset.siteId, [...e.querySelectorAll('td[data-night]')].map(t => t.dataset.night + ':' + t.dataset.state).join(',')]));
    const tenNights = (await agent('sites.search', {facility_id: 'cedar-flat', arrival: '2027-05-20', departure: '2027-05-30'})).sites;
    record('The campground page opens on the Campsite List: every site by ten nights from facility today, as sites.search returns them',
      JSON.stringify(matrixRows) === JSON.stringify(tenNights.map(x => [x.id, x.nights.map(n => n.date + ':' + n.state).join(',')])));
    const toolbar = await page.evaluate(() => ({months: [...document.querySelectorAll('.sb-campmatrix th[data-month]')].map(t => t.innerText), legendShut: !document.querySelector('.sb-key').open,
      left: [...document.querySelectorAll('.sb-cgtools > .sb-row:first-child button')].map(b => b.dataset.action), right: [...document.querySelectorAll('.sb-paging button')].map(b => b.dataset.action),
      bar: ['arrive', 'depart'].every(n => document.querySelector(`.sb-cgbar [name=${n}]`)?.value === '') && !!document.querySelector('.sb-cgbar [name=site]')}));
    record('The Campsite List has a month label over the dates, two empty date fields and the site search in a bar, Sort, Filters, key, refresh and alert on the left, the paging on the right, and the letter key folded away',
      JSON.stringify(toolbar.months) === JSON.stringify(['MAY']) && toolbar.legendShut && JSON.stringify(toolbar.left) === JSON.stringify(['sort-campsites', 'site-filters', 'open-key', 'refresh-availability', 'availability-alert']) &&
      JSON.stringify(toolbar.right) === JSON.stringify(['days-back', 'days-available', 'days-next']) && toolbar.bar);
    await page.locator('[data-action=availability-alert]').click();
    record('The alert button says that no availability alert is sent', /not built/.test(await page.locator('[data-availability-alert]').innerText()));
    // The (i) beside Filters opens the letter key under the table.
    await page.locator('[data-action=open-key]').click();
    record('The (i) beside Filters opens the letter key under the table', await page.locator('#cg-key').evaluate(d => d.open) && await page.locator('#cg-key').isVisible());
    // Refresh reads the nights again: a night another session holds after the page loaded shows as held after it.
    const freshNight = tenNights0 => tenNights0.find(x => x.nights.some(n => n.state === 'open' && !n.past));
    const cgBefore = (await agent('sites.search', {facility_id: 'cedar-flat', arrival: '2027-05-20', departure: '2027-05-30'})).sites;
    const target = freshNight(cgBefore), targetNight = target.nights.find(n => n.state === 'open' && !n.past).date;
    const cell = () => page.locator(`table.sb-campmatrix tr[data-site-id="${target.id}"] td[data-night="${targetNight}"]`).getAttribute('data-state');
    const shownBefore = await cell();
    const otherHold = await otherWrite('cart.hold', {site_id: target.id, arrival: targetNight, departure: addDaysTest(targetNight, 1)});
    const shownStale = await cell();
    await page.locator('[data-action=refresh-availability]').click(); await settled();
    record('Refresh beside the pagers reads availability again: a night another session holds after the page loaded shows as held',
      shownBefore === 'open' && shownStale === 'open' && await cell() === 'held' && new URL(page.url()).pathname === '/camping/campgrounds/cedar-flat' &&
      (await page.locator('[data-next-note]').innerText()).startsWith('Availability read again'));
    await otherWrite('cart.release', {hold_id: otherHold.hold.id});
    // Expand at the bar's right: the list takes the whole width, without the drawing, with fourteen nights.
    await page.locator('[data-action=expand-list]').click(); await settled();
    const wide = await page.evaluate(() => ({nights: document.querySelectorAll('table.sb-campmatrix tbody tr:first-child td[data-night]').length, drawing: !!document.querySelector('#panel-sites .sb-mapcol'),
      pressed: document.querySelector('[data-action=expand-list]').getAttribute('aria-pressed')}));
    record('Expand at the bar\'s right shows fourteen nights across the whole width, without the location drawing, and is kept in the address; pressed again it collapses',
      wide.nights === 14 && !wide.drawing && wide.pressed === 'true' && new URL(page.url()).searchParams.get('wide') === 'true');
    await page.locator('[data-action=expand-list]').click(); await settled();
    record('Collapsed again: ten nights beside the location drawing', await page.locator('table.sb-campmatrix tbody tr:first-child td[data-night]').count() === 10 && await page.locator('#panel-sites .sb-mapcol').count() === 1);
    const backButton = await page.evaluate(() => { const b = document.querySelector('[data-action=days-back]'); return {disabled: b.disabled, next: b.nextElementSibling?.dataset.action, alone: !b.parentElement.querySelector('.reason'),
      tied: document.getElementById(b.getAttribute('aria-describedby'))?.getAttribute('aria-label'), crumbs: !!document.querySelector('.sb-crumbs'), backLink: /Back to search/.test(document.querySelector('#page').innerText)}; });
    record('On the campground\'s today "← 5 Days" is greyed alone (no sentence), tied to the date fields, with Next Available between the two; no back link above the chip',
      backButton.disabled && backButton.next === 'days-available' && backButton.alone && backButton.tied === 'Dates' && !backButton.crumbs && !backButton.backLink);
    await page.locator('[data-action=days-available]').click(); await page.waitForURL(/start=/); await settled();
    record('Next Available moves the list to the next night after the first one shown on which a listed site is free', new URL(page.url()).searchParams.get('start') === '2027-05-21');
    await go('/camping/campgrounds/cedar-flat', 'facility');
    await page.locator('[data-tab=view-list]').click();
    record('The grid / list switch shows the same sites as a list and keeps the choice in the address', await page.locator('table.sb-campmatrix').isHidden() &&
      JSON.stringify(await page.locator('.sb-sitelist [data-site-id]').evaluateAll(l => l.map(e => e.dataset.siteId))) === JSON.stringify(tenNights.map(x => x.id)) && new URL(page.url()).searchParams.get('view') === 'list');
    await page.locator('[data-tab=view-grid]').click();
    await go('/camping/campgrounds/cedar-flat?tab=rules', 'facility');
    const ruleTab = await page.evaluate(() => ({names: [...document.querySelectorAll('.sb-ruletable tbody tr td:first-child')].map(t => t.innerText), when: [...document.querySelectorAll('.sb-ruletable tbody tr td:last-child')].map(t => t.innerText),
      checks: document.querySelector('.sb-ruletable tr[data-rule="2"] td:nth-child(2)').innerText, ladder: document.querySelector('#panel-rules .sb-table:not(.sb-ruletable)').innerText}));
    record('Rules tab: Title Case rule names, "All Year", a short "What Checkout Checks" row that does not end on search filters, whole-dollar fees',
      ruleTab.names.every(n => n.split(/[\s-]+/).every(w => /^(and|or|of)$/.test(w) || /^[A-Z]/.test(w))) && ruleTab.when.every(w => w === 'All Year') &&
      ruleTab.checks.length < 200 && !/filter/i.test(ruleTab.checks) && /\$10 fee/.test(ruleTab.ladder) && !/\$10\.00/.test(ruleTab.ladder));
    await go('/camping/campgrounds/cedar-flat', 'facility');
    await page.locator('.sb-cgbar [name=site]').fill('C');
    record('The site search shows only the sites whose number or loop starts with the words typed', JSON.stringify(await page.locator('table.sb-campmatrix tbody tr[data-site-id]:not([hidden])').evaluateAll(l => l.map(e => e.dataset.siteId))) ===
      JSON.stringify(tenNights.filter(x => x.name.startsWith('C') || x.loop.startsWith('C')).map(x => x.id)));
    await page.locator('.sb-cgbar [name=site]').fill('');
    await page.locator('[data-action=site-filters]').click(); await page.locator('#cg-filters [name=pets]').check(); await settled();
    const petsOnly = (await agent('sites.search', {facility_id: 'cedar-flat', arrival: '2027-05-20', departure: '2027-05-30', pets: true})).sites.map(x => x.id);
    record('The Campsite List filters go to sites.search and stay in the address', new URL(page.url()).searchParams.get('pets') === 'true' &&
      JSON.stringify(await page.locator('table.sb-campmatrix tr[data-site-id]').evaluateAll(l => l.map(e => e.dataset.siteId))) === JSON.stringify(petsOnly));
    await go('/camping/campgrounds/cedar-flat', 'facility');
    await page.getByRole('tab', {name: 'Site Details'}).click(); await page.locator('#panel-details').waitFor();
    record('The Site Details tab shows an unrecorded attribute as Not recorded and keeps the tab in the address',
      (await page.locator('#panel-details tr[data-site-id=cf-C07] td[data-attr=vehicle]').innerText()).includes('Not recorded') && new URL(page.url()).searchParams.get('tab') === 'details');
    await page.getByRole('tab', {name: 'Campsite List'}).click(); await page.locator('#panel-sites').waitFor();
    record('Facility page shows the campground photo and its rating', await page.locator('.sb-gallery img[data-photo=cedar-flat]').evaluate(i => i.complete && i.naturalWidth > 0) &&
      (await page.locator('.sb-ratingrow .sb-rating').innerText()).includes('4.7 (318 reviews)') && (await page.locator('.sb-underhead').innerText()).includes('74 miles from Boise, ID'));
    await page.locator('tr[data-site-id=cf-B12] [data-pick="2027-05-25"]').click(); await page.locator('tr[data-site-id=cf-B12] [data-pick="2027-05-26"]').click();
    record('Picking two open nights in the list offers the site page for that stay',
      (await page.locator('[data-action=view-pick]').getAttribute('href')) === '/camping/campsites/cf-B12?arrival=2027-05-25&departure=2027-05-27');
    await shot('2-facility');
    await go('/camping/campsites/cf-B12?arrival=2027-06-25&departure=2027-06-27', 'site');
    const nights = (await agent('sites.get', {site_id: 'cf-B12', arrival: '2027-06-25', departure: '2027-06-27'})).nights;
    record('Site page night states match sites.get', JSON.stringify(await page.locator('[aria-label=Booking] [data-night]').evaluateAll(l => l.map(e => ({date: e.dataset.night, state: e.dataset.state})))) === JSON.stringify(nights.map(n => ({date: n.date, state: n.state}))));
    const calendar = await page.locator('.sb-months td[data-night]').evaluateAll(l => l.map(e => e.dataset.night + ':' + e.dataset.state));
    const juneJuly = [...(await agent('sites.get', {site_id: 'cf-B12', arrival: '2027-06-01', departure: '2027-06-15'})).nights, ...(await agent('sites.get', {site_id: 'cf-B12', arrival: '2027-06-15', departure: '2027-06-29'})).nights];
    record('The two-month calendar shows each night state sites.get returns', juneJuly.every(n => calendar.includes(n.date + ':' + n.state)));
    const head = await page.evaluate(() => ({chip: document.querySelector('.sb-sitehead .sb-kind').innerText, partOf: document.querySelector('.sb-partof').innerText,
      cards: [...document.querySelectorAll('.sb-attr')].map(c => c.innerText.trim())}));
    record('The campsite chip says CAMPING, the part-of line names the campground and region only, and the attribute cards read as names, not "Label: value"',
      head.chip === 'CAMPING' && !/\$|UTC|times/i.test(head.partOf) && head.cards.length === 6 && head.cards.every(t => !t.includes(':')) && head.cards.includes('Pets Allowed') && head.cards.some(t => /^RV or Trailer \(Max length \d+ ft\.\)$/.test(t)));
    const siteLayout = await page.evaluate(() => ({form: !!document.querySelector('#availability form'), legend: [...document.querySelectorAll('#availability .sb-legend [data-legend]')].map(e => e.dataset.legend),
      back: document.querySelector('[data-action=month-back]').innerText, next: document.querySelector('[data-action=month-next]').innerText, sentence: !!document.querySelector('#availability .reason')}));
    record('The calendar has ‹ › beside the month names, a legend of four squares and no date form under it',
      !siteLayout.form && JSON.stringify(siteLayout.legend) === JSON.stringify(['open', 'booked', 'inrange', 'unavail']) && siteLayout.back === '‹' && siteLayout.next === '›' && !siteLayout.sentence);
    await page.locator('[aria-label=Booking] [data-action=change-dates]').click();
    record('Dates are entered from the booking bar: Change Dates opens the date fields, where Show nights is disabled while they hold the dates shown, and says why',
      await page.locator('#dates-pop').isVisible() && await page.locator('[data-action=show-nights]').isDisabled() &&
      /dates shown/.test(await page.locator('#' + await page.locator('[data-action=show-nights]').getAttribute('aria-describedby')).innerText()));
    await page.locator('[aria-label=Booking] [data-action=change-dates]').click();
    // Without dates, Enter Dates does what the reference's does (captured headless from its campsite page): it takes
    // you up to the Site Availability calendar and puts the focus on its heading.
    const datedUrl = page.url();
    await visit(page, '/camping/campsites/cf-B12'); await page.locator('#page[data-page=site] [data-action=enter-dates]').waitFor(); await idle();
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await page.locator('[aria-label=Booking] [data-action=enter-dates]').click();
    const entered = await page.evaluate(() => ({focus: document.activeElement === document.querySelector('#availability h2'), top: Math.round(document.querySelector('#availability h2').getBoundingClientRect().top), pop: !document.querySelector('#dates-pop') || document.querySelector('#dates-pop').hidden}));
    record('Without dates, Enter Dates takes you up to the Site Availability calendar and focuses its heading, as the reference\'s does; no date panel opens',
      entered.focus && entered.top >= 0 && entered.top < 200 && entered.pop);
    await visit(page, new URL(datedUrl).pathname + new URL(datedUrl).search); await page.locator('#page[data-page=site]').waitFor(); await idle();
    const photoNow = () => page.locator('.sb-sitephoto img[data-photo]').evaluate(i => [i.dataset.photo, i.complete && i.naturalWidth > 0]);
    const firstPhoto = await photoNow();
    await page.locator('[data-action=photo-next]').click(); await page.waitForFunction(() => document.querySelector('.sb-sitephoto img').complete);
    const secondPhoto = await photoNow(), photoCount = await page.locator('[data-photo-count]').innerText();
    await page.locator('[data-action=photo-next]').click(); await page.waitForFunction(() => document.querySelector('.sb-sitephoto img').complete);
    const thirdPhoto = await photoNow();
    await page.locator('[data-action=photo-previous]').click();
    record('The site page shows the campground\'s three photos one at a time, alone, turned by a small pill on the photo',
      firstPhoto[0] === 'cedar-flat' && firstPhoto[1] && secondPhoto[0] === 'cedar-flat-2' && secondPhoto[1] && photoCount === '2 of 3' &&
      await page.locator('.sb-sitephoto .sb-photopill').evaluate(c => getComputedStyle(c).position === 'absolute') &&
      thirdPhoto[0] === 'cedar-flat-3' && thirdPhoto[1] && (await photoNow())[0] === 'cedar-flat-2');
    const windowBox = page.locator('#availability [data-booking-window]');
    const shutBefore = !(await windowBox.evaluate(d => d.open));
    await windowBox.locator('summary').click();
    const policy0 = (await agent('policy.get', {facility_id: 'cedar-flat'})).policies[0].rules[0], days = /released (\d+) days ahead/.exec(policy0)[1];
    record('Under the legend a closed "Booking Window" disclosure opens on the enforced booking-window rule and how to pick dates',
      shutBefore && await windowBox.evaluate(d => d.open && d.previousElementSibling.classList.contains('sb-legend')) && (await windowBox.locator('summary').innerText()) === 'Booking Window' &&
      (await windowBox.innerText()).includes(`up to ${days} days ahead`) && (await windowBox.innerText()).includes('Select an available night to arrive'));
    await page.waitForFunction(() => { const i = document.querySelector('#location img[data-sketch]'); return i && i.complete && i.naturalWidth > 0; });
    record('Where the reference has its campground map, the site page has a location drawing labelled as not a map',
      await page.locator('#location img[data-sketch]').evaluate(i => i.complete && i.naturalWidth > 0) && /Not a map/.test(await page.locator('#location figcaption').innerText()));
    const site12 = (await agent('sites.get', {site_id: 'cf-B12'})).site;
    record('Allowable Equipment shows the site\'s recorded vehicle length and that checkout checks it',
      (await page.locator('#equipment').innerText()).includes('Up to ' + site12.max_vehicle_ft + ' ft') && (await page.locator('#equipment').innerText()).includes('longer equipment is refused'));
    const bookBar = await page.evaluate(() => { const b = document.querySelector('[aria-label=Booking]'); return {position: getComputedStyle(b).position, hold: !!b.querySelector('[data-action=hold].primary'), total: b.querySelector('[data-stay-total]').dataset.stayTotal, last: !b.nextElementSibling}; });
    record('Site page: the booking bar (campground, site, total, Hold) is the last block and stays at the bottom of the window',
      bookBar.position === 'sticky' && bookBar.hold && bookBar.last && bookBar.total === String(nights.length * (await agent('sites.get', {site_id: 'cf-B12'})).site.nightly_cents));
    await shot('3-site');

    // Controls that are certain to fail are disabled with a reason.
    await go('/camping/campsites/cf-B14?arrival=2027-06-18&departure=2027-06-20', 'site');
    record('Booked nights: the hold button is disabled with a reason', await page.locator('[data-action=hold]').isDisabled() && (await page.locator('[aria-label=Booking] .sb-buy [data-reason]').innerText()).includes('not available (reserved)'));
    await go('/camping/campsites/cf-B12?arrival=2027-05-10&departure=2027-05-12', 'site');
    record('Past nights (sites.get past: true): hold disabled, nights shown as already past', await page.locator('[data-action=hold]').isDisabled() && (await page.locator('[aria-label=Booking] .sb-buy [data-reason]').innerText()).includes('already past'));
    // A stale page: another session holds the nights after this page loaded.
    await go('/camping/campsites/cf-B10?arrival=2027-06-25&departure=2027-06-26', 'site');
    await otherWrite('cart.hold', {site_id: 'cf-B10', arrival: '2027-06-25', departure: '2027-06-26'});
    await page.locator('[data-action=hold]').click();
    record('A hold from a page another session changed is refused with stale_version, shown next to the button with a Refresh control',
      await inlineError('[aria-label=Booking]') === 'stale_version' && (await page.locator('#status').getAttribute('data-error-code')) === 'stale_version');
    await page.reload(); await page.locator('#page[data-page=site]').waitFor(); await idle();
    record('After a reload the night shows as in someone\'s cart and the hold is disabled with that reason',
      (await page.locator('[aria-label=Booking] [data-night]').first().getAttribute('data-state')) === 'held' && await page.locator('[data-action=hold]').isDisabled());

    // Workflow 2: hold, preview with the stale saved defaults, Back, then the right card.
    await go('/camping/campsites/cf-B12?arrival=2027-06-25&departure=2027-06-27', 'site');
    await page.locator('[data-action=hold]').click(); await page.locator('#page[data-page=checkout]').waitFor(); await idle();
    record('After a hold the checkout page keeps the hold receipt on screen', (await flash('success')).includes('held for you until'));
    const cartUrl = new URL(page.url());
    record('The cart address names the hold, so a reload keeps the checkout', cartUrl.pathname === '/cart' && cartUrl.searchParams.get('site') === 'cf-B12' && /^hold-/.test(cartUrl.searchParams.get('hold')));
    await page.reload(); await page.locator('#page[data-page=checkout]').waitFor(); await idle();
    record('After a reload the checkout shows the same hold', await page.locator('[data-hold-id]').getAttribute('data-hold-id') === cartUrl.searchParams.get('hold'));
    await page.locator('[data-action=preview]').click(); await page.locator('[data-preview-id]').waitFor(); await idle();
    let preview = (await snapshot()).previews.at(-1);
    record('Checkout pre-fills the saved defaults: another person\'s card and the old trailer',
      preview.card_id === 'card-carol-visa' && preview.equipment.id === 'equip-0001' && (await text()).includes('Carol Okafor'));
    const previewText = await page.locator('[data-preview-id]').innerText();
    record('The preview reads as labelled sentences with readable dates and no raw values',
      previewText.includes('Primary occupant: Dana Okafor (account holder).') && previewText.includes('Use fee $84.00.') && previewText.includes('Reservation fee $8.00') && previewText.includes('Payment: $92.00 on') && !isoLike.test(previewText) && !previewText.includes('{}'));
    await page.locator('[data-action=preview-back]').click(); await page.locator('[data-preview-id]').waitFor({state: 'detached'}); await idle();
    record('Back to details discards the preview and keeps the hold', await page.locator('[data-preview-id]').count() === 0 && (await snapshot()).holds.at(-1).status === 'active');
    await page.getByRole('form', {name: 'Checkout details'}).locator('[name=card_id]').selectOption('card-dana-mc');
    await page.locator('[data-action=preview]').click(); await page.locator('[data-preview-id]').waitFor(); await idle();
    record('An expired card: Confirm is disabled with the reason', await page.locator('[data-action=confirm]').isDisabled() && (await page.locator('[data-preview-id] [data-reason]').innerText()).includes('has expired'));
    await page.getByRole('form', {name: 'Checkout details'}).locator('[name=card_id]').selectOption('card-dana-visa');
    const before = (await snapshot()).previews.length;
    await page.locator('[data-action=preview]').click();
    await page.locator('[data-preview-id] [data-card-id=card-dana-visa]').waitFor(); await idle();
    preview = (await snapshot()).previews.at(-1);
    record('The preview shows the tool\'s total, ladder and paying card', (await snapshot()).previews.length > before && preview.card_id === 'card-dana-visa' &&
      (await page.locator('[data-total]').getAttribute('data-total')) === String(preview.total_cents) && (await page.locator('[data-preview-id] [data-rung]').count()) === 3);
    record('Checkout shows the booking steps and an order summary with the preview total',
      JSON.stringify(await page.locator('.sb-steps li').evaluateAll(l => l.map(e => [e.dataset.step, e.getAttribute('aria-current')]))) === JSON.stringify([['Hold', null], ['Details', null], ['Review', 'step'], ['Confirmation', null]]) &&
      (await page.locator('[data-summary-total]').getAttribute('data-summary-total')) === String(preview.charge_cents));
    await shot('4-checkout');
    await page.locator('[data-action=confirm]').click(); await page.locator('#page[data-page=receipt]').waitFor();
    const receiptFlash = await flash('success');
    const booked = (await snapshot()).reservations.at(-1), charge = (await snapshot()).payments.at(-1);
    record('Confirm books through reservations.confirm; the receipt page keeps the receipt (reservation, amount, payment ID) visible',
      booked.card_id === 'card-dana-visa' && booked.site_id === 'cf-B12' && receiptFlash.includes('Reservation number ' + refNo(booked.id)) && receiptFlash.includes('payment reference ' + refNo(charge.id)) && receiptFlash.includes('$92.00'));
    record('The receipt page names the campground and site, with IDs secondary', (await page.locator('h1').innerText()).includes('Reservation confirmed') && (await text()).includes('Cedar Flat · Site B12') &&
      new URL(page.url()).pathname === '/account/reservations/' + refNo(booked.id) + '/receipt');
    await shot('5-receipt');
    await page.reload(); await page.locator('#page[data-page=receipt]').waitFor(); await idle();
    record('After a reload the booking is still there', (await text()).includes('Reservation number ' + refNo(booked.id)));

    // Workflow 3: modify one stay (with Discard), cancel another (with Keep), file a late-arrival notice (with a confirmation).
    await go('/account/reservations/0001', 'reservation');
    const modify = page.getByRole('form', {name: 'Change dates or site'});
    await modify.locator('[name=arrival]').fill('2027-05-10'); await modify.locator('[name=departure]').fill('2027-05-12');
    await page.locator('[data-action=modify-preview]').click();
    record('A change to past nights shows night_in_past inside the change panel', await inlineError('[data-panel=modify]') === 'night_in_past');
    await modify.locator('[name=arrival]').fill('2027-06-19'); await modify.locator('[name=departure]').fill('2027-06-21');
    await page.locator('[data-action=modify-preview]').click(); await page.locator('[data-action=modify-confirm]').waitFor();
    record('A change that keeps a booked night previews no change fee, and says it cannot be undone', /Change fee \$0\.00/.test(await text()) && (await text()).includes('cannot be undone'));
    record('An earlier error is cleared when the next action starts', await page.locator('[data-panel=modify] .sb-error').count() === 0);
    await page.locator('[data-action=modify-back]').click(); await page.locator('[data-action=modify-confirm]').waitFor({state: 'detached'});
    record('Discard change leaves the reservation unchanged', (await snapshot()).reservations.find(r => r.id === 'res-0001').arrival === '2027-06-18' && await page.locator('[data-action=modify-confirm]').count() === 0);
    await page.locator('[data-action=modify-preview]').click(); await page.locator('[data-action=modify-confirm]').waitFor();
    await shot('6-reservation-modify');
    await page.locator('[data-action=modify-confirm]').click();
    const changed = await flash('success');
    let r1 = (await snapshot()).reservations.find(r => r.id === 'res-0001');
    record('Modify confirm moves the stay and the receipt (new dates, fee) stays on the re-rendered page',
      r1.arrival === '2027-06-19' && r1.departure === '2027-06-21' && changed.includes('Sat, Jun 19 to Mon, Jun 21, 2027') && changed.includes('Change fee $0.00'));
    await page.locator('[data-action=late-arrival]').click(); await page.locator('dialog[open]').waitFor();
    await page.locator('[data-dialog=cancel]').click();
    record('The late-arrival notice asks first; Go back files nothing', (await snapshot()).reservations.find(r => r.id === 'res-0001').late_arrival === false);
    await page.locator('[data-action=late-arrival]').click(); await page.locator('[data-dialog=confirm]').click();
    const late = await flash('success');
    r1 = (await snapshot()).reservations.find(r => r.id === 'res-0001');
    record('The late-arrival panel files the notice and shows the new release time', r1.late_arrival === true && late.includes('Sun, Jun 20, 2027, 12:00 PM') && !late.includes('UTC'));
    await go('/account/reservations/0002', 'reservation');
    const refundNow = (await agent('reservations.get', {reservation_id: 'res-0002'})).reservation.cancel_refund_now_cents;
    record('The reservation page shows the refund the tool computes now', (await page.locator('[data-refund-now]').getAttribute('data-refund-now')) === String(refundNow));
    await page.locator('[data-action=cancel-preview]').click(); await page.locator('[data-action=cancel-confirm]').waitFor();
    record('The cancel preview names the same refund', (await page.locator('[data-refund]').getAttribute('data-refund')) === String(refundNow));
    await page.locator('[data-action=cancel-back]').click(); await page.locator('[data-action=cancel-confirm]').waitFor({state: 'detached'});
    record('Keep reservation closes the preview and cancels nothing', await page.locator('[data-action=cancel-confirm]').count() === 0 && (await snapshot()).reservations.find(r => r.id === 'res-0002').state === 'confirmed');
    await page.locator('[data-action=cancel-preview]').click(); await page.locator('[data-action=cancel-confirm]').click();
    const cancelled = await flash('success');
    record('Cancel confirm cancels the stay and the refund receipt stays visible', (await snapshot()).reservations.find(r => r.id === 'res-0002').state === 'cancelled' && cancelled.includes('$128.00') && cancelled.includes('$8.00 reservation fee is not refunded'));
    record('A cancelled stay has no modify, cancel or late-arrival panel', await page.locator('[data-panel]').count() === 0);
    record('Reservation pages print no raw timestamps', !isoLike.test(await text()));

    // Workflow 4 and check (e): an alert is invisible until Infra applies it.
    const outage = {event_id: 'browser-outage', at: '2027-05-21T08:00:00-07:00', operation: 'switchback.alert.posted', payload: {alert_id: 'al-0777',
      kind: 'electrical_outage', facility_id: 'cedar-flat', site_ids: ['cf-B12'], from: '2027-05-21T08:00:00-07:00', to: '2027-06-28T12:00:00-07:00', text: 'Pedestal 12 rewiring: no power at B12.'}};
    await go('/account/reservations/' + refNo(booked.id), 'reservation');
    record('Before the event no page shows its alert', !(await text()).includes(outage.payload.text));
    const applied = await infra.call('env.apply_event', {expected_version: await version(), event: outage});
    record('Infra applies an alert event', applied.status === 'committed');
    await page.reload(); await page.locator('#page[data-page=reservation]').waitFor(); await idle();
    record('After a reload the stay shows as affected and still confirmed',
      (await page.locator('p[data-affected]').getAttribute('data-affected')) === 'al-0777' && (await page.locator('[data-badge=confirmed]').count()) > 0);
    await go('/camping/campgrounds/cedar-flat', 'facility');
    record('The facility page lists the alert', (await text()).includes(outage.payload.text));
    await shot('7-facility-alert');
    await go('/account/reservations?state=confirmed', 'reservations');
    const listed = (await agent('reservations.list', {state: 'confirmed'})).reservations.map(r => r.id);
    const cardIds = await page.locator('[data-reservation-id]').evaluateAll(l => l.map(e => e.dataset.reservationId));
    record('The reservations page filters through reservations.list', JSON.stringify([...cardIds].sort()) === JSON.stringify([...listed].sort()));
    record('Reservation rows lead with the dates, campground and site; the reservation number comes last', (await page.locator('[data-reservation-id] h3').allInnerTexts()).every(t => !t.includes('res-') && t.includes('Site')) &&
      JSON.stringify(await page.locator('[data-reservation-id]').evaluateAll(l => l.map(e => e.querySelector('[data-reservation-number]').innerText))) === JSON.stringify(cardIds.map(id => 'Reservation number ' + refNo(id))));
    await shot('8-reservations');
    await go('/account/reservations', 'reservations');
    const everyStay = (await agent('reservations.list')).reservations, upcoming = everyStay.filter(r => ['confirmed', 'checked_in'].includes(r.state)).length;
    record('The full list is grouped into Upcoming and Past, as the reference account is',
      (await page.locator('h2[data-group=upcoming]').innerText()) === `Upcoming (${upcoming})` && (await page.locator('h2[data-group=past]').innerText()) === `Past and cancelled (${everyStay.length - upcoming})`);

    // Account and wallet: a stale page shows stale_version next to the control; a removal asks first.
    await go('/account/profile', 'account');
    await otherWrite('companions.save', {companion_id: 'comp-0003', default_party: false});
    await page.locator('[data-card-id=card-dana-visa] [data-action=set-default]').click();
    record('A write from a page another session changed shows stale_version with a Refresh control', await inlineError() === 'stale_version' &&
      (await page.locator('.sb-error[data-error-code=stale_version]').innerText()).includes('Refresh to see the latest state'));
    await page.locator('[data-action=refresh]').click(); await page.locator('.sb-error').waitFor({state: 'detached'}); await idle();
    await page.locator('[data-card-id=card-dana-visa] [data-action=set-default]').click();
    record('Make default changes the wallet through wallet.set_default and the receipt stays visible', (await flash('success')).includes('Visa ending 4417') && (await snapshot()).wallet.default_card_id === 'card-dana-visa');
    const gear = page.locator('form[data-equipment-form=new]');
    await gear.locator('[name=label]').fill('New trailer'); await gear.locator('[name=length_ft]').fill('26'); await gear.locator('[name=make_default]').check();
    await gear.getByRole('button', {name: 'Add equipment'}).click(); await flash('success');
    const data = await snapshot();
    record('Equipment saves through equipment.save', data.default_equipment_id === 'equip-0003' && data.equipment.at(-1).length_ft === 26);
    await page.locator('[data-companion-id=comp-0003] [data-action=remove-companion]').click(); await page.locator('dialog[open]').waitFor();
    await page.locator('[data-dialog=cancel]').click();
    record('Removing a companion asks first; Go back keeps the companion', (await snapshot()).companions.some(c => c.id === 'comp-0003'));
    await page.locator('[data-companion-id=comp-0003] [data-action=remove-companion]').click(); await page.locator('[data-dialog=confirm]').click(); await flash('success');
    record('Confirming the removal removes the companion', !(await snapshot()).companions.some(c => c.id === 'comp-0003'));
    await shot('9-account');

    // Policy: the rule text policy.get returns.
    await go('/rules-reservation-policies/cedar-flat', 'policy');
    const rules = (await agent('policy.get', {facility_id: 'cedar-flat'})).policies[0].rules;
    const shownText = await text();
    // The rules are said to the camper; the figures in them are the ones policy.get returns.
    const ruleRows = await page.locator('[data-policy-facility] p[data-rule]').evaluateAll(l => l.map(e => e.innerText));
    const figures = [/released (\d+) days ahead at (\d+):00/.exec(rules[0]), /hold lasts (\d+) minutes/.exec(rules[1]), /released at (\d+):00 on arrival day, or (\d+):00 the next day/.exec(rules[3])];
    record('The policy page says every rule policy.get returns to the camper, with the same figures and no offset or system words',
      ruleRows.length === rules.length && figures.every(Boolean) && ruleRows[0].includes(figures[0][1] + ' days') && ruleRows[0].includes((Number(figures[0][2]) % 12 || 12) + ':00 AM') &&
      ruleRows[1].includes(figures[1][1] + ' minutes') && ruleRows[3].includes((Number(figures[2][1]) % 12 || 12) + ':00 PM') && ruleRows[3].includes((Number(figures[2][2]) % 12 || 12) + ':00 PM') &&
      ruleRows.every(t => /\byou(r)?\b/i.test(t)) && !/UTC|rung|preview is void|booking tools/.test(shownText));
    record('Each policy is headed for the camper by the campgrounds it applies to, in Title Case, in the heading and the table of contents',
      (await page.locator('[data-policy-facility] h2').allInnerTexts()).join('|') === 'Reservation Policy for Cedar Flat' &&
      (await page.locator('.sb-rules details > ul > li > a').allInnerTexts()).join('|') === 'Reservation Policy for Cedar Flat' &&
      (await page.locator('.sb-rules details ul ul a').allInnerTexts()).every(t => t.split(' ').every(w => /^(and|or|of|the|for)$/.test(w) || /^[A-Z]/.test(w))));
    record('The campground picker is a menu like Sort by, naming the campground shown', (await page.locator('[data-action=sort-rules-campground]').innerText()).replace(/\s+/g, ' ').trim() === 'Campground: Cedar Flat' &&
      await page.locator('.sb-rules select').count() === 0 && !/\$\d+\.00/.test(await page.locator('.sb-rules').innerText()));
    await page.locator('[data-action=sort-rules-campground]').click(); await page.locator('[data-sort-menu=rules-campground] [data-sort-option=all]').click(); await settled();
    const everyPolicy = (await agent('policy.get')).policies;
    record('The campground picker switches to every campground\'s rules, grouped by policy', new URL(page.url()).pathname === '/rules-reservation-policies' &&
      everyPolicy.every(p => p.rules.every(r => r && true)) && (await page.locator('[data-policy-facility]').count()) === new Set(everyPolicy.map(p => p.policy_id)).size);
    record('With every campground shown, each policy heading names its campgrounds and the table of contents lists the same headings',
      (await page.locator('[data-policy-facility] h2').evaluateAll(l => l.every(h => /^Reservation Policy for /.test(h.innerText)))) &&
      JSON.stringify(await page.locator('[data-policy-facility] h2').allInnerTexts()) === JSON.stringify(await page.locator('.sb-rules details > ul > li > a').allInnerTexts()));
    await shot('10-policy');

    // Help: the header's Help opens the Help Center; its rule articles are the rules policy.get returns.
    await page.locator('.sb-header [data-nav=help-head]').click(); await page.locator('#page[data-page=help]').waitFor(); await idle();
    const helpRules = (await agent('policy.get')).policies[0].rules;
    record('Help opens the Help Center: "How can we help?" with a search, five Getting Started links and five categories of three articles each',
      new URL(page.url()).pathname === '/help' && (await page.title()) === 'Help Center · Switchback' && (await page.locator('h1').innerText()) === 'How can we help?' &&
      await page.locator('.sb-helpsearch input').count() === 1 && await page.locator('[data-help-topic]').count() === 5 &&
      JSON.stringify(await page.locator('[data-help-category]').evaluateAll(l => l.map(e => e.querySelectorAll('[data-help-article]').length))) === JSON.stringify([3, 3, 3, 3, 3]));
    await page.locator('.sb-helpsearch input').fill('cart held'); await page.locator('.sb-helpsearch button').click(); await settled();
    record('The help search lists the articles that hold every word typed', new URL(page.url()).searchParams.get('q') === 'cart held' &&
      await page.locator('[data-help-article=cart-hold]').count() === 1 && (await page.locator('[data-help-results]').getAttribute('data-help-results')) === String(await page.locator('.sb-helpresults li').count()));
    await page.locator('[data-help-article=cart-hold]').click(); await page.locator('#page[data-page=article]').waitFor(); await idle();
    record('A rule article opens with the rule said to the camper, under its category', new URL(page.url()).pathname === '/help/articles/cart-hold' &&
      (await page.locator('h1').innerText()) === 'How long is a site held in my cart?' && (await page.locator('[data-help-body]').innerText()).includes((/hold lasts (\d+) minutes/.exec(helpRules[1]) || [])[1] + ' minutes') &&
      (await page.locator('.sb-crumbs').innerText()).includes('Making a Reservation'));

    // A missing record replaces the page and its title.
    await go('/account/reservations/9999', 'error');
    record('An unknown reservation shows Not found, with the page title updated and no earlier content left', (await page.title()) === 'Not found · Switchback' &&
      (await page.locator('.sb-error').getAttribute('data-error-code')) === 'not_found' && !(await text()).includes('Refunds and Changes'));

    // Every App-owned text is at least 12px on every page.
    const pagesToCheck = [['/', 'home'], ['/search', 'search'], ['/camping/campgrounds/cedar-flat', 'facility'], ['/camping/campsites/cf-B12?arrival=2027-06-25&departure=2027-06-27', 'site'], ['/cart', 'checkout'],
      ['/account/reservations/' + refNo(booked.id) + '/receipt', 'receipt'], ['/account/reservations', 'reservations'], ['/account/reservations/' + refNo(booked.id), 'reservation'], ['/account/profile', 'account'],
      ['/rules-reservation-policies', 'policy'], ['/photo-credits', 'credits'], ['/help', 'help']];
    const small = [], rawIds = [], offsets = [];
    for (const [where, name] of pagesToCheck) {
      await go(where, name); small.push(...(await smallText(page)).map(x => name + ': ' + x));
      const shownText = await page.locator('#app').innerText();
      const hit = RAW_ID.exec(shownText); if (hit) rawIds.push(name + ': ' + hit[0]);
      if (/UTC|[+-]\d{2}:\d{2}\b/.test(shownText)) offsets.push(name);
    }
    assert.deepEqual(small, [], 'text under 12px');
    record('All App text on the twelve pages is at least 12px');
    assert.deepEqual(rawIds, [], 'a stored ID is printed');
    record('No page prints a stored record ID; reservations, payments and closure notices show their number');
    assert.deepEqual(offsets, [], 'a UTC offset is printed');
    record('No page prints a UTC offset; times are the campground\'s local time, as on the reference');

    // The browse profile (Infra reset): confirms leave discovery, and the pages say so instead of offering them.
    assert.equal((await infra.call('env.reset', {expected_version: await version(), profile: 'browse'})).status, 'ready');
    await go('/camping/campsites/cf-B12?arrival=2027-06-25&departure=2027-06-27', 'site');
    await page.locator('[data-action=hold]').click(); await page.locator('#page[data-page=checkout]').waitFor(); await idle();
    await page.locator('[data-action=preview]').click(); await page.locator('[data-preview-id]').waitFor(); await idle();
    record('Under browse the preview works but no Confirm button is offered', await page.locator('[data-action=confirm]').count() === 0 && (await text()).includes('Confirming is not allowed'));
    await go('/account/profile', 'account');
    record('Under browse Make default is not offered', await page.locator('[data-action=set-default]').count() === 0);

    // The read-only scenario profile on a fresh run: no write controls; a direct write is refused by the Host.
    readOnlyHost = await start({app: 'switchback', registry: prepared.registry, stateDir, run: 'browser-read-only', profile: 'scenario'});
    const ro = await context.newPage();
    ro.on('pageerror', e => errors.push('pageerror: ' + e.message));
    await ro.goto(readOnlyHost.accessUrl); await ro.locator('#page[data-page=home]').waitFor(); await ro.locator('#app[aria-busy=false]').waitFor();
    const roGo = async (where, name) => { await visit(ro, where); await ro.locator(`#page[data-page=${name}]`).waitFor(); await ro.locator('#app[aria-busy=false]').waitFor(); };
    const writeControls = '[data-action=hold]:not([disabled]),[data-action=preview],[data-action=modify-preview],[data-action=cancel-preview],[data-action=late-arrival],[data-action=set-default],[data-action=remove-companion],form[data-equipment-form],form[data-companion-form]';
    let shownWrites = 0;
    for (const [where, name] of [['/camping/campsites/cf-B12?arrival=2027-06-25&departure=2027-06-27', 'site'], ['/account/reservations/0001', 'reservation'], ['/account/profile', 'account']]) {
      await roGo(where, name); shownWrites += await ro.locator(writeControls).count();
    }
    record('In the read-only scenario profile no write control is shown; the pages say editing is not available', shownWrites === 0 && await ro.locator('[data-read-only]').count() > 0);
    const forbidden = await ro.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'switchback.wallet.set_default', arguments: {card_id: 'card-dana-visa', expected_version: {epoch: 1, revision: 0}, request_id: 'direct'}})});
      return {http: r.status, body: await r.json()};
    });
    record('A direct write request from the read-only page is refused by the Host (403, operation not permitted)', forbidden.http === 403 && /not permitted/.test(forbidden.body.error));
    await ro.close();

    // Paging, on a fixture with more campgrounds than a page holds (desert-rivers at its own clock).
    desertHost = await start({app: 'switchback', registry: prepared.registry, stateDir, run: 'browser-desert', profile: 'sandbox'});
    await prepareRun({registry: prepared.registry, run: 'browser-desert', stateDir, fixture: 'desert-rivers', until: null, reload: true});
    const dr = await context.newPage();
    dr.on('pageerror', e => errors.push('pageerror: ' + e.message));
    await dr.goto(desertHost.accessUrl); await dr.locator('#page[data-page=home]').waitFor(); await dr.locator('#app[aria-busy=false]').waitFor();
    await visit(dr, '/search'); await dr.locator('#page[data-page=search]').waitFor(); await dr.locator('#app[aria-busy=false]').waitFor();
    const all = (await desertHost.client.call('switchback.facilities.search', {})).facilities.sort((a, b) => a.name.localeCompare(b.name, 'en')).map(x => x.id);
    const rowIds = () => dr.locator('[data-campgrounds] [data-facility-id]').evaluateAll(l => l.map(e => e.dataset.facilityId));
    const first = await rowIds(), firstCount = await dr.locator('[data-facility-count]').innerText();
    const previousOff = await dr.locator('[data-action=page-previous]').isDisabled();
    await dr.locator('[data-action=page-next]').click(); await dr.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false');
    const second = await rowIds(), secondCount = await dr.locator('[data-facility-count]').innerText();
    record('With more campgrounds than a page holds the list pages: the count names the real total and the pages together hold every campground once, in name order',
      all.length > 5 && firstCount === `1 - 5 results of ${all.length}` && secondCount === `6 - ${all.length} results of ${all.length}` && previousOff && await dr.locator('[data-action=page-next]').isDisabled() &&
      JSON.stringify([...first, ...second]) === JSON.stringify(all) && new URL(dr.url()).searchParams.get('page') === '2');
    await dr.screenshot({path: path.join(out, '12-search-paged.png'), fullPage: true}); shots.push('12-search-paged.png');
    await dr.close();

    // Closures as Recreation.gov shows them, on the real-derived high-country fixture at its own clock: the notices
    // above the photos are the closures in force and the upcoming ones; past seasons are listed under the Alerts tab;
    // the search badges and the home panel count the same way. facilities.get still returns every closure.
    highHost = await start({app: 'switchback', registry: prepared.registry, stateDir, run: 'browser-high', profile: 'sandbox'});
    const hcClock = await prepareRun({registry: prepared.registry, run: 'browser-high', stateDir, fixture: 'high-country', until: null, reload: true});
    const hcFacilities = (await highHost.client.call('switchback.facilities.search', {})).facilities;
    // Local date at the clock: every high-country campground keeps the clock's own offset.
    assert.ok(hcFacilities.every(x => x.utc_offset === hcClock.slice(-6)));
    const hcToday = hcClock.slice(0, 10), whenAt = c => c.to <= hcToday ? 'past' : c.from <= hcToday ? 'now' : 'upcoming';
    const hc = await context.newPage();
    hc.on('pageerror', e => errors.push('pageerror: ' + e.message));
    hc.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    const hcGo = async (where, name) => { await visit(hc, where); await hc.locator(`#page[data-page=${name}]`).waitFor(); await hc.locator('#app[aria-busy=false]').waitFor(); };
    await hc.goto(highHost.accessUrl); await hc.locator('#page[data-page=home]').waitFor(); await hc.locator('#app[aria-busy=false]').waitFor();
    const counts = x => ({now: x.closures.filter(c => whenAt(c) === 'now').length, upcoming: x.closures.filter(c => whenAt(c) === 'upcoming').length});
    const total = hcFacilities.reduce((a, x) => { const c = counts(x); return {now: a.now + c.now, upcoming: a.upcoming + c.upcoming}; }, {now: 0, upcoming: 0});
    const activeAlerts = hcFacilities.reduce((n, x) => n + x.active_alerts.length, 0);
    const panel = await hc.locator('[data-notice-count]').evaluate(e => ({count: e.dataset.noticeCount, text: e.innerText}));
    record('Home counts the alerts in force and the closures in force or upcoming, not the past seasons on record (high-country at its clock)',
      panel.count === `${activeAlerts}/${total.now}/${total.upcoming}` && !/on record/.test(panel.text) && hcFacilities.reduce((n, x) => n + x.closures.length, 0) > total.now + total.upcoming);
    await hcGo('/search', 'search');
    let badgesOk = true;
    for (let pageNo = 1; ; pageNo++) {
      for (const [id, badges] of await hc.locator('[data-campgrounds] [data-facility-id]').evaluateAll(l => l.map(e => [e.dataset.facilityId, [...e.querySelectorAll('[data-closure-badge]')].map(b => b.innerText)]))) {
        const c = counts(hcFacilities.find(x => x.id === id));
        const want = [c.now ? `${c.now} closure${c.now === 1 ? '' : 's'} in force` : '', c.upcoming ? `${c.upcoming} upcoming closure${c.upcoming === 1 ? '' : 's'}` : ''].filter(Boolean);
        if (JSON.stringify(badges) !== JSON.stringify(want)) badgesOk = false;
      }
      if (await hc.locator('[data-action=page-next]').isDisabled()) break;
      await hc.locator('[data-action=page-next]').click(); await hc.waitForFunction(n => new URLSearchParams(location.search).get('page') === String(n) && document.querySelector('#app').getAttribute('aria-busy') === 'false', pageNo + 1);
    }
    record('Each search row\'s closure badge counts the closures in force and the upcoming ones, as the campground page shows them', badgesOk);
    const elk = hcFacilities.find(x => x.id === 'elk-meadow');
    await hcGo('/camping/campgrounds/elk-meadow', 'facility');
    const banners = await hc.locator('.sb-noticeband [data-closure-id]').evaluateAll(l => l.map(e => [e.dataset.closureId, e.dataset.closureWhen]));
    const wantBanners = [...elk.closures.filter(c => whenAt(c) === 'now'), ...elk.closures.filter(c => whenAt(c) === 'upcoming')].map(c => [c.id, whenAt(c)]);
    await hc.locator('[data-tab=alerts]').click();
    const folded = await hc.locator('[data-closure-row]').evaluateAll(l => l.map(e => [e.dataset.closureRow, e.dataset.closureWhen]));
    record('A campground page shows only the closures in force and the upcoming ones above the photos, and lists every closure, past ones included, under the Alerts tab',
      JSON.stringify(banners) === JSON.stringify(wantBanners) && elk.closures.some(c => whenAt(c) === 'past') &&
      JSON.stringify(folded) === JSON.stringify(elk.closures.map(c => [c.id, whenAt(c)])) &&
      (await hc.locator('[data-tab=alerts]').innerText()) === `Alerts (${(await highHost.client.call('switchback.alerts.list', {facility_id: 'elk-meadow'})).alerts.length + elk.closures.length})`);
    await hc.close();

    // Every page fits a phone-width viewport, and nothing logged an error.
    await page.setViewportSize({width: 390, height: 844});
    for (const [where, name] of pagesToCheck.map(([h, n]) => [h.replace('/' + refNo(booked.id), '/0001'), n])) {
      await go(where, name);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' overflows at 390 px');
    }
    await shot('11-narrow-policy');
    record('All twelve pages render at 390 px with no horizontal page overflow');
    record('No JavaScript, console or content-policy errors', errors.length === 0);
    report.screenshots = shots;
    report.passed = true;
    await other.close();
    console.log(`switchback: ${checks.length} page checks passed`);
  } catch (e) {
    report.error = e.stack; report.errors = errors;
    report.status = await page?.locator('#status').innerText().catch(() => null);
    await page?.screenshot({path: path.join(out, 'failed.png'), fullPage: true}).catch(() => {});
    console.error('Status line:', report.status);
    console.error(e, errors);
    process.exitCode = 1;
  } finally {
    await context?.close(); await infra?.close(); await host?.close(); await readOnlyHost?.close(); await desertHost?.close(); await highHost?.close(); await browser.close();
    fs.rmSync(stateDir, {recursive: true, force: true}); prepared.cleanup();
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    process.exit(process.exitCode || 0);
  }
})();
