#!/usr/bin/env node
'use strict';
// Browser checks of the Rainshadow web pages on the public business Web Host, on the real records of the evaluation
// dataset: real controls in a real browser, with the same run inspected through MCP after every write.
//
//   node tests/web.browser.cjs --runtime DIR [--report FILE] [--screenshots DIR] [--evidence DIR] [--chrome PATH]
//
// The run starts on the App's default seed (datasets/full-window/seeds/2026-12.json at its clock, 17 December 2026,
// 20:00 in Denver); the alert sequence loads the December 2025 seed at its clock, when a Coastal Flood Advisory was
// in effect at Oakland Airport. --evidence DIR writes the ordered review evidence of evidence/README.md: a JPEG of
// the window at each step and sequences.json with the action, the expected and the observed result and the App
// state read back through MCP at that moment. DIR is the `runtime` directory of a public PALE checkout (1.6.0 or
// later, with runtime/web); PALE_RUNTIME_ROOT=DIR works too. Playwright is the checkout's own pinned dev dependency
// (`npm ci` at the checkout root, then `npx playwright install chromium`); --chrome uses an installed Chrome instead.
// The package is copied into a temporary registry; nothing in the checkout or this folder is written except the
// report and screenshots.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const appDir = path.resolve(__dirname, '..');

function options() {
  const out = { runtime: process.env.PALE_RUNTIME_ROOT };
  for (let i = 2; i < process.argv.length; i += 2) {
    const key = process.argv[i], value = process.argv[i + 1];
    if (!['--runtime', '--report', '--screenshots', '--evidence', '--chrome'].includes(key) || !value) return null;
    out[key.slice(2)] = value;
  }
  return out.runtime ? out : null;
}
const opts = options(), root = opts && path.resolve(opts.runtime);
if (!opts || !fs.existsSync(path.join(root, 'web', 'server.cjs'))) {
  console.error('Usage: node tests/web.browser.cjs --runtime DIR [--report FILE] [--screenshots DIR] [--evidence DIR] [--chrome PATH]');
  process.exit(2);
}
let playwright;
try { playwright = require(require.resolve('playwright', { paths: [process.cwd(), path.dirname(root)] })); }
catch { console.error('Playwright is not installed: run `npm ci` at the checkout root (it pins playwright), then `npx playwright install chromium`.'); process.exit(2); }
const { prepare } = require(path.join(root, 'prepare.cjs')), { Client } = require(path.join(root, 'client.cjs'));
const { start } = require(path.join(root, 'web', 'server.cjs')), { digestTree } = require(path.join(root, 'verify.cjs'));

const GRANBY = 'pl-granby', OAK = 'pl-oakland-airport', COPPER = 'pl-copper-mountain', BJC = 'pl-rocky-mountain-airport';
const clocks = JSON.parse(fs.readFileSync(path.join(appDir, 'datasets/full-window/clocks.json'), 'utf8'));
const CLOCK = clocks.clocks[clocks.default];
// Core's package digest (verify.cjs digestTree) of the package without one top-level folder:
// the evidence folder holds the screenshots this test takes, so they cannot be part of what they show.
function digestWithout(dir, skip) {
  const hash = require('node:crypto').createHash('sha256');
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const f = path.join(d, e.name); if (d === dir && e.name === skip) continue; if (e.isDirectory()) walk(f); else { hash.update(path.relative(dir, f) + '\0'); hash.update(fs.readFileSync(f)); } } };
  walk(dir);
  return hash.digest('hex');
}
const SEQUENCES = {
  place: 'Your places: the office page with the places\' weather now and their maps; a search that finds nothing, a search, a place saved under a label and removed',
  forecast: 'The point forecast of a place, as the weather service publishes it: the station\'s conditions, the periods, an earlier issuance, another source',
  pages: 'The pages of a place: the hourly weather graph, the tabular forecast, the 3 day history, the air-quality forecast',
  alert: 'Alerts: the hazard map and the product archive; a product as printed; an advisory in effect acknowledged, refused while an update is unread',
  watch: 'Watches and notices: a watch created, an edit refused as stale, the watch cancelled; a notice opened by its address, and its alert',
  routes: 'Addresses: every page has its own; a reload, Back, Forward and a direct visit return to it',
  settings: 'Settings: units', 'restricted-policy': 'A Task-like policy: only what the scenario profile allows', phone: 'On a phone: the menu under a button, one page at a time',
};
// The runtime serialises a run's state with a lock and answers "App is locked; retry later. No write was committed."
// when another process of the same run (the page's Host, or the inspector) holds it for long: the test's own calls are
// retried then. The Host's calls for the page are left as they are.
function patient(call) {
  return async (...args) => {
    for (let attempt = 0; ; attempt++) {
      try { return await call(...args); }
      catch (e) { if (attempt < 40 && /App is locked/.test(String(e && e.message))) { await new Promise(r => setTimeout(r, 250)); continue; } throw e; }
    }
  };
}
const titleWords = s => String(s || '').toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/ (Of|And|The|Through) /g, w => w.toLowerCase());

async function main() {
  const prepared = prepare(appDir), stateDir = path.join(prepared.root, 'state'), started = Date.now();
  const shots = opts.screenshots ? path.resolve(opts.screenshots) : null;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const checks = [], screenshots = [];
  const check = (name, ok) => { assert.ok(ok, name); checks.push(name); return name; };
  const equal = (name, actual, expected) => { assert.deepEqual(actual, expected, name); checks.push(name); return name; };
  let browser, host, infra, restricted, restrictedInfra;
  const sequences = [], evidence = opts.evidence ? path.resolve(opts.evidence) : null;
  if (evidence) fs.mkdirSync(evidence, { recursive: true });
  const pages = [];
  const watchFiles = (p, failed) => {
    p.on('response', r => { const u = new URL(r.url()); if (r.status() >= 400 && !u.pathname.startsWith('/api/') && u.pathname !== '/session') failed.push(r.status() + ' ' + u.pathname); });
    p.on('requestfailed', r => { const u = new URL(r.url()); if (u.origin.startsWith('http://127.0.0.1') && !u.pathname.startsWith('/api/') && !/ERR_ABORTED/.test(r.failure()?.errorText || '')) failed.push('failed ' + u.pathname); });
  };
  // The pictures shown on a page: every one a loaded file of the App.
  const picturesOf = p => p.evaluate(async () => {
    const shown = [...document.images].filter(i => i.offsetParent);
    await Promise.all(shown.map(i => i.complete ? null : new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); })));
    return shown.map(i => ({ src: new URL(i.src).pathname, ok: i.naturalWidth > 0 }));
  });
  try {
    browser = await playwright.chromium.launch({ headless: true, ...(opts.chrome ? { executablePath: opts.chrome } : {}), args: ['--disable-background-networking'] });
    host = await start({ app: prepared.app, registry: prepared.registry, stateDir, run: 'browser', profile: 'sandbox' });
    infra = new Client(prepared.app, 'infra', host.run, stateDir, 'rainshadow-web-inspector', { registry: prepared.registry });
    infra.call = patient(infra.call.bind(infra));
    await infra.initialize();
    const agent = { call: patient(host.client.call.bind(host.client)) };
    const snap = async () => infra.call('env.snapshot');
    const mcp = async (name, args) => { const r = await agent.call('rainshadow.' + name, args); assert.ok(['ok', 'committed'].includes(r.status), name + ': ' + JSON.stringify(r).slice(0, 200)); return r; };
    const version = async () => { const v = (await snap()).version; return 'epoch ' + v.epoch + ', revision ' + v.revision; };

    // The browser runs in another zone than any place: times must come out in the place's own zone.
    const context = await browser.newContext({ viewport: { width: 1360, height: 960 }, timezoneId: 'Asia/Tokyo' }), page = await context.newPage();
    page.setDefaultTimeout(15000); pages.push(page);
    const errors = [], failed = [];
    page.on('pageerror', e => errors.push(e.message));
    watchFiles(page, failed);
    const origin = new URL(host.accessUrl).origin, go = async (p, address) => { await p.goto(origin + address); await p.locator('#app[aria-busy=false]').waitFor(); };
    const loadedPage = (p, selector) => p.locator('.detail ' + selector + '[data-loaded="true"]');
    const where = p => p.evaluate(() => location.pathname + location.search);
    const said = async locator => (await locator.innerText()).replace(/\s+/g, ' ').trim().slice(0, 300);
    const dialog = page.locator('dialog.rs-dialog');
    const submit = async () => { await dialog.locator('button[type=submit]').click(); await dialog.waitFor({ state: 'detached' }); await page.locator('#app[aria-busy=false]').waitFor(); };
    const step = async (target, sequence, caption, note) => {
      if (!evidence) return;
      const n = sequences.filter(x => x.sequence === sequence).length + 1, file = sequence + '-' + String(n).padStart(2, '0') + '.jpg';
      await target.screenshot({ path: path.join(evidence, file), type: 'jpeg', quality: 70 });
      const vp = target.viewportSize ? target.viewportSize() : null;
      sequences.push({ sequence, title: SEQUENCES[sequence], step: n, caption, file, ...(vp ? { viewport: vp.width + 'x' + vp.height } : {}), address: await where(target), ...note });
    };
    const shot = async name => { if (!shots) return; const file = path.join(shots, name + '.png'); await page.screenshot({ path: file, fullPage: true }); screenshots.push(path.basename(file)); };

    // ---- Your places --------------------------------------------------------------------------------------------
    await page.goto(host.accessUrl);
    await page.locator('.collection .rs-myplacelist li[data-place-id]').first().waitFor(); await page.locator('#app[aria-busy=false]').waitFor();
    const saved = (await mcp('places.list', {})).places;
    const banner = await page.evaluate(() => { const b = document.querySelector('.brand'), cs = getComputedStyle(b), img = b.querySelector('.brand-mark img');
      return { h: b.getBoundingClientRect().height, bg: cs.backgroundImage, title: b.querySelector('h1').innerText, emblem: img ? new URL(img.src).pathname : null, emblemLoaded: !!img && img.naturalWidth > 0, font: getComputedStyle(document.body).fontFamily }; });
    check('a light banner 60 pixels high with Rainshadow\'s own emblem, and the weather service\'s type (Helvetica, Arial)',
      banner.h <= 64 && /#fff|255, 255, 255/.test(banner.bg) && banner.title === 'Rainshadow' && banner.emblem === '/img/logo.svg' && banner.emblemLoaded && /^Helvetica, Arial/.test(banner.font));
    equal('the saved places are listed in the box at the left, each with its station\'s weather now in its own units', await page.locator('.collection .rs-myplacelist li[data-place-id]').evaluateAll(n => n.map(x => x.dataset.placeId)), saved.map(p => p.id));
    const nowAt = {};
    for (const p of saved) nowAt[p.id] = (await mcp('conditions.get', { id: p.id })).observation;
    const nowShown = await page.locator('.collection .rs-myplacelist li[data-place-id] .rs-myplacenow strong').allInnerTexts();
    equal('each place\'s temperature is its station\'s, whole degrees Fahrenheit as the account reads them', nowShown, saved.map(p => Math.round(nowAt[p.id].temp) + '°F'));
    const mapsOnList = page.locator('.collection section[aria-label="Map of your places"]');
    check('the places are pins on real maps: Wikimedia Commons location maps of the Front Range and the Bay Area, credited, with the zones\' outlines',
      await mapsOnList.locator('.rs-map img.rs-map-base').count() === 2 && await mapsOnList.locator('[data-place-pin]').count() === saved.length
      && (await mapsOnList.locator('.rs-mapcredit').first().innerText()).includes('NordNordWest') && await mapsOnList.locator('.rs-mapcredit a[href^="https://commons.wikimedia.org/"]').count() === 2
      && (await mapsOnList.locator('.rs-legend-list, .rs-hazardkey p').first().innerText()).includes('No hazard in effect'));
    const listPictures = await picturesOf(page);
    check('every picture on the page is a file of the App that loads: the emblem, the forecast icons (NWS photographs), the maps',
      listPictures.length >= saved.length + 3 && listPictures.every(x => x.ok) && listPictures.some(x => x.src.startsWith('/img/nws/')) && listPictures.some(x => x.src === '/img/map/colorado.png'));
    await step(page, 'place', 'Your places at the dataset clock, 17 December 2026 at 8 PM in Denver: each saved place with its station\'s weather now, the places as pins on the Commons maps, no hazard in effect', {
      action: 'Open the access link.', expected: 'The saved places with the newest report of their stations; the maps with their credits.', observed: nowShown.join(', '), mcp: 'conditions.get ' + saved.map(p => p.id + ': ' + nowAt[p.id].id).join(', ') });
    await shot('places');

    // A search that finds nothing, then one that finds the airports; one is saved under a label of the household's own.
    const find = async q => { await page.locator('.collection [data-field=find]').fill(q); await page.locator('.collection form.rs-find button[type=submit]').click(); await page.locator('.collection .rs-matches[data-loaded="true"]').waitFor(); };
    await find('Quillmere');
    const notFound = await page.locator('.collection .rs-notfound').innerText();
    check('a name the gazetteer does not know finds nothing', notFound.includes('was not found') && (await mcp('places.search', { query: 'Quillmere' })).places.length === 0);
    await step(page, 'place', 'A search that finds nothing says so', { action: 'Type Quillmere in the place box, then Go.', expected: 'The page says the name was not found.', observed: notFound.replace(/\s+/g, ' ').trim(), mcp: 'places.search Quillmere: 0 places' });
    await find('Airport');
    const found = (await mcp('places.search', { query: 'Airport' })).places;
    equal('a search lists the places the App finds, as published: name, county and office', await page.locator('.collection .rs-matchlist li[data-result-id]').evaluateAll(n => n.map(x => x.dataset.resultId)), found.map(p => p.id));
    await step(page, 'place', 'A search for "Airport": the ' + found.length + ' airport forecast points, by their published names and counties; the saved one named', { action: 'Type Airport in the place box, then Go.', expected: 'The ' + found.length + ' airports, Oakland Airport saved as Mom\'s house.', observed: await said(page.locator('.collection .rs-matches')), mcp: 'places.search Airport: ' + found.map(p => p.id).join(', ') });
    await page.locator('.collection li[data-result-id="' + BJC + '"] button').click();
    await dialog.locator('input[type=radio][value="' + BJC + '"]:checked').waitFor();
    await dialog.locator('[data-field=label]').fill('Office');
    await submit();
    const afterSave = (await mcp('places.list', {})).places;
    check('the place is saved under the household\'s own label, and the page lists it', afterSave.some(p => p.id === BJC && p.label === 'Office'));
    await step(page, 'place', 'Rocky Mountain Airport saved as "Office"', { action: 'Save this place, label Office.', expected: 'Saved with the label.', observed: await said(page.locator('.detail article, .collection').first()), mcp: 'places.list: ' + afterSave.map(p => p.label).join(', ') + ' (' + await version() + ')' });
    await go(page, '/places/' + BJC);
    await loadedPage(page, 'article.rs-place[data-place-id="' + BJC + '"]').waitFor();
    await page.getByRole('button', { name: 'Remove place' }).click();
    await submit();
    check('the place is removed', !(await mcp('places.list', {})).places.some(p => p.id === BJC));

    // ---- the point forecast ------------------------------------------------------------------------------------------
    await go(page, '/places/' + GRANBY);
    const granbyPage = loadedPage(page, 'article.rs-place[data-place-id="' + GRANBY + '"]');
    await granbyPage.waitFor();
    const cond = await mcp('conditions.get', { id: GRANBY }), o = cond.observation, st = cond.place.station;
    const now = await granbyPage.locator('section[aria-label="Current conditions"]').innerText();
    const rows = await granbyPage.locator('section[aria-label="Current conditions"] dl dt').allInnerTexts();
    check('current conditions as the weather service prints them: the station by name and ID with its position, whole °F above °C, humidity, wind, barometer, dewpoint, visibility and the time of the report; no gust row when the report has none',
      now.includes(st.name + ' (' + st.id + ')') && /Lat: 40\.0\d+°N\s+Lon: 105\.9\d+°W\s+Elev: \d+ft\./.test(now) && now.includes(Math.round(o.temp) + '°F') && now.includes(Math.round((o.temp - 32) * 5 / 9) + '°C')
      && JSON.stringify(rows) === JSON.stringify(['Humidity', 'Wind Speed', 'Barometer', 'Dewpoint', 'Visibility', 'Last update'].filter(k => k !== 'Visibility' || o.visibility_mi != null)) && !now.includes('Gust'));
    const daily = await mcp('forecast.daily', { id: GRANBY });
    const named = (n, own) => !n ? own : /\bTHROUGH\b/i.test(n) ? own : titleWords(n);
    const weekday = d => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long' }).format(new Date(d + 'T12:00:00Z'));
    const want = daily.rows.flatMap(d => [...(d.day_name || d.summary || d.high != null ? [[named(d.day_name, weekday(d.date)), d.headline || '']] : []), ...(d.night_name || d.night_summary || d.low != null ? [[named(d.night_name, weekday(d.date) + ' Night'), d.night_headline || '']] : [])]).slice(0, 9);
    const tiles = await granbyPage.locator('.rs-days .rs-day:not(.rs-hazardtile)').evaluateAll(n => n.map(t => [t.querySelector('.rs-when').innerText.replace(/\s+/g, ' ').trim(), t.querySelector('.rs-hl').innerText.trim()]));
    equal('the periods are the ones the Zone Forecast Product published, under its names and with its own words', tiles, want);
    const order = await granbyPage.locator('.rs-days .rs-day:not(.rs-hazardtile)').first().evaluate(t => ['.rs-when', '.rs-wxbox', '.rs-temps', '.rs-hl'].map(s => t.querySelector(s).getBoundingClientRect().top));
    check('a tile reads as the weather service\'s: the period, its picture, its temperature under the picture, its words below', order.every((y, i) => !i || y > order[i - 1]));
    const tilePictures = await granbyPage.locator('.rs-days img').evaluateAll(n => n.map(i => [new URL(i.src).pathname, i.naturalWidth > 0]));
    check('the tiles\' pictures are the weather service\'s forecast icons, day and night, chosen by the period\'s published words', tilePictures.length >= 8 && tilePictures.every(([s, ok]) => ok && /^\/img\/nws\/(day|night)\/[a-z_]+\.png$/.test(s)));
    const detail = await granbyPage.locator('.rs-dfrow').evaluateAll(n => n.map(r => r.querySelector('span').innerText.trim()));
    const texts = daily.rows.flatMap(d => [d.summary, d.night_summary]).filter(Boolean).filter((t, i, a) => t !== a[i - 1]);
    equal('the detailed forecast is the product\'s text, period by period, nothing added', detail, texts);
    const made = await granbyPage.locator('.rs-madefrom').innerText();
    check('the page names the products the forecast was made from', daily.issuance.products.every(p => made.includes(p.title)));
    await step(page, 'forecast', 'Saturday hike (Granby): the conditions at KGNB, the Zone Forecast Product\'s periods with the NWS icons, its text below, the map of the Front Range', {
      action: 'Open Saturday hike.', expected: 'The station\'s report with °F above °C; the periods under their published names; the products named.', observed: tiles.slice(0, 4).map(t => t.join(': ')).join('; '), mcp: 'conditions.get ' + o.id + '; forecast.daily ' + daily.issuance.id });
    await shot('place-granby');
    // An earlier issuance: its own days, not the clock's.
    const list = await mcp('forecast.issuances', { id: GRANBY, source_id: 'nws', limit: 100 }), earliest = list.issuances.at(-1);
    equal('the issuance list holds every issuance of the source', await granbyPage.locator('[data-field=issuance] option').count(), list.total + 1);
    await granbyPage.locator('[data-field=issuance]').selectOption(earliest.id);
    await page.waitForFunction(id => document.querySelector('.rs-days')?.dataset.issuanceId === id, earliest.id);
    const earlyDays = await mcp('forecast.daily', { id: GRANBY, issuance_id: earliest.id });
    check('an earlier issuance shows its own days, from its own first day, with the warning that newer ones exist',
      earlyDays.rows[0].date === earliest.daily.start_date && await page.locator('.detail .rs-banner[data-earlier]').count() === 1 && (await page.locator('.detail .rs-days .rs-day').first().getAttribute('data-date')) === earliest.daily.start_date
      && await addressIs(page, '/places/' + GRANBY + '?source=nws&issuance=' + earliest.id));
    await step(page, 'forecast', 'The earliest issuance of the list, ' + earliest.issued_at + ': its own days from its first one', { action: 'Choose the earliest issuance.', expected: 'Its days from ' + earliest.daily.start_date + ', marked earlier.', observed: await said(page.locator('.detail .rs-banner')), mcp: 'forecast.daily issuance_id ' + earliest.id + ': ' + earlyDays.rows.length + ' days' });
    // Another source: GFS MOS guidance publishes numbers, no words.
    await page.locator('.detail [data-field=source]').selectOption('gfs-mos');
    await page.waitForFunction(() => document.querySelector('.rs-days') && /GFS MOS/.test(document.querySelector('[data-issuance]')?.innerText || ''));
    const mos = await mcp('forecast.daily', { id: GRANBY, source_id: 'gfs-mos' });
    check('another source: the model guidance\'s highs and lows and chances, under weekday names, and no words it did not publish',
      (await page.locator('.detail .rs-dfrows').count()) === 0 && (await page.locator('.detail .rs-days .rs-day .rs-temps').first().innerText()).match(/^(High|Low): -?\d+ °F$/) !== null && mos.rows.every(r => !r.summary));
    await step(page, 'forecast', 'Another source: GFS MOS guidance, its highs, lows and chances under weekday names, and no words it did not publish', { action: 'Forecast from: GFS MOS guidance.', expected: 'The guidance\'s own latest issuance; no detailed forecast, since it publishes no words.', observed: await said(page.locator('.detail [data-issuance]')), mcp: 'forecast.daily source_id gfs-mos: ' + mos.issuance.id + ', ' + mos.rows.length + ' days' });
    await go(page, '/places/' + GRANBY);

    // ---- the pages of a place -------------------------------------------------------------------------------------------
    await go(page, '/places/' + GRANBY + '/graph');
    const graph = loadedPage(page, 'article[data-mode="graph"]');
    await graph.waitFor();
    const hourly = await mcp('forecast.hourly', { id: GRANBY, limit: 1 }), lastHour = hourly.issuance.last_hour;
    const ink = await graph.locator('canvas.rs-graph').evaluate(x => { const d = x.getContext('2d').getImageData(0, 0, x.width, x.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200 || d[i + 1] < 200) k++; return k; });
    check('the hourly weather graph is drawn from the forecast hours the issuance published; Back is off at the first hour', ink > 5000 && await graph.getByRole('button', { name: 'Back 2 Days' }).isDisabled());
    const period = graph.locator('select[aria-label="48-hour period starting"]');
    for (let k = 0; k < 6 && !(await graph.getByRole('button', { name: 'Forward 2 Days' }).isDisabled()); k++) {
      const was = await period.inputValue();
      await graph.getByRole('button', { name: 'Forward 2 Days' }).click();
      await page.waitForFunction(v => document.querySelector('select[aria-label="48-hour period starting"]').value !== v, was);
      await page.waitForTimeout(200);
    }
    const lastShown = await period.inputValue();
    check('Forward moves two days at a time and stops inside the issuance, which reaches ' + lastHour, Date.parse(lastShown) <= Date.parse(lastHour) && await graph.getByRole('button', { name: 'Forward 2 Days' }).isDisabled());
    await step(page, 'pages', 'The hourly weather graph at its last two days: Forward stops where the issuance stops', { action: 'Forward 2 Days until it turns off.', expected: 'The issuance\'s last hours; nothing after them.', observed: lastShown, mcp: 'forecast.hourly ' + hourly.issuance.id + ' last hour ' + lastHour });
    await go(page, '/places/' + GRANBY + '/table');
    const table = loadedPage(page, 'article[data-mode="table"]');
    await table.waitFor();
    const window48 = await mcp('forecast.hourly', { id: GRANBY, start: hourly.start, end: new Date(Date.parse(hourly.start) + 48 * 3600000).toISOString(), limit: 48 });
    const gustCells = (await table.locator('tr[data-row="gust"] td').allInnerTexts()).map(x => x.trim());
    equal('the tabular forecast leaves the gust cell empty where the forecast has no gust', gustCells, window48.rows.map(h => h.gust == null ? '' : String(Math.round(h.gust))));
    const colour = await table.locator('tr[data-row="temp"] td').first().evaluate(td => getComputedStyle(td).color);
    check('its numbers are coloured by element, temperature red', colour === 'rgb(255, 0, 0)');
    await step(page, 'pages', 'The tabular forecast: a column per published forecast hour, colored rows, gusts only where forecast', { action: 'Open the tabular forecast.', expected: 'Rows of the published elements; empty gust cells.', observed: 'gust: ' + gustCells.join(' '), mcp: 'forecast.hourly ' + window48.issuance.id });
    await go(page, '/places/' + OAK + '/history');
    const historyPage = loadedPage(page, 'article[data-mode="history"]');
    await historyPage.waitFor();
    const past = await mcp('conditions.get', { id: OAK, start: new Date(Date.parse(CLOCK) - 72 * 3600000).toISOString(), end: CLOCK, limit: 500 });
    equal('the 3 day history lists every report of the station in the three days, newest first', await historyPage.locator('tbody tr[data-observation]').evaluateAll(n => n.map(r => r.dataset.observation)), past.observations.map(x => x.id));
    await step(page, 'pages', 'The 3 day history of KOAK: every report of the three days before the clock', { action: 'Open 3 day history.', expected: past.total + ' reports.', observed: await historyPage.locator('tbody tr').count() + ' rows', mcp: 'conditions.get window: ' + past.total });
    await go(page, '/places/' + OAK + '/air');
    const airPage = loadedPage(page, 'article[data-mode="air"]');
    await airPage.waitFor();
    const air = await mcp('forecast.daily', { id: OAK, source_id: 'airnow' });
    equal('the air-quality forecast shows the agency\'s days, an index where it gave one', await airPage.locator('.rs-airday .rs-aqibox').allInnerTexts(), air.rows.map(d => d.aqi != null ? String(d.aqi) : d.category));
    await step(page, 'pages', 'The air-quality forecast of Oakland Airport as the Bay Area Air District published it through AirNow', { action: 'Open the air-quality forecast.', expected: 'The agency\'s days with their index and category.', observed: await said(airPage.locator('.rs-airdays')), mcp: 'forecast.daily airnow ' + air.issuance.id });

    // ---- alerts at the dataset clock: the hazard map and the archive -------------------------------------------------------
    await go(page, '/alerts');
    await page.locator('.collection section[aria-label="Product archive"][data-loaded="true"]').waitFor();
    const zones = [...new Set(saved.flatMap(p => p.zone_ids))], month = { start: '2026-12-01T00:00:00-07:00', end: '2027-01-01T00:00:00-07:00' }, mine = new Map();
    for (const z of zones) for (const a of (await mcp('alerts.list', { zone_id: z, ...month, include_closed: true, limit: 100 })).alerts) mine.set(a.id, a);
    equal('the archive lists the month\'s products for the zones of the places, newest first', await page.locator('.collection .rs-archive li[data-alert-id]').evaluateAll(n => n.map(x => x.dataset.alertId)), [...mine.values()].sort((x, y) => Date.parse(y.onset) - Date.parse(x.onset)).map(a => a.id));
    await step(page, 'alert', 'Watches, warnings and advisories: no hazard in effect at the clock; the archive of December 2026 for the zones of the places', { action: 'Open Alerts.', expected: mine.size + ' products of the month.', observed: await said(page.locator('.collection .rs-archive')), mcp: 'alerts.list by zone: ' + mine.size });
    await page.locator('.collection [data-field=zones]').selectOption('all');
    const every = (await mcp('alerts.list', { ...month, include_closed: true, limit: 100 })).alerts;
    await page.waitForFunction(n => document.querySelectorAll('.collection .rs-archive li[data-alert-id]').length === n, every.length);
    check('with every zone, the archive lists every product of the month in the data', true);
    const product = every.find(a => a.event === 'Cold Weather Advisory') || every[0];
    await page.locator('.collection .rs-archive li[data-alert-id="' + product.id + '"] a').click();
    const productPage = loadedPage(page, 'article.rs-product[data-alert-id="' + product.id + '"]');
    await productPage.waitFor();
    const thread = (await mcp('alerts.get', { id: product.id })).alert, first = thread.messages.at(-1);
    const printed = await productPage.locator('.rs-product-text').first().innerText();
    const expectText = [first.title, first.office, first.issued, '', first.areas, first.issued, '', '...' + first.headline + '...', '', first.description, '', ...(first.instruction ? ['PRECAUTIONARY/PREPAREDNESS ACTIONS...', '', first.instruction, ''] : []), '$$'].filter(x => x !== undefined).join('\n');
    equal('a product is printed as the weather service issued it: title, office, time, zones, headline, text, precautions, nothing added', printed.trim(), expectText.trim());
    await step(page, 'alert', 'The ' + product.event + ' as printed, with its zones tinted on the map', { action: 'Open it from the archive.', expected: 'The product text as issued.', observed: printed.slice(0, 160).replace(/\n/g, ' / '), mcp: 'alerts.get ' + product.id + ': ' + thread.message_count + ' messages' });
    await shot('product');

    // ---- an advisory in effect: the December 2025 seed at its clock --------------------------------------------------------
    const dec25 = 'seeds/2025-12.json', dec25Seed = JSON.parse(fs.readFileSync(path.join(appDir, 'datasets/full-window', dec25), 'utf8'));
    const loaded = await infra.call('env.load_seed', { expected_version: (await snap()).version, data: dec25Seed, virtual_now: clocks.clocks[dec25], request_id: 'browser-dec-2025' });
    check('Infra loads the December 2025 seed at its clock (' + clocks.clocks[dec25] + ')', loaded.status === 'ready');
    await go(page, '/places/' + OAK);
    const oakPage = loadedPage(page, 'article.rs-place[data-place-id="' + OAK + '"]');
    await oakPage.waitFor();
    const inEffect = (await mcp('alerts.list', { id: OAK })).alerts.filter(a => a.status === 'active');
    check('an advisory in effect: the hazards box first, the hazard tile first among the days, its zone tinted on the map',
      inEffect.length === 1 && (await oakPage.locator('.rs-hazardpanel').innerText()).includes(inEffect[0].event) && (await oakPage.locator('.rs-days > *').first().getAttribute('data-alert-id')) === inEffect[0].id
      && await oakPage.locator('.rs-zone[data-alert-id="' + inEffect[0].id + '"][data-zone="CAZ508"]').count() === 1);
    await step(page, 'alert', 'Mom\'s house on 31 December 2025: the Coastal Flood Advisory in effect, first in the page, its zone tinted', { action: 'Load the December 2025 seed (Infra), open Mom\'s house.', expected: 'The advisory in the hazards box and as the first tile.', observed: await said(oakPage.locator('.rs-hazardpanel')), mcp: 'alerts.list: ' + inEffect[0].id + ' active' });
    await oakPage.locator('.rs-hazardpanel a').first().click();
    const advisory = loadedPage(page, 'article.rs-product[data-alert-id="' + inEffect[0].id + '"]');
    await advisory.waitFor();
    // The forecaster updates the advisory while the page is open (a test message, applied by Infra).
    const before = (await mcp('alerts.get', { id: inEffect[0].id })).alert, last = before.messages.at(-1), sent = new Date(Date.parse(clocks.clocks[dec25]) + 60000).toISOString();
    const update = { event_id: 'browser-update', at: sent, operation: 'rainshadow.alert.updated', payload: { alert_id: before.id, message: { message_id: before.id + '-test', type: 'update', sent_at: sent, event: last.event, severity: last.severity, urgency: last.urgency, certainty: last.certainty, onset: last.onset, ends: last.ends, headline: 'TEST MESSAGE OF THE BROWSER CHECK', description: 'A message the browser check sends to see that an unread update stops an acknowledgement.' } } };
    check('Infra applies an update while the page is open', (await infra.call('env.apply_event', { expected_version: (await snap()).version, event: update })).status === 'committed');
    await advisory.getByRole('button', { name: 'Acknowledge' }).click();
    await page.locator('#status[data-error], .rs-error, [role=alert]').first().waitFor();
    check('acknowledging is refused while an update is unread, and nothing is stored', !(await mcp('alerts.get', { id: before.id })).alert.acknowledged);
    await go(page, '/alerts/' + before.id);
    await loadedPage(page, 'article.rs-product[data-alert-id="' + before.id + '"]').getByRole('button', { name: 'Acknowledge' }).click();
    await page.waitForFunction(() => /Acknowledged/.test(document.querySelector('.rs-product .rs-status')?.innerText || ''));
    const acked = (await mcp('alerts.get', { id: before.id })).alert;
    check('after reading it, the latest message is acknowledged and stored', acked.acknowledged && acked.acknowledgements.at(-1).message_id === before.id + '-test');
    await step(page, 'alert', 'The advisory read again with the update and acknowledged', { action: 'While the advisory is open, Infra applies an update; Acknowledge (refused: the update is unread); open the advisory again, Acknowledge.', expected: 'The first Acknowledge refused and nothing stored; then the latest message, the update, acknowledged.', observed: await said(page.locator('.detail .rs-status')), mcp: 'alerts.get: acknowledged ' + acked.acknowledgements.at(-1).message_id + ' (' + await version() + ')' });
    // Back to the default seed.
    const def = JSON.parse(fs.readFileSync(path.join(appDir, 'datasets/full-window', clocks.default), 'utf8'));
    check('Infra loads the default seed again at its clock', (await infra.call('env.load_seed', { expected_version: (await snap()).version, data: def, virtual_now: CLOCK, request_id: 'browser-default' })).status === 'ready');

    // ---- watches and notices ------------------------------------------------------------------------------------------------
    await go(page, '/watches');
    const watches = (await mcp('watches.list', {})).watches;
    const listedWatches = await page.locator('.collection tr[data-watch-id]').evaluateAll(n => n.map(x => x.dataset.watchId));
    equal('the open watches at the clock come first, then the ended ones', listedWatches.slice(0, watches.length).sort(), watches.map(w => w.id).sort());
    await page.getByRole('button', { name: 'New watch' }).click();
    await dialog.locator('select[data-field=id]').selectOption(OAK);
    await dialog.locator('[data-field=label]').fill('Saturday market');
    await dialog.locator('[data-field=start]').fill('2026-12-19T09:00');
    await dialog.locator('[data-field=end]').fill('2026-12-19T12:00');
    await submit();
    const created = (await mcp('watches.list', {})).watches.find(w => w.label === 'Saturday market');
    check('a watch is created for Mom\'s house and evaluated against the latest forecast', created && created.place.id === OAK && ['clear', 'triggered', 'no_data'].includes(created.status));
    await step(page, 'watch', 'A new watch on Mom\'s house for Saturday morning, evaluated at once', { action: 'New watch: Mom\'s house, Saturday 9 AM to noon, chance of precipitation 40 % or more.', expected: 'Created and evaluated.', observed: await said(loadedPage(page, 'article[data-watch-id="' + created.id + '"]')), mcp: 'watches.list: ' + created.id + ' ' + created.status + ' (' + await version() + ')' });
    const watchPage = loadedPage(page, 'article[data-watch-id="' + created.id + '"]');
    await watchPage.getByRole('button', { name: 'Edit watch' }).click();
    await dialog.locator('[data-field=label]').fill('Saturday market walk');
    // Another session renames it first: this form's version is stale.
    await mcp('watches.update', { id: created.id, patch: { label: 'Market (other session)' }, request_id: 'other-session', expected_version: (await snap()).version });
    await dialog.locator('button[type=submit]').click();
    const staleNote = dialog.locator('[role=alert][data-code="stale_version"]');
    await staleNote.waitFor();
    const stale = await staleNote.innerText();
    check('a stale form is refused and says so; the other session\'s change stays', /changed|refresh/i.test(stale) && (await mcp('watches.get', { id: created.id })).watch.label === 'Market (other session)');
    await step(page, 'watch', 'Another session renamed the watch first: this form is refused as stale, and nothing of it is written', { action: 'Edit watch, a new label; meanwhile another session renames the watch; send.', expected: 'The App answers stale_version and the form says so; the other session\'s label stays.', observed: stale.replace(/\s+/g, ' ').trim(), mcp: 'watches.get ' + created.id + ': “' + (await mcp('watches.get', { id: created.id })).watch.label + '” (' + await version() + ')' });
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click(); await dialog.waitFor({ state: 'detached' });
    await go(page, '/watches/' + created.id);
    await loadedPage(page, 'article[data-watch-id="' + created.id + '"]').getByRole('button', { name: 'Cancel watch' }).click();
    await submit();
    check('the watch is cancelled', (await mcp('watches.get', { id: created.id })).watch.status === 'cancelled');
    // A notice opened by its address, far down the list, then its alert.
    const notices = (await mcp('notices.list', { limit: 100 })).notices, old = notices.at(-1);
    await go(page, '/notices/' + old.id);
    const noticePage = loadedPage(page, 'article.rs-noticepage[data-notice-id="' + old.id + '"]');
    await noticePage.waitFor();
    const noticeText = await noticePage.innerText();
    check('a notice opens by its address, however old, with place names and spoken times, no IDs', noticeText.includes(old.title) && !/\bpl-|\b[A-Z]{2}Z\d{3}\b|\d{4}-\d{2}-\d{2}T/.test(noticeText));
    await step(page, 'watch', 'The oldest notice of the list, opened by its address', { action: 'Open /notices/' + old.id + '.', expected: 'The notice as sent, with names and times.', observed: old.title, mcp: 'notices.list id ' + old.id });
    await noticePage.getByRole('link', { name: /Open the (alert|watch)/ }).click();
    await page.locator('.detail article[data-loaded="true"]').waitFor();
    check('the notice opens its alert', (await where(page)) === '/' + (old.object.type === 'alert' ? 'alerts' : 'watches') + '/' + old.object.id && await page.locator('.detail .empty').count() === 0);
    await step(page, 'watch', 'The alert of that notice', { action: 'Open the alert.', expected: 'The alert of the notice, not an empty page.', observed: await said(page.locator('.detail article').first()), mcp: 'alerts.get ' + old.object.id });

    // ---- addresses ---------------------------------------------------------------------------------------------------------
    await go(page, '/places/' + COPPER + '/table');
    await loadedPage(page, 'article[data-mode="table"]').waitFor();
    await page.reload(); await page.locator('#app[aria-busy=false]').waitFor(); await loadedPage(page, 'article[data-mode="table"]').waitFor();
    check('a reload returns to the same page', (await where(page)) === '/places/' + COPPER + '/table');
    await go(page, '/alerts');
    await page.goBack(); await loadedPage(page, 'article[data-mode="table"]').waitFor();
    await page.goForward(); await page.locator('.collection section[aria-label="Product archive"]').waitFor();
    check('Back and Forward return to the pages', (await where(page)) === '/alerts');
    await step(page, 'routes', 'Back and Forward between the tabular forecast of Ski cabin road and the alerts', { action: 'Reload, go to Alerts, Back, Forward.', expected: 'Each page again at its address.', observed: await where(page), mcp: '' });

    // ---- settings ----------------------------------------------------------------------------------------------------------
    await go(page, '/settings');
    await page.locator('.detail [data-field=units]').selectOption('metric');
    await page.getByRole('button', { name: 'Save settings' }).click(); await page.waitForFunction(() => /Settings saved/.test(document.getElementById('status')?.textContent || ''));
    check('the account switches to metric units', (await mcp('preferences.get', {})).preferences.units === 'metric');
    await go(page, '/places/' + GRANBY);
    await loadedPage(page, 'article.rs-place[data-place-id="' + GRANBY + '"]').waitFor();
    const metricNow = await page.locator('.detail .rs-nowtemp .rs-big').innerText();
    check('the conditions now read in °C, with °F below', /^-?\d+°C$/.test(metricNow));
    await step(page, 'settings', 'Metric units: the same report in °C first', { action: 'Settings: units metric, save; open Saturday hike.', expected: '°C first.', observed: metricNow, mcp: 'preferences.get: metric' });
    await go(page, '/settings');
    await page.locator('.detail [data-field=units]').selectOption('us');
    await page.getByRole('button', { name: 'Save settings' }).click(); await page.waitForFunction(() => /Settings saved/.test(document.getElementById('status')?.textContent || ''));
    check('and back to US units', (await mcp('preferences.get', {})).preferences.units === 'us');

    equal('no page error', errors, []);
    equal('every file the pages asked for was served', failed, []);

    // ---- a Task-like policy: only what the scenario profile allows -----------------------------------------------------------
    restricted = await start({ app: prepared.app, registry: prepared.registry, stateDir, run: 'restricted', profile: 'scenario' });
    restrictedInfra = new Client(prepared.app, 'infra', restricted.run, stateDir, 'rainshadow-web-inspector', { registry: prepared.registry });
    restrictedInfra.call = patient(restrictedInfra.call.bind(restrictedInfra));
    await restrictedInfra.initialize();
    const rsaved = async id => (await restrictedInfra.call('env.snapshot')).snapshot.data.saved_places.find(p => p.place_id === id);
    const rcontext = await browser.newContext({ viewport: { width: 1360, height: 960 }, timezoneId: 'Asia/Tokyo' }), rpage = await rcontext.newPage();
    rpage.setDefaultTimeout(15000); pages.push(rpage);
    const rerrors = []; rpage.on('pageerror', e => rerrors.push(e.message));
    await rpage.goto(restricted.accessUrl); await rpage.locator('#app[aria-busy=false]').waitFor();
    const rorigin = new URL(restricted.accessUrl).origin, rdialog = rpage.locator('dialog.rs-dialog');
    const ropen = async id => { await rpage.goto(rorigin + '/places/' + id); await rpage.locator('#app[aria-busy=false]').waitFor(); const a = rpage.locator('.detail article.rs-place[data-place-id="' + id + '"][data-loaded="true"]'); await a.waitFor(); return a; };
    const rOak = await ropen(OAK);
    check('controls the policy does not offer are absent: no Add place, Save this place or Remove place', await rpage.getByRole('button', { name: /^(Add place|Save this place|Remove place)$/ }).count() === 0);
    await rOak.getByRole('button', { name: 'Pause alerts', exact: true }).click();
    await rpage.locator('#status[data-error="true"]').waitFor();
    check('a write the policy refuses is shown as refused and changes nothing', (await rpage.locator('#status').innerText()).includes('not allowed') && (await rsaved(OAK)).alert_rule.paused === false);
    await step(rpage, 'restricted-policy', 'Under a Task-like policy a refused write says so', { action: 'A second run with the scenario profile on the same seed: open Mom\'s house, Pause alerts.', expected: 'The policy allows changes to the alert rule of Saturday hike only: the page says the action is not allowed and nothing is written; Save this place and Remove place are not offered.', observed: await said(rpage.locator('#status')), mcp: 'places.list: ' + OAK + ' alert rule paused ' + (await rsaved(OAK)).alert_rule.paused });
    const rGranby = await ropen(GRANBY);
    await rGranby.getByRole('button', { name: 'Pause alerts', exact: true }).click();
    await rpage.locator('#status').filter({ hasText: 'Alerts paused for this place.' }).waitFor();
    check('the alert rule of the allowed place can be changed', (await rsaved(GRANBY)).alert_rule.paused === true);
    await rpage.locator('.detail article.rs-place[data-place-id="' + GRANBY + '"][data-loaded="true"]').getByRole('button', { name: 'Edit place', exact: true }).click();
    await rdialog.locator('[data-field=label]').fill('Not allowed');
    await rdialog.locator('button[type=submit]').click();
    await rdialog.locator('[role=alert][data-code=permission_denied]').waitFor();
    const kept = await rsaved(GRANBY);
    await step(rpage, 'restricted-policy', 'A change outside the allowed fields is refused', { action: 'Open Saturday hike (pausing its alerts is allowed and was done), Edit place, a new label, send.', expected: 'The App answers permission_denied and the form says so; the label stays.', observed: await said(rdialog.locator('[role=alert]')), mcp: 'places.list: ' + GRANBY + ' “' + kept.label + '”, alert rule paused ' + kept.alert_rule.paused });
    await rdialog.getByRole('button', { name: 'Cancel', exact: true }).click(); await rdialog.waitFor({ state: 'detached' });
    check('a label change outside the allowed fields is refused', (await rsaved(GRANBY)).label === 'Saturday hike');
    await rpage.goto(rorigin + '/settings'); await rpage.locator('#app[aria-busy=false]').waitFor(); await rpage.locator('.detail article[data-settings][data-loaded="true"]').waitFor();
    check('settings are read-only when the policy offers no settings write', await rpage.getByRole('button', { name: 'Save settings', exact: true }).count() === 0 && await rpage.locator('select[data-field=units]').isDisabled());
    equal('no JavaScript errors under the restricted policy', rerrors, []);
    await rcontext.close();

    // ---- on a phone ----------------------------------------------------------------------------------------------------------
    const pcontext = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Tokyo', isMobile: true, hasTouch: true }), phone = await pcontext.newPage();
    pages.push(phone);
    const pfailed = []; watchFiles(phone, pfailed);
    await phone.goto(host.accessUrl); await phone.locator('#app[aria-busy=false]').waitFor();
    await phone.goto(origin + '/places/' + OAK); await phone.locator('.detail article.rs-place[data-loaded="true"]').waitFor();
    const narrow = await phone.evaluate(() => ({ menu: getComputedStyle(document.querySelector('.rs-menu')).display !== 'none', wide: document.documentElement.scrollWidth <= 392 }));
    check('on a phone the sections are under a menu button and the point forecast fits the screen', narrow.menu && narrow.wide);
    await step(phone, 'phone', 'Mom\'s house on a phone', { action: 'Open the access link on a phone, then Mom\'s house.', expected: 'One column, the menu under a button.', observed: await said(phone.locator('.detail .rs-nowpanel')), mcp: '' });
    const phoneDays = phone.locator('.detail .rs-days');
    await phoneDays.scrollIntoViewIfNeeded();
    const phoneDaily = await mcp('forecast.daily', { id: OAK });
    check('on a phone the periods are one row of tiles that scrolls sideways', await phoneDays.evaluate(r => r.scrollWidth > r.clientWidth + 20 && getComputedStyle(r).overflowX === 'auto'));
    await step(phone, 'phone', 'The periods on a phone: one row of tiles that scrolls sideways', { action: 'Scroll to the extended forecast.', expected: 'The tiles in one row, about three on the screen.', observed: (await phoneDays.locator('.rs-day .rs-when').allInnerTexts()).slice(0, 4).join(', '), mcp: 'forecast.daily ' + phoneDaily.issuance.id });
    await phone.evaluate(() => window.scrollTo(0, 0));
    await phone.locator('.rs-menu').click();
    await phone.locator('.sidebar nav').getByRole('button', { name: /^Alerts/ }).click(); await phone.locator('#app[aria-busy=false]').waitFor();
    check('the menu opens the alerts', (await phone.evaluate(() => location.pathname)) === '/alerts');
    await step(phone, 'phone', 'Alerts on a phone', { action: 'Menu, Alerts.', expected: 'The hazard map and the archive, one under the other.', observed: '', mcp: '' });
    const phoneProduct = phone.locator('.collection .rs-archive li[data-alert-id] a').first();
    const phoneProductId = await phone.locator('.collection .rs-archive li[data-alert-id]').first().getAttribute('data-alert-id');
    await phoneProduct.click();
    await phone.locator('.detail article.rs-product[data-alert-id="' + phoneProductId + '"][data-loaded="true"]').waitFor();
    check('on a phone a product opens alone, its text inside the screen', await phone.evaluate(() => document.documentElement.scrollWidth <= 392));
    await step(phone, 'phone', 'A product on a phone: the text as issued, inside the screen', { action: 'Open the first product of the archive.', expected: 'The product alone, with a way back; its text inside the screen.', observed: (await phone.locator('.detail .rs-product-text').first().innerText()).split('\n').slice(0, 3).join(' / '), mcp: 'alerts.get ' + phoneProductId });
    equal('every file the phone pages asked for was served', pfailed, []);
    await pcontext.close();

    const report = { schema: 'rainshadow.web-check.v2', passed: true, recorded_at: new Date().toISOString(), node: process.version, browser: browser.version(), runtime: JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version,
      package_sha256: digestTree(appDir), duration_ms: Date.now() - started, checks: checks.length, names: checks, screenshots };
    if (opts.report) { fs.mkdirSync(path.dirname(path.resolve(opts.report)), { recursive: true }); fs.writeFileSync(opts.report, JSON.stringify(report, null, 2) + '\n'); }
    if (evidence) fs.writeFileSync(path.join(evidence, 'sequences.json'), JSON.stringify({
      schema: 'rainshadow.web-evidence.v2', app_version: JSON.parse(fs.readFileSync(path.join(appDir, 'app.json'), 'utf8')).version, package_sha256_without_evidence: digestWithout(appDir, 'evidence'),
      runtime: report.runtime, node: process.version, browser: 'Chrome ' + browser.version() + ', headless', viewport: '1360x960; the phone sequence at 390x844', browser_time_zone: 'Asia/Tokyo', place_time_zones: 'each place\'s own (America/Denver, America/Los_Angeles)',
      runs: { browser: 'sandbox profile, the default seed ' + clocks.default + ' at ' + CLOCK + ' (account rainshadow-maya); the alert sequence loads ' + dec25 + ' at ' + clocks.clocks[dec25] + ' through Infra, then the default seed again; the phone sequence in a 390x844 window (touch) on the same run', restricted: 'scenario profile, the default seed at its clock' },
      test: 'tests/web.browser.cjs', checks: checks.length, steps: sequences,
    }, null, 2) + '\n');
    console.log('PASS: ' + checks.length + ' browser checks (' + browser.version() + ').' + (evidence ? ' Evidence: ' + sequences.length + ' steps.' : ''));
  } catch (e) {
    console.error('FAIL after ' + checks.length + ' checks: ' + (e.stack || e));
    if (shots) for (const [i, p] of pages.entries()) await p.screenshot({ path: path.join(shots, 'failed-' + i + '.png'), fullPage: true }).catch(() => {});
    if (opts.report) { fs.mkdirSync(path.dirname(path.resolve(opts.report)), { recursive: true }); fs.writeFileSync(opts.report, JSON.stringify({ schema: 'rainshadow.web-check.v2', passed: false, checks: checks.length, names: checks, error: String(e.message || e) }, null, 2) + '\n'); }
    process.exitCode = 1;
  } finally {
    await infra?.close().catch(() => {}); await restrictedInfra?.close().catch(() => {}); await host?.close().catch(() => {}); await restricted?.close().catch(() => {}); await browser?.close().catch(() => {});
    prepared.cleanup();
  }
}
const addressIs = async (p, want) => { try { await p.waitForFunction(w => location.pathname + location.search === w, want, { timeout: 5000 }); return true; } catch { return false; } };
main();
