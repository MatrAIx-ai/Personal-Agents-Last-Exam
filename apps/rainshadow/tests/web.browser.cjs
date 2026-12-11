#!/usr/bin/env node
'use strict';
// Browser checks of the Rainshadow web pages on the public business Web Host: real controls in
// a real browser, with the same run inspected through MCP after every write.
//
//   node tests/web.browser.cjs --runtime DIR [--report FILE] [--screenshots DIR] [--evidence DIR] [--chrome PATH]
//
// --evidence DIR writes the ordered review evidence of evidence/README.md: a JPEG of the window
// at each step of each workflow and sequences.json with the action, the expected and the
// observed result and the App state read back through MCP at that moment.
// DIR is the `runtime` directory of a public PALE checkout (1.6.0 or later, with runtime/web);
// PALE_RUNTIME_ROOT=DIR works too. Playwright is the checkout's own pinned dev dependency
// (`npm ci` at the checkout root, then `npx playwright install chromium`); --chrome uses an
// installed Chrome instead of Playwright's Chromium. The package is copied into a temporary
// registry; nothing in the checkout or this folder is written except the report and screenshots.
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

const WREN = 'pl-wren-lake', MARROW = 'pl-marrowby', DENVER = 'America/Denver';
const at = (date, hhmm, offset = '-07:00') => date + 'T' + hhmm + ':00' + offset;
const temperature = v => Number(v).toFixed(1).replace(/\.0$/, '');
// Core's package digest (verify.cjs digestTree) of the package without one top-level folder:
// the evidence folder holds the screenshots this test takes, so they cannot be part of what they show.
function digestWithout(dir, skip) {
  const hash = require('node:crypto').createHash('sha256');
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) { const f = path.join(d, e.name); if (d === dir && e.name === skip) continue; if (e.isDirectory()) walk(f); else { hash.update(path.relative(dir, f).split(path.sep).join('/')); hash.update('\0'); hash.update(fs.readFileSync(f)); } } };
  walk(dir);
  return hash.digest('hex');
}
const SEQUENCES = {
  forecast: 'Forecasts: the point forecast of a place, another source, an earlier issuance, a new and a late arrival',
  pages: 'Pages of a place: the hourly weather graph, the tabular forecast and the air-quality forecast',
  routes: 'Addresses: every page has its own; a reload, Back, Forward and a direct visit return to it',
  alert: 'An alert: the list with its hazard map, the product and where it applies; acknowledging is refused while an update is unread, then recorded; the alert is cancelled',
  watch: 'Watches: listed ten at a time and filtered; saved, edited, stale, retried, refused, cancelled, ended',
  place: 'Saved places: the list with its map, alerts paused, renamed, a search that finds nothing, found by search and saved, removal refused and done',
  settings: 'Settings: units', 'restricted-policy': 'A Task-like policy', 'full-window': 'The full-window dataset in the web pages',
  phone: 'On a phone: the menu under a button, one page at a time',
};
// The U.S. Air Quality Index category of a value, as the page colours it.
const aqiBand = v => v <= 50 ? 'good' : v <= 100 ? 'moderate' : v <= 150 ? 'usg' : v <= 200 ? 'unhealthy' : v <= 300 ? 'very_unhealthy' : 'hazardous';
const OPEN = ['clear', 'triggered', 'no_data'];

async function main() {
  const prepared = prepare(appDir), stateDir = path.join(prepared.root, 'state'), started = Date.now();
  const shots = opts.screenshots ? path.resolve(opts.screenshots) : null;
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const checks = [], screenshots = [];
  const check = (name, ok) => { assert.ok(ok, name); checks.push(name); };
  const equal = (name, actual, expected) => { assert.deepEqual(actual, expected, name); checks.push(name); };
  let browser, host, restricted, infra, restrictedInfra, full, fullInfra, phone;
  const sequences = [], evidence = opts.evidence ? path.resolve(opts.evidence) : null;
  if (evidence) fs.mkdirSync(evidence, { recursive: true });
  const pages = []; // for a screenshot of each open page when a check fails
  // Every file a page asks the Host for (the page, its stylesheet, icon and pictures) is served; the API's answers are checked apart.
  const watchFiles = (p, failed) => {
    p.on('response', r => { const u = new URL(r.url()); if (r.status() >= 400 && !u.pathname.startsWith('/api/') && u.pathname !== '/session') failed.push(r.status() + ' ' + u.pathname); });
    p.on('requestfailed', r => { const u = new URL(r.url()); if (!u.pathname.startsWith('/api/') && !/ERR_ABORTED/.test(r.failure()?.errorText || '')) failed.push('failed ' + u.pathname); });
  };
  // The pictures shown on a page are all loaded files of the App.
  const picturesOf = p => p.evaluate(async () => {
    const shown = [...document.images].filter(i => i.offsetParent);
    await Promise.all(shown.map(i => i.complete ? null : new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); })));
    return shown.map(i => ({ src: new URL(i.src).pathname, ok: i.naturalWidth > 0 }));
  });
  try {
    browser = await playwright.chromium.launch({ headless: true, ...(opts.chrome ? { executablePath: opts.chrome } : {}) });
    host = await start({ app: prepared.app, registry: prepared.registry, stateDir, run: 'browser', profile: 'sandbox' });
    infra = new Client(prepared.app, 'infra', host.run, stateDir, 'rainshadow-web-inspector', { registry: prepared.registry });
    await infra.initialize();
    const agent = host.client, origin = new URL(host.accessUrl).origin;
    const snap = async () => infra.call('env.snapshot');
    const data = async () => (await snap()).snapshot.data;
    const mcp = async (name, args) => { const r = await agent.call('rainshadow.' + name, args); assert.ok(['ok', 'committed'].includes(r.status), name + ': ' + r.status); return r; };

    // The browser runs in another zone than any place: times must come out in the place's own zone.
    const context = await browser.newContext({ viewport: { width: 1360, height: 960 }, timezoneId: 'Asia/Tokyo' }), page = await context.newPage();
    page.setDefaultTimeout(10000); pages.push(page);
    const errors = [], calls = [], failed = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (r.method() === 'POST' && r.url().endsWith('/api/call')) calls.push(r.postDataJSON()); });
    watchFiles(page, failed);
    const ready = () => page.locator('#app[aria-busy=false]').waitFor();
    // The sections are a menu bar on a wide screen and a menu under a button on a phone.
    const navOn = async (p, name) => {
      const menu = p.locator('.rs-menu');
      if (await menu.isVisible() && (await menu.getAttribute('aria-expanded')) !== 'true') await menu.click();
      await p.locator('.sidebar nav').getByRole('button', { name: new RegExp('^' + name) }).click(); await p.locator('#app[aria-busy=false]').waitFor();
    };
    const nav = name => navOn(page, name);
    const where = p => p.evaluate(() => location.pathname + location.search);
    // The address follows the page once it has loaded.
    const pathIs = async (p, want) => { try { await p.waitForFunction(w => location.pathname === w, want, { timeout: 5000 }); return true; } catch { return false; } };
    const addressIs = async (p, want) => { try { await p.waitForFunction(w => location.pathname + location.search === w, want, { timeout: 5000 }); return true; } catch { return false; } };
    const placePage = id => page.locator('.detail article.rs-place[data-place-id="' + id + '"][data-loaded="true"]');
    const modePage = (id, m) => page.locator('.detail article[data-place-id="' + id + '"][data-mode="' + m + '"][data-loaded="true"]');
    const openPlace = async id => { await nav('Places'); await page.locator('.collection [data-place-link="' + id + '"]').click(); await placePage(id).waitFor(); };
    const dialog = page.locator('dialog.rs-dialog');
    const submit = async () => { await dialog.locator('button[type=submit]').click(); await dialog.waitFor({ state: 'detached' }); await ready(); };
    const lastCall = name => calls.filter(c => c.name === name).at(-1);
    const shot = async name => { if (!shots) return; const file = path.join(shots, name + '.png'); await page.screenshot({ path: file, fullPage: true }); screenshots.push(path.basename(file)); };
    // Ordered evidence (--evidence DIR): a JPEG of the window at each step, with the action, the
    // expected and the observed result and the App state read back through MCP at that moment.
    const step = async (target, sequence, caption, note) => {
      if (!evidence) return;
      const n = sequences.filter(x => x.sequence === sequence).length + 1, file = sequence + '-' + String(n).padStart(2, '0') + '.jpg';
      await target.screenshot({ path: path.join(evidence, file), type: 'jpeg', quality: 70 });
      const vp = target.viewportSize ? target.viewportSize() : null;
      sequences.push({ sequence, title: SEQUENCES[sequence], step: n, caption, file, ...(vp ? { viewport: vp.width + 'x' + vp.height } : {}), address: await where(target), ...note });
    };
    const said = async locator => (await locator.innerText()).replace(/\s+/g, ' ').trim().slice(0, 300);
    // The top of a page: its heading, its state chips, the hazards or the result in a box, as the reader sees them.
    const head = async article => (await article.evaluate(a => [...a.querySelectorAll(':scope > header, :scope .rs-titlerow header, :scope .rs-product-name, :scope .rs-chips, :scope .rs-banner, :scope .rs-hazardpanel, :scope > .rs-calm, :scope .rs-hazardslot > .rs-calm')].map(n => n.innerText).join(' · '))).replace(/\s+/g, ' ').trim().slice(0, 400);
    const version = async () => { const v = (await snap()).version; return 'epoch ' + v.epoch + ', revision ' + v.revision; };
    const alertOf = async code => { const a = dialog.locator('[role=alert][data-code="' + code + '"]'); await a.waitFor(); return said(a); };
    const receipt = name => 'request ' + lastCall(name).arguments.request_id;
    const cancel = async () => { await dialog.getByRole('button', { name: 'Cancel', exact: true }).click(); await dialog.waitFor({ state: 'detached' }); };
    const issuedLine = id => placePage(id).locator('[data-issuance]');
    const watchPage = id => page.locator('.detail article[data-watch-id="' + id + '"][data-loaded="true"]');
    const alertPage = id => page.locator('.detail article[data-alert-id="' + id + '"][data-loaded="true"]');
    const dd = (article, label) => article.evaluate((a, l) => { const t = [...a.querySelectorAll('dl dt')].find(x => x.innerText.trim() === l); return t ? l + ': ' + t.nextElementSibling.innerText.trim() : ''; }, label);
    const ink = c => c.evaluate(x => { const d = x.getContext('2d').getImageData(0, 0, x.width, x.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200 || d[i + 1] < 200) k++; return k; });
    const hourLabelOf = (p, iso, tz) => p.evaluate(([i, z]) => new Intl.DateTimeFormat('en-US', { timeZone: z, weekday: 'short', hour: 'numeric' }).format(new Date(i)), [iso, tz]);
    // Where a pointer lands on the hour graph: the graph's own margins, an equal column per hour.
    const hourX = (box, i, n) => box.x + 50 + (i + 0.5) * (box.width - 100) / n;
    // The periods a forecast's tiles show, as a forecast office names them. Every run's clock is in the evening at
    // every place (20:00 in Denver, 19:00 in Los Angeles), so the first period is Tonight: then each day and its
    // night, nine tiles at most.
    const periodsOf = rows => rows.flatMap((d, i) => [...(i ? [[d.date, 'day', d]] : []), [d.date, 'night', d]]).slice(0, 9);

    // ---- the pages and what they show ----------------------------------------------------------
    await page.goto(host.accessUrl);
    await page.locator('.collection li[data-place-id]').first().waitFor(); await ready();
    const historyAtStart = await page.evaluate(() => history.length);
    check('the Host serves the App-owned pages', (await page.locator('.brand h1').textContent()).trim() === 'Rainshadow');
    const controller = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8'), tools = JSON.parse(fs.readFileSync(path.join(appDir, 'tools.json'), 'utf8'));
    check('the controller names every declared business tool', tools.every(t => controller.includes("'" + t.name + "'")));
    const discovered = (await agent.request('tools/list')).result.tools.map(t => t.name);
    check('business discovery offers no management tool', discovered.length === tools.length && discovered.every(n => !n.startsWith('env.')));
    const listed = (await mcp('places.list', {})).places;
    equal('saved places are listed as the App lists them', await page.locator('.collection li[data-place-id]').evaluateAll(n => n.map(x => x.dataset.placeId)), listed.map(p => p.id));
    check('on a wide screen the page has a banner and a menu across the top, not a side column', await page.locator('.sidebar nav').evaluate(n => { const r = n.getBoundingClientRect(); return r.width > 1000 && r.height < 60 && r.top < 120; }));
    const files = await page.evaluate(async () => { const get = async u => { const r = await fetch(u); return r.status + ' ' + (r.headers.get('content-type') || '').split(';')[0]; };
      return { icon: document.querySelector('link[rel=icon]')?.getAttribute('href'), iconFile: await get('/favicon.svg'), style: [...document.styleSheets].some(s => s.href && new URL(s.href).pathname === '/style.css'), styleFile: await get('/style.css') }; });
    check('the page links its own icon and stylesheet files, and the Host serves them', files.icon === '/favicon.svg' && files.iconFile === '200 image/svg+xml' && files.style && files.styleFile === '200 text/css');
    const listAlerts = { marrow: (await mcp('alerts.list', { id: MARROW })).alerts.filter(a => a.status === 'active') };
    const listMap = page.locator('.collection section[aria-label="Map of your places"]');
    check('Your places is laid out as a forecast office\'s page: the hazards in effect as the news at the top, the saved places in the box at the left, a headline graphic for each hazard',
      (await page.locator('.collection .rs-topnews h2').innerText()).includes('Coastal Flood Advisory') && await page.locator('.collection .rs-officeside li[data-place-id]').count() === listed.length
      && await page.locator('.collection .rs-stories [role=tab]').count() === Math.min(3, new Set((await Promise.all(listed.map(p => mcp('alerts.list', { id: p.id })))).flatMap(r => r.alerts).filter(a => a.status === 'active' || a.status === 'upcoming').map(a => a.id)).size)
      && await page.locator('.collection .rs-storycard[data-alert-id="al-0004"]').count() === 1);
    check('the list of places has a map of each region, the places as pins and the zones of the hazards in effect tinted, with a legend',
      await listMap.locator('.rs-map img.rs-map-base').count() === 2 && await listMap.locator('[data-place-pin]').count() === listed.length
      && listAlerts.marrow.every(a => a.zone_ids.length > 0) && await listMap.locator('.rs-zone[data-alert-id="al-0004"][data-zone="z-marrow"]').count() === 1
      && (await listMap.locator('.rs-legend-list').innerText()).includes('Coastal Flood Advisory'));
    const listPictures = await picturesOf(page);
    check('every picture on the list is a file of the App that loads: the weather now at each place, the maps', listPictures.length >= listed.length + 2 && listPictures.every(x => x.ok && x.src.startsWith('/img/')));
    const hourlyOf = id => ['graph', 'table', 'air'].map(m => '/places/' + id + '/' + m);
    equal('below the map, the other pages as pictures, each a link to its address, as on a forecast office\'s page', await page.locator('.collection nav[aria-label="Other pages"] figure > a').evaluateAll(n => n.map(a => a.getAttribute('href'))), ['/alerts', ...hourlyOf(listed[0].id), '/watches', '/notices']);
    await step(page, 'place', 'Your places, as a forecast office\'s page: the hazards as its news, the places at the left, a headline graphic per hazard, the hazard map', { action: 'Open the access link.', expected: 'As the weather service\'s office page: the place search and the hazards in effect as the news across the top; the ' + listed.length + ' saved places in the order they were saved in the coloured box at the left, each with its weather now and its hazards; the office\'s name and sections, a tab and a headline graphic (what, where, when, what to do, the map of its zone) for each hazard in effect; the hazard map of both regions with the places as pins, the advisory\'s zone tinted and the legend at the right; the text product selector; then the other pages as pictures.', observed: await said(page.locator('.collection .rs-topnews')) + ' · ' + await page.locator('.collection .rs-officeside li[data-place-id]').count() + ' places · tabs: ' + (await page.locator('.collection .rs-stories [role=tab]').allInnerTexts()).join(' | ') + ' · ' + await listMap.locator('[data-place-pin]').count() + ' pins, ' + await listMap.locator('.rs-zone').count() + ' tinted zones', state: { 'places.list': listed.map(p => p.id + ' “' + p.label + '”').join(', '), 'alerts.list': MARROW + ': ' + listAlerts.marrow.map(a => a.id + ' ' + a.event + ' (' + a.zone_ids.join(', ') + ')').join(', ') }, check: 'the list of places has a map of each region, the places as pins and the zones of the hazards in effect tinted, with a legend' });

    // ---- the point forecast of a place ----------------------------------------------------------
    await openPlace(WREN);
    check('a place has its own address', await pathIs(page, '/places/' + WREN));
    const hourly = await mcp('forecast.hourly', { id: WREN }), daily = await mcp('forecast.daily', { id: WREN });
    equal('the place page shows the latest issuance of the default source', [await issuedLine(WREN).getAttribute('data-issuance-id'), await placePage(WREN).locator('.rs-days').getAttribute('data-issuance-id')], [hourly.issuance.id, daily.issuance.id]);
    equal('the tiles are the issuance\'s periods, as a forecast office names them: Tonight first in the evening, then each day and its night, in the source\'s words', await placePage(WREN).locator('.rs-day[data-date]').evaluateAll(n => n.map(x => [x.dataset.date, x.dataset.period, x.querySelector('.rs-hl').textContent])), periodsOf(daily.rows).map(([d, k, row]) => [d, k, k === 'day' ? row.headline : row.night_headline]));
    check('each period is a tile with a picture of its weather and one temperature, the low by night and the high by day', await placePage(WREN).locator('.rs-day[data-date] img.rs-wx[alt]').count() === periodsOf(daily.rows).length
      && (await placePage(WREN).locator('.rs-day[data-date] .rs-temps').nth(0).getAttribute('aria-label')).startsWith('Low ' + temperature(daily.rows[0].low) + ' °C;')
      && (await placePage(WREN).locator('.rs-day[data-date] .rs-temps').nth(1).getAttribute('aria-label')).startsWith('High ' + temperature(daily.rows[1].high) + ' °C;'));
    const now = await mcp('conditions.get', { id: WREN });
    check('the latest observation is shown, with a picture of the sky', await placePage(WREN).locator('[data-observation="' + now.observation.id + '"] img.rs-wx').count() === 1);
    check('a place with nothing in effect says so where the hazards would be', (await placePage(WREN).locator('.rs-hazardslot').innerText()).includes('No hazards in effect'));
    const air = await mcp('forecast.daily', { id: WREN, source_id: 'src-aqb' }), airCard = placePage(WREN).locator('section[aria-label="Air quality"]');
    check('air quality shows today\'s index in the colour of its category', air.issuance
      ? (await airCard.locator('.rs-aqi-badge').getAttribute('data-aqi')) === aqiBand(air.rows[0].aqi) && (await airCard.locator('.rs-aqi-badge').innerText()).startsWith(String(air.rows[0].aqi))
      : (await airCard.innerText()).includes('No air-quality forecast'));
    check('issuances are named by when they were issued, not by their IDs', (await placePage(WREN).locator('select[aria-label="Issuance"] option').allTextContents()).every(t => !t.includes('iss-')));
    check('the place page has a map of its region with the place marked', await placePage(WREN).locator('section[aria-label="Map"] [data-place-pin="' + WREN + '"][aria-current="true"]').count() === 1);
    check('every picture on the place page is a file of the App that loads', (await picturesOf(page)).every(x => x.ok && x.src.startsWith('/img/')));
    await shot('place');
    await step(page, 'forecast', 'Wren Lake: the point forecast of the latest issuance, in the place\'s own time zone', { action: 'Your places: open Wren Lake (saved as “Saturday hike”).', expected: 'The page laid out as the weather service\'s point forecast: no hazards in effect, current conditions with a picture of the sky, the periods of ' + daily.issuance.id + ' as tiles (Tonight, then each day and its night), each with a picture and one temperature; the detailed forecast period by period beside the map of Quillmere County, its forecast area marked; times in ' + DENVER + ' although the browser runs in Asia/Tokyo.', observed: await said(issuedLine(WREN)) + ' · ' + await said(placePage(WREN).locator('.rs-hazardslot')) + ' · first periods: ' + (await placePage(WREN).locator('.rs-day[data-date]').allInnerTexts()).slice(0, 3).map(t => t.replace(/\s+/g, ' ')).join(' | '), state: { 'forecast.daily': daily.issuance.id + ', issued ' + daily.issuance.issued_at + ', ' + daily.rows.length + ' days', 'conditions.get': now.observation.id }, check: 'the place page shows the latest issuance of the default source' });

    // A place with an advisory in effect: the hazards box first, a hazard tile first among the days, the zone on the map.
    await openPlace(MARROW);
    const marrowMap = placePage(MARROW).locator('section[aria-label="Map"]');
    check('an alert in effect comes first: in the hazards box, as the first tile of the extended forecast and tinted on the map',
      await placePage(MARROW).locator('.rs-hazardpanel a[data-alert-link="al-0004"]').count() === 1
      && await placePage(MARROW).locator('.rs-days > :first-child').evaluate(n => n.matches('a.rs-hazardtile[data-alert-id="al-0004"]'))
      && await marrowMap.locator('.rs-zone[data-alert-id="al-0004"][data-zone="z-marrow"]').count() === 1);
    await step(page, 'forecast', 'Mom\'s house: the advisory in effect first, as the weather service shows a hazard', { action: 'Your places: open Marrowby (saved as “Mom\'s house”).', expected: 'The Coastal Flood Advisory in the Hazardous Weather Conditions box, then as the first tile of the extended forecast (NOW until its end), and its zone tinted on the map of the Saltgrass Coast.', observed: await said(placePage(MARROW).locator('.rs-hazardpanel')) + ' · ' + await said(placePage(MARROW).locator('a.rs-hazardtile')) + ' · map: ' + await marrowMap.locator('.rs-zone').count() + ' zone tinted', state: { 'alerts.list': listAlerts.marrow.map(a => a.id + ' ' + a.event + ' until ' + a.ends + ', zones ' + a.zone_ids.join(', ')).join('; ') }, check: 'an alert in effect comes first: in the hazards box, as the first tile of the extended forecast and tinted on the map' });
    // Below the days, as on NWS's point forecast: the detailed forecast at the left; the map, then "About this forecast", at the right.
    const detailed = placePage(MARROW).locator('section[aria-label="Detailed forecast"]'), about = placePage(MARROW).locator('section[aria-label="About this forecast"]');
    await detailed.evaluate(n => window.scrollTo(0, n.getBoundingClientRect().top + window.scrollY - 12));
    await page.waitForFunction(() => window.scrollY > 0);
    const besideMap = await page.evaluate(() => { const d = document.querySelector('.detail section[aria-label="Detailed forecast"]').getBoundingClientRect(), m = document.querySelector('.detail section[aria-label="Map"]').getBoundingClientRect(); return m.left > d.right && Math.abs(m.top - d.top) < 40 && m.top < innerHeight; });
    check('below the days the detailed forecast runs period by period beside the map of the region, the place marked, then "About this forecast"',
      await detailed.locator('.rs-dfrow').count() > 0 && besideMap && await marrowMap.locator('[data-place-pin="' + MARROW + '"]').count() === 1 && await about.count() === 1);
    await step(page, 'forecast', 'Below the days: the detailed forecast beside the map, the place marked and the advisory\'s zone tinted', { action: 'Scroll down to the detailed forecast.', expected: 'As on NWS\'s point forecast: the detailed forecast period by period at the left; at the right the map of the Saltgrass Coast with Mom\'s house marked and its zone tinted for the advisory, then "About this forecast".', observed: await detailed.locator('.rs-dfrow').count() + ' periods, the first: ' + await said(detailed.locator('.rs-dfrow').first()) + ' · map: ' + await said(marrowMap.locator('[data-place-pin="' + MARROW + '"]')) + ' marked, ' + await marrowMap.locator('.rs-zone').count() + ' zone tinted · ' + await said(about.locator('.rs-panel-head')), state: { 'forecast.daily': (await mcp('forecast.daily', { id: MARROW })).issuance.id }, check: 'below the days the detailed forecast runs period by period beside the map of the region, the place marked, then "About this forecast"' });
    await page.evaluate(() => window.scrollTo(0, 0));

    await openPlace(WREN);
    await placePage(WREN).locator('select[aria-label="Forecast source"]').selectOption('src-skyline');
    const skyline = (await mcp('forecast.hourly', { id: WREN, source_id: 'src-skyline' })).issuance;
    await page.waitForFunction(id => document.querySelector('.detail [data-issuance]')?.dataset.issuanceId === id, skyline.id);
    checks.push('the source picker shows the other source\'s own issuance, with no fallback');
    check('the address names the source shown', await addressIs(page, '/places/' + WREN + '?source=src-skyline'));
    await step(page, 'forecast', 'Another source: its own latest issuance, never a mix', { action: 'Forecast from: Skyline.', expected: 'Skyline\'s own latest issuance, ' + skyline.id + '; nothing from the other source fills a gap; the address names the source.', observed: await said(issuedLine(WREN)), state: { 'forecast.hourly': 'source src-skyline: ' + skyline.id + ', issued ' + skyline.issued_at }, check: 'the source picker shows the other source\'s own issuance, with no fallback' });
    const earlier = (await mcp('forecast.issuances', { id: WREN, source_id: 'src-skyline', limit: 3 })).issuances[1];
    await page.locator('select[aria-label="Issuance"]').selectOption(earlier.id);
    await page.locator('[data-earlier="true"]').waitFor();
    equal('an earlier issuance is shown as such', await issuedLine(WREN).getAttribute('data-issuance-id'), earlier.id);
    await page.reload(); await placePage(WREN).locator('[data-earlier="true"]').waitFor();
    check('a reload keeps the earlier issuance: its address names it', await addressIs(page, '/places/' + WREN + '?source=src-skyline&issuance=' + earlier.id) && (await issuedLine(WREN).getAttribute('data-issuance-id')) === earlier.id);
    await step(page, 'forecast', 'An earlier issuance is labelled as such, and its address keeps it over a reload', { action: 'Issuance: choose the one before the latest; reload the page.', expected: 'The page shows ' + earlier.id + ' and says that newer forecasts from this source exist; after the reload it shows the same issuance.', observed: await said(issuedLine(WREN)) + ' · ' + await said(placePage(WREN).locator('[data-earlier="true"]')), state: { 'forecast.issuances': earlier.id + ' issued ' + earlier.issued_at + ', is_latest ' + earlier.is_latest }, check: 'a reload keeps the earlier issuance: its address names it' });
    await page.getByRole('button', { name: 'Show the latest', exact: true }).click();
    await page.locator('[data-earlier="true"]').waitFor({ state: 'detached' });
    await placePage(WREN).locator('select[aria-label="Forecast source"]').selectOption('src-pfo');
    await page.waitForFunction(id => document.querySelector('.detail [data-issuance]')?.dataset.issuanceId === id, hourly.issuance.id);
    check('the default source at its latest issuance is the place\'s plain address', await addressIs(page, '/places/' + WREN));

    // ---- the pages of a place: the hourly weather graph, the tabular forecast, the air-quality forecast --------------
    await placePage(WREN).getByRole('link', { name: 'Hourly weather forecast graph', exact: true }).click();
    const graphPage = modePage(WREN, 'graph'), graph = graphPage.locator('canvas.rs-graph');
    await graphPage.waitFor();
    check('the hourly weather graph has its own address', await pathIs(page, '/places/' + WREN + '/graph'));
    const HOUR = 3600000, h0 = (await mcp('forecast.hourly', { id: WREN, limit: 1 })).start;
    const h48 = await mcp('forecast.hourly', { id: WREN, start: h0, end: new Date(Date.parse(h0) + 48 * HOUR).toISOString(), limit: 48 });
    await page.waitForFunction(() => { const c = document.querySelector('canvas.rs-graph'); return c && c.width > 300; });
    const graphFacts = [Number(await graph.getAttribute('data-hours')), h48.rows.length, await graphPage.locator('input[type=checkbox][data-series]').count(), await ink(graph)];
    check('the hourly weather graph draws 48 hours of the latest issuance in the weather service\'s four panels, each element with its check box', graphFacts[0] === graphFacts[1] && graphFacts[1] >= 24
      && graphFacts[2] === 11 && graphFacts[3] > 8000);
    const gbox = await graph.boundingBox(), gi = 5;
    await page.mouse.move(hourX(gbox, gi, h48.rows.length), gbox.y + 120);
    const gLabel = await hourLabelOf(page, h48.rows[gi].start, DENVER);
    await page.waitForFunction(text => document.querySelector('.rs-readout')?.textContent.startsWith(text), gLabel + ': ');
    check('pointing at an hour of the graph reads out that hour\'s values', (await graphPage.locator('.rs-readout').innerText()).startsWith(gLabel + ': ' + temperature(h48.rows[gi].temp) + ' °C, dew point ' + temperature(h48.rows[gi].dewpoint) + ' °C (feels like ' + temperature(h48.rows[gi].apparent_temp) + ' °C)'));
    await step(page, 'pages', 'The hourly weather graph: 48 hours in panels, the elements chosen with check boxes', { action: 'Wren Lake: Additional forecasts and information, Hourly weather forecast graph; point at the sixth hour.', expected: 'A page of its own: the ' + h48.rows.length + ' hours of ' + h48.issuance.id + ' from ' + h48.start + ' as the weather service\'s four panels (temperature, dew point and feels-like; surface wind and gusts with wind barbs; sky cover, precipitation potential and relative humidity; rain, snow and thunder as rows), night shaded, each panel with its legend, each element with a check box; the sixth hour read out.', observed: await said(graphPage.locator('.rs-pointline')) + ' · ' + await graph.getAttribute('aria-label') + ' · ' + await said(graphPage.locator('.rs-readout')), state: { 'forecast.hourly': h48.issuance.id + ', ' + h48.rows.length + ' rows from ' + h48.start + ' to ' + h48.end }, check: 'the hourly weather graph draws 48 hours of the latest issuance in the weather service\'s four panels, each element with its check box' });
    await page.mouse.move(5, 5);
    const gustsShown = await ink(graph);
    await graphPage.locator('input[data-series="gust"]').uncheck(); await graphPage.locator('input[data-series="humidity"]').uncheck();
    await page.waitForFunction(([before]) => { const c = document.querySelector('canvas.rs-graph'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200 || d[i + 1] < 200) k++; return k < before; }, [gustsShown]);
    checks.push('unchecking an element takes it off the graph');
    // A later period: the hours from 12 hours on that the issuance still covers; it reaches no further.
    const later = new Date(Date.parse(h0) + 12 * HOUR).toISOString(), h12 = await mcp('forecast.hourly', { id: WREN, start: later, end: new Date(Date.parse(later) + 48 * HOUR).toISOString(), limit: 48 });
    await graphPage.locator('select[aria-label="48-hour period starting"]').selectOption(later);
    await page.waitForFunction(n => { const s = document.querySelector('select[aria-label="48-hour period starting"]'), c = document.querySelector('article.rs-hourly[data-loaded="true"] canvas.rs-graph'); return s && s.value === n && c && Number(c.dataset.hours) !== 0; }, later);
    await page.waitForFunction(n => Number(document.querySelector('canvas.rs-graph')?.dataset.hours) === n, h12.rows.length);
    check('a later period shows the hours the issuance still covers, says how many, and goes no further', Number(await graph.getAttribute('data-hours')) === h12.rows.length
      && (await said(graphPage.locator('.rs-hours-box'))).includes('reaches ' + h12.rows.length + ' of the 48 hours') === Boolean(h12.coverage?.missing?.length)
      && await graphPage.getByRole('button', { name: 'Forward 2 days', exact: true }).isDisabled() === (h12.rows.length < 48));
    await step(page, 'pages', 'Gusts and humidity unchecked; the period from 12 hours later: the hours the issuance still covers', { action: 'Uncheck Gusts and Relative humidity; 48-hour period starting: 12 hours later.', expected: 'The graph leaves out the two elements and shows the ' + h12.rows.length + ' hours from ' + later + ' that ' + h12.issuance.id + ' covers; it says how many of the 48 it reaches, and Forward 2 days is off.', observed: await said(graphPage.locator('.rs-period')) + ' · ' + await graph.getAttribute('aria-label') + ' · ' + await said(graphPage.locator('.rs-hours-box > p.rs-muted').last()), state: { 'forecast.hourly': h12.rows.length + ' rows from ' + later + (h12.coverage?.missing?.length ? '; ' + h12.coverage.missing.length + ' of the 48 hours not covered' : '') }, check: 'a later period shows the hours the issuance still covers, says how many, and goes no further' });
    await graphPage.locator('input[data-series="gust"]').check(); await graphPage.locator('input[data-series="humidity"]').check();
    await graphPage.getByRole('button', { name: 'Back 2 days', exact: true }).click();
    await page.waitForFunction(n => { const s = document.querySelector('select[aria-label="48-hour period starting"]'); return s && Date.parse(s.value) === n; }, Date.parse(h0));
    await graphPage.getByRole('link', { name: 'Tabular forecast', exact: true }).click();
    const tablePage = modePage(WREN, 'table'); await tablePage.waitFor();
    check('the tabular forecast has its own address', await pathIs(page, '/places/' + WREN + '/table'));
    const blocks = tablePage.locator('table.rs-tabular');
    const hoursShown = await blocks.first().locator('tr').nth(1).locator('th').allTextContents();
    const hoursWanted = await page.evaluate(([rows, tz]) => rows.map(r => String(Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(new Date(r.start)))).padStart(2, '0')), [h48.rows.slice(0, 24), DENVER]);
    const tempsShown = await blocks.first().locator('tr[data-row="temp"] td').allTextContents();
    check('the tabular forecast lays the same hours out as blocks of 24, an hour a column, in the place\'s time', (await tablePage.locator('.rs-grids').getAttribute('data-issuance-id')) === h48.issuance.id
      && await blocks.count() === Math.ceil(h48.rows.length / 24) && JSON.stringify(hoursShown.slice(1)) === JSON.stringify(hoursWanted)
      && JSON.stringify(tempsShown) === JSON.stringify(h48.rows.slice(0, 24).map(r => Number(r.temp).toFixed(0))));
    await step(page, 'pages', 'The tabular forecast: the same hours as a table, an hour a column', { action: 'Tabular forecast.', expected: 'A page of its own: the ' + h48.rows.length + ' hours of ' + h48.issuance.id + ' in blocks of 24, a row per element (temperature, feels like, wind, gusts, sky, the chance and amount of precipitation, rain, snow and thunder), the hours in ' + DENVER + '.', observed: await said(tablePage.locator('.rs-pointline')) + ' · ' + await blocks.count() + ' blocks · hours ' + hoursShown.slice(1, 7).join(' ') + ' … · temperatures ' + tempsShown.slice(0, 6).join(' ') + ' …', state: { 'forecast.hourly': h48.issuance.id + ': ' + h48.rows.slice(0, 3).map(r => r.start + ' ' + r.temp).join(', ') + ' …' }, check: 'the tabular forecast lays the same hours out as blocks of 24, an hour a column, in the place\'s time' });
    await tablePage.getByRole('link', { name: 'Air quality forecast', exact: true }).click();
    const airPage = modePage(WREN, 'air'); await airPage.waitFor();
    check('the air-quality forecast has its own address', await pathIs(page, '/places/' + WREN + '/air'));
    const aq = await mcp('forecast.daily', { id: WREN, source_id: 'src-aqb' }), today = airPage.locator('section[aria-label="Air quality today"]');
    check('the air-quality forecast shows today\'s index first, its picture and badge in the colour of its category, then each day as a tile', aq.issuance
      && (await today.locator('img.rs-aqiicon').getAttribute('alt')) === 'Air quality index ' + aq.rows[0].aqi + ', ' + aq.rows[0].category
      && (await today.locator('.rs-aqi-badge').getAttribute('data-aqi')) === aqiBand(aq.rows[0].aqi)
      && JSON.stringify(await airPage.locator('.rs-airday').evaluateAll(n => n.map(x => [x.dataset.date, x.querySelector('[data-aqi]').dataset.aqi]))) === JSON.stringify(aq.rows.map(d => [d.date, aqiBand(d.aqi)])));
    await step(page, 'pages', 'The air-quality forecast: today\'s index first, the days as tiles in their colours', { action: 'Air quality forecast.', expected: 'Laid out as the point forecast: today\'s index ' + aq.rows[0].aqi + ' (' + aq.rows[0].category + ') with its picture, then the ' + aq.rows.length + ' days of ' + aq.issuance.id + ' as tiles in the colours of their categories, the detailed rows, the map and what the categories mean.', observed: await said(today), state: { 'forecast.daily': 'src-aqb ' + aq.issuance.id + ': ' + aq.rows.map(d => d.date + ' ' + d.aqi + ' ' + d.category).join(', ') }, check: 'the air-quality forecast shows today\'s index first, its picture and badge in the colour of its category, then each day as a tile' });
    await airPage.getByRole('link', { name: '7-day forecast for Saturday hike', exact: true }).click(); await placePage(WREN).waitFor();
    check('the point forecast is a click away from each of its pages', await placePage(WREN).locator('section[aria-label="Detailed forecast"] .rs-dfrow').count() === daily.rows.length * 2 - 1);

    // ---- addresses: a reload, Back, Forward and a direct visit -----------------------------------------------------
    await placePage(WREN).getByRole('link', { name: 'Hourly weather forecast graph', exact: true }).click(); await graphPage.waitFor();
    await page.reload(); await graphPage.waitFor();
    check('a reload returns to the same page: the hourly weather graph of the same place', await pathIs(page, '/places/' + WREN + '/graph') && await graph.count() === 1);
    await step(page, 'routes', 'A reload returns to the same page', { action: 'Wren Lake: Hourly weather forecast graph; reload the page.', expected: 'The same page, read again from the App: the hourly weather graph of Wren Lake at /places/' + WREN + '/graph.', observed: await where(page) + ' · ' + await said(graphPage.locator('.rs-pointline')), state: { 'forecast.hourly': h48.issuance.id }, check: 'a reload returns to the same page: the hourly weather graph of the same place' });
    await page.goBack(); await placePage(WREN).waitFor();
    const backOk = await pathIs(page, '/places/' + WREN);
    await page.goForward(); await graphPage.waitFor();
    const forwardOk = await pathIs(page, '/places/' + WREN + '/graph');
    await page.goBack(); await placePage(WREN).waitFor(); await page.goBack(); await airPage.waitFor();
    check('Back and Forward move through the pages opened, each at its own address', backOk && forwardOk && await pathIs(page, '/places/' + WREN + '/air'));
    const historyNow = await page.evaluate(() => history.length);
    check('every page opened is a history entry', historyNow - historyAtStart >= 10);
    await step(page, 'routes', 'Back and Forward: the pages opened, in order', { action: 'Back, Forward, then Back twice.', expected: 'Back from the graph returns to the point forecast, Forward to the graph again; two steps back is the air-quality forecast opened before; the browser history holds every page opened.', observed: await where(page) + ' · history ' + historyAtStart + ' → ' + historyNow + ' entries', state: { 'browser history': historyNow + ' entries' }, check: 'Back and Forward move through the pages opened, each at its own address' });
    // A direct visit: an address opened in a new tab of the same session.
    const tab = await context.newPage(); pages.push(tab); tab.setDefaultTimeout(10000); watchFiles(tab, failed); tab.on('pageerror', e => errors.push(e.message));
    const visits = [['/alerts/al-0004', '.detail article[data-alert-id="al-0004"][data-loaded="true"]'], ['/places/' + MARROW + '/table', '.detail article[data-place-id="' + MARROW + '"][data-mode="table"][data-loaded="true"]'],
      ['/watches', '.collection table.rs-watchtable'], ['/notices', '.collection table.rs-noticetable'], ['/settings', '.detail article[data-settings][data-loaded="true"]'], ['/search?q=Quill', '.collection section[aria-label="Places found"][data-loaded="true"]']];
    const opened = [];
    for (const [address, selector] of visits) { await tab.goto(origin + address); await tab.locator(selector).waitFor(); await tab.locator('#app[aria-busy=false]').waitFor(); if (await tab.locator(selector).isVisible() && await addressIs(tab, address)) opened.push(address); }
    equal('an address opened directly shows its page: an alert, a place\'s table, the watches, the notices, the settings, a search', opened, visits.map(v => v[0]));
    await step(tab, 'routes', 'A direct visit: an address opened in a new tab shows its page', { action: 'In a new tab of the same session, open ' + visits.map(v => v[0]).join(', ') + ' in turn.', expected: 'Each address shows its own page; the last, a search for “Quill”, lists the places found.', observed: opened.join(' · ') + ' · ' + await said(tab.locator('.collection section[aria-label="Places found"]')), state: { 'places.search': '“Quill”: ' + (await mcp('places.search', { query: 'Quill', limit: 20 })).places.map(p => p.id).join(', ') }, check: 'an address opened directly shows its page: an alert, a place\'s table, the watches, the notices, the settings, a search' });
    await tab.close();
    await page.evaluate(() => window.scrollTo(0, 0));

    // ---- watches ----------------------------------------------------------------------------------------
    await nav('Watches'); await page.locator('.collection table.rs-watchtable').waitFor();
    check('the watches have their own address', await pathIs(page, '/watches'));
    const wl = (await mcp('watches.list', { include_closed: true })).watches, openW = wl.filter(w => OPEN.includes(w.status));
    const endedW = wl.filter(w => !OPEN.includes(w.status)).sort((x, y) => Date.parse(y.start) - Date.parse(x.start)).map(w => w.id);
    const listedEnded = () => page.locator('.collection tr[data-watch-id]').evaluateAll((rows, ids) => rows.map(x => x.dataset.watchId).filter(id => ids.includes(id)), endedW);
    const more = page.getByRole('button', { name: /^Show \d+ more$/ });
    check('ended watches are listed after the open ones, newest first, ten at a time', JSON.stringify(await listedEnded()) === JSON.stringify(endedW.slice(0, 10)) && await more.count() === (endedW.length > 10 ? 1 : 0));
    await step(page, 'watch', 'The watches: open ones first, ended ones newest first and ten at a time', { action: 'Watches.', expected: openW.length + ' open watches, then the ' + endedW.length + ' ended or cancelled ones, newest first: the first ten and Show 10 more.', observed: (await page.locator('.collection tr.rs-grouprow').allInnerTexts()).join(' · ') + ' · ' + await said(page.locator('.collection .rs-more-row')), state: { 'watches.list': wl.length + ' watches: ' + openW.length + ' open, ' + endedW.length + ' ended or cancelled' }, check: 'ended watches are listed after the open ones, newest first, ten at a time' });
    await more.click();
    await page.waitForFunction(k => document.querySelectorAll('.collection tr[data-watch-id]').length === k, openW.length + Math.min(20, endedW.length));
    check('Show more lists the next ten ended watches', JSON.stringify(await listedEnded()) === JSON.stringify(endedW.slice(0, 20)));
    await page.locator('select[aria-label="Watches shown"]').selectOption('open');
    await page.waitForFunction(k => document.querySelectorAll('.collection tr[data-watch-id]').length === k, openW.length);
    check('the filter shows the open watches alone', JSON.stringify(await page.locator('.collection tr[data-watch-id]').evaluateAll(rows => rows.map(x => x.dataset.watchId).sort())) === JSON.stringify(openW.map(w => w.id).sort()));
    await step(page, 'watch', 'Filtered to the open watches', { action: 'Show 10 more; then Watches shown: Open.', expected: 'Show 10 more added the next ten ended watches; the filter leaves the ' + openW.length + ' open watches.', observed: await said(page.locator('.collection table.rs-watchtable')), state: { 'watches.list': openW.map(w => w.id + ' ' + w.status).join(', ') }, check: 'the filter shows the open watches alone' });
    await page.locator('select[aria-label="Watches shown"]').selectOption('');
    await page.waitForFunction(() => !!document.querySelector('.collection tr[data-watch-id]') && document.querySelector('select[aria-label="Watches shown"]').value === '');
    await openPlace(WREN);
    const watchCount = async () => (await data()).watches.length;
    let before = await watchCount();
    await page.getByRole('button', { name: 'New watch here', exact: true }).click();
    await dialog.locator('[data-field=label]').fill('GUI hike');
    await dialog.locator('[data-field=start]').fill('2026-11-22T09:00');
    await dialog.locator('[data-field=end]').fill('2026-11-22T12:00');
    await dialog.locator('[data-condition-row] [data-field="condition.value"]').first().fill('35');
    await dialog.getByRole('button', { name: 'Add condition', exact: true }).click();
    await step(page, 'watch', 'A new watch, filled in before sending', { action: 'Wren Lake: New watch here; label “GUI hike”, Sunday 22 November 09:00–12:00 (the place\'s time), chance of rain at least 35 %, Add condition (chance of thunder).', expected: 'The form holds the window in the place\'s own time and two conditions; nothing is written yet.', observed: await dialog.locator('[data-field=start]').inputValue() + ' → ' + await dialog.locator('[data-field=end]').inputValue() + ' · ' + (await dialog.locator('[data-condition-row]').count()) + ' conditions', state: { 'watches.list': before + ' watches' } });
    await submit();
    let created = (await data()).watches.at(-1);
    equal('a watch made in the browser is the App\'s record, with the typed local times', [await watchCount(), created.label, created.place_id, created.start, created.end, created.conditions],
      [before + 1, 'GUI hike', WREN, at('2026-11-22', '09:00'), at('2026-11-22', '12:00'), [{ variable: 'pop', op: 'gte', value: 35, unit: '%' }, { variable: 'thunder_prob', op: 'gte', value: 20, unit: '%' }]]);
    await watchPage(created.id).waitFor();
    check('the new watch opens on its own page with its evaluation', (await page.locator('.detail').innerText()).includes('Latest evaluation') && await pathIs(page, '/watches/' + created.id));
    check('the watch page names no record IDs', !(await watchPage(created.id).innerText()).includes(created.id));
    await step(page, 'watch', 'Sent: the watch opens with its first evaluation', { action: 'Send.', expected: 'rainshadow.watches.create writes the watch with the typed local times; its page, /watches/' + created.id + ', shows the latest evaluation and the place on the map.', observed: await head(watchPage(created.id)), state: { 'watches.list': created.id + ' “' + created.label + '” ' + created.start + ' → ' + created.end + ', status ' + (await mcp('watches.list', {})).watches.find(w => w.id === created.id).status, receipt: receipt('rainshadow.watches.create'), version: await version() }, check: 'the new watch opens on its own page with its evaluation' });
    await page.reload(); await watchPage(created.id).waitFor(); await ready();
    check('a reload keeps the committed watch, on the same page', await pathIs(page, '/watches/' + created.id) && (await head(watchPage(created.id))).includes('GUI hike'));
    await step(page, 'watch', 'After a reload: the same watch, read back from the App', { action: 'Reload the page.', expected: 'The same page, /watches/' + created.id + ', with the watch read back from the App.', observed: await head(watchPage(created.id)), state: { 'watches.list': created.id + ' present' }, check: 'a reload keeps the committed watch, on the same page' });
    await page.getByRole('button', { name: 'Edit watch', exact: true }).click();
    await dialog.locator('[data-field=end]').fill('2026-11-22T13:00');
    await submit();
    equal('an edit sends only the edited field', Object.keys(lastCall('rainshadow.watches.update').arguments.patch), ['end']);
    created = (await data()).watches.find(w => w.id === created.id);
    equal('the edit changes the same record', [created.end, created.label], [at('2026-11-22', '13:00'), 'GUI hike']);
    await watchPage(created.id).waitFor();
    await step(page, 'watch', 'Edited: only the end time', { action: 'Edit watch, end 13:00, Save.', expected: 'rainshadow.watches.update sends only the end; the same record now ends at 13:00.', observed: await head(watchPage(created.id)), state: { 'watches.list': created.id + ' ends ' + created.end, receipt: receipt('rainshadow.watches.update'), version: await version() }, check: 'an edit sends only the edited field' });

    // The form reads the watch and its version before it opens; the other session's change comes after that.
    await page.getByRole('button', { name: 'Edit watch', exact: true }).click();
    await dialog.waitFor();
    await mcp('watches.update', { id: created.id, patch: { label: 'Changed elsewhere' }, expected_version: (await snap()).version, request_id: 'outside-edit' });
    await dialog.locator('[data-field=label]').fill('Stale label');
    await dialog.locator('button[type=submit]').click();
    const staleText = await alertOf('stale_version');
    equal('a stale form shows the conflict and the concurrent change stands', (await data()).watches.find(w => w.id === created.id).label, 'Changed elsewhere');
    await step(page, 'watch', 'A form that went stale: the conflict is shown and the other change stands', { action: 'Edit watch; meanwhile another session renames it through MCP (request outside-edit); type “Stale label” and Save.', expected: 'The App answers stale_version and the form says so; the label stays “Changed elsewhere”.', observed: staleText, state: { 'watches.list': created.id + ' “' + (await data()).watches.find(w => w.id === created.id).label + '”', receipt: 'request outside-edit (the other session)', version: await version() }, check: 'a stale form shows the conflict and the concurrent change stands' });
    await cancel();

    let dropped = false;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (!dropped && body.name === 'rainshadow.watches.create' && body.arguments.label === 'Lost response') { dropped = true; await route.fetch(); await route.abort('failed'); }
      else await route.continue();
    });
    await nav('Watches');
    await page.getByRole('button', { name: 'New watch', exact: true }).click();
    await dialog.locator('[data-field=label]').fill('Lost response');
    await dialog.locator('[data-field=start]').fill('2026-11-23T09:00'); await dialog.locator('[data-field=end]').fill('2026-11-23T11:00');
    await dialog.locator('button[type=submit]').click();
    const lost = await alertOf('request_failed');
    await step(page, 'watch', 'The response is lost: the form says so and keeps its input', { action: 'Watches: New watch “Lost response”, Monday 09:00–11:00, send. The test drops the response after the App has committed it.', expected: 'The form reports the failure and offers to send again with the same request ID.', observed: lost, state: { 'watches.list': '“Lost response”: ' + (await data()).watches.filter(w => w.label === 'Lost response').length } });
    await submit();
    await page.unroute('**/api/call');
    equal('a retry after a lost response has one effect', (await data()).watches.filter(w => w.label === 'Lost response').length, 1);
    await step(page, 'watch', 'Sent again: still one watch', { action: 'Send again.', expected: 'The retry is the same write with the same request ID: one watch.', observed: await said(page.locator('#status')), state: { 'watches.list': '“Lost response”: ' + (await data()).watches.filter(w => w.label === 'Lost response').length, receipt: receipt('rainshadow.watches.create'), version: await version() }, check: 'a retry after a lost response has one effect' });

    before = await snap();
    await nav('Watches');
    await page.getByRole('button', { name: 'New watch', exact: true }).click();
    await dialog.locator('[data-field=start]').fill('2026-11-23T12:00'); await dialog.locator('[data-field=end]').fill('2026-11-23T10:00');
    await dialog.locator('button[type=submit]').click();
    const why = await alertOf('invalid_window');
    check('an invalid window is refused visibly and writes nothing', why.length > 0 && (await snap()).version.revision === before.version.revision);
    await step(page, 'watch', 'A window that ends before it starts is refused', { action: 'New watch, Monday 12:00 → 10:00, send.', expected: 'The App answers invalid_window and the form says why; nothing is written.', observed: why, state: { version: await version() }, check: 'an invalid window is refused visibly and writes nothing' });
    await cancel();

    await page.locator('.collection tr[data-watch-id="' + created.id + '"] a').click();
    await watchPage(created.id).waitFor();
    await page.getByRole('button', { name: 'Cancel watch', exact: true }).click();
    await dialog.waitFor();
    await step(page, 'watch', 'Cancel asks first', { action: 'Open the watch, Cancel watch.', expected: 'A confirmation names the watch.', observed: await said(dialog), state: { 'watches.list': created.id + ' open' } });
    await submit();
    created = (await data()).watches.find(w => w.id === created.id);
    check('cancelling a watch commits it as cancelled', typeof created.cancelled_at === 'string');
    await nav('Watches');
    await page.locator('.collection tr[data-watch-id="' + created.id + '"] .rs-chip').filter({ hasText: 'Cancelled' }).waitFor();
    await shot('watches');
    await step(page, 'watch', 'Cancelled: kept, and marked as cancelled', { action: 'Confirm with Cancel watch; Watches.', expected: 'rainshadow.watches.cancel commits the cancellation; the watch stays listed as Cancelled.', observed: await said(page.locator('.collection tr[data-watch-id="' + created.id + '"]')), state: { 'watches.list': created.id + ' cancelled at ' + created.cancelled_at, receipt: receipt('rainshadow.watches.cancel'), version: await version() }, check: 'cancelling a watch commits it as cancelled' });

    // ---- alerts ---------------------------------------------------------------------------------------------
    await nav('Alerts');
    check('the alerts have their own address', await pathIs(page, '/alerts'));
    const alertsMap = page.locator('.collection section[aria-label="Hazard map"]');
    check('the alerts list has the hazard map of the regions, each zone of a product in effect tinted in its colour, and a legend',
      await alertsMap.locator('.rs-zone[data-alert-id="al-0004"][data-zone="z-marrow"]').count() === 1 && (await alertsMap.locator('.rs-legend-list').innerText()).includes('Coastal Flood Advisory')
      && await page.locator('.collection table.rs-products tr[data-alert-id="al-0004"]').count() === 1);
    await step(page, 'alert', 'Watches, warnings and advisories for the saved places: the hazard map, then the products', { action: 'Alerts.', expected: 'The hazard map of both regions with the zones of the products in effect tinted in their colours and a legend; then the products, those in effect or coming up first.', observed: await said(page.locator('.collection .rs-intro')) + ' · ' + await said(alertsMap.locator('.rs-legend-list')) + ' · ' + (await page.locator('.collection tr.rs-grouprow').allInnerTexts()).join(' · '), state: { 'alerts.list': (await mcp('alerts.list', { id: MARROW, include_closed: true })).alerts.map(a => a.id + ' ' + a.status).join(', ') + ' (Marrowby)' }, check: 'the alerts list has the hazard map of the regions, each zone of a product in effect tinted in its colour, and a legend' });
    const otherPages = page.locator('.collection nav[aria-label="Other pages"]');
    equal('the alerts list ends with the other pages as pictures, the list of places first', await otherPages.locator('figure > a').evaluateAll(n => n.map(a => a.getAttribute('href'))), ['/', ...hourlyOf(listed[0].id), '/watches', '/notices']);
    await otherPages.getByRole('link', { name: 'Your places', exact: true }).click();
    await page.locator('.collection li[data-place-id]').first().waitFor();
    check('a picture opens its page: Your places, at its address', await pathIs(page, '/'));
    await nav('Alerts'); await page.locator('.collection tr[data-alert-id="al-0004"]').waitFor();
    await page.locator('.collection tr[data-alert-id="al-0004"] a').click();
    await alertPage('al-0004').waitFor();
    check('an alert has its own address', await pathIs(page, '/alerts/al-0004'));
    const thread = (await mcp('alerts.get', { id: 'al-0004' })).alert;
    equal('the alert thread is shown message by message', await page.locator('.detail [data-message-id]').evaluateAll(n => n.map(x => x.dataset.messageId)), thread.messages.map(m => m.message_id).reverse());
    const applies = await alertPage('al-0004').locator('section[aria-label="Where it applies"]').innerText(), alertText = await alertPage('al-0004').innerText();
    check('an alert says where it applies: its zones on a map, the places in them by name, saved ones marked, no zone codes', thread.affected_places.every(p => applies.includes(p.name)) && thread.affected_places.filter(p => p.saved).every(p => applies.includes((p.label || p.name)) && applies.includes('saved'))
      && !thread.zone_ids.some(z => alertText.includes(z)) && await alertPage('al-0004').locator('section[aria-label="Where it applies"] .rs-zone[data-zone="z-marrow"]').count() === 1);
    const product = (await alertPage('al-0004').locator('pre.rs-product-text').first().innerText());
    check('each message is printed as a weather product: the event, the issuer and time, the zones, what, where and when, the actions', product.startsWith(thread.messages[0].event.toUpperCase())
      && ['* WHAT...', '* WHERE...', '* WHEN...', 'PRECAUTIONARY/PREPAREDNESS ACTIONS...', '$$', thread.source.name].every(x => product.includes(x)));
    await step(page, 'alert', 'The coastal flood advisory for Marrowby: the product, where it applies, Acknowledge', { action: 'Open the Coastal Flood Advisory.', expected: 'Its own page, /alerts/al-0004: the message printed as a product (what, where, when, the actions), its zone tinted on the map with the places in it, and an Acknowledge control.', observed: await head(alertPage('al-0004')) + ' · ' + await dd(alertPage('al-0004'), 'Acknowledged'), state: { 'alerts.get': 'al-0004 ' + thread.status + ', ' + thread.message_count + ' message, latest ' + thread.latest_message_id + ', acknowledged ' + thread.acknowledged }, check: 'an alert says where it applies: its zones on a map, the places in them by name, saved ones marked, no zone codes' });
    // The forecaster extends the advisory while the page is open: acknowledging the message on the page is refused.
    const apply = async event => { const r = await infra.call('env.apply_event', { expected_version: (await snap()).version, event }); assert.equal(r.status, 'committed', JSON.stringify(r)); };
    const m1 = thread.messages[0];
    await apply({ event_id: 'web-alert-update', at: at('2026-11-20', '20:05'), operation: 'rainshadow.alert.updated', payload: { alert_id: 'al-0004', message: { message_id: 'al-0004-m2', type: 'update', sent_at: at('2026-11-20', '20:05'),
      event: m1.event, severity: m1.severity, urgency: m1.urgency, certainty: m1.certainty, onset: m1.onset, ends: '2026-11-21T08:00:00-08:00',
      headline: 'Coastal Flood Advisory extended until 8 AM Saturday', description: 'The morning high tide may bring water onto Harbor Road again. The advisory now runs until 8 AM.', instruction: m1.instruction || 'Avoid Harbor Road at high tide.' } } });
    const acksBefore = (await data()).acknowledgements.length;
    await alertPage('al-0004').getByRole('button', { name: 'Acknowledge', exact: true }).click();
    await page.locator('#status[data-error="true"]').waitFor();
    check('acknowledging while a newer message is unread is refused and writes nothing', (await said(page.locator('#status'))).includes('newer message') && (await data()).acknowledgements.length === acksBefore);
    await step(page, 'alert', 'An update arrives while the page is open: acknowledging is refused', { action: 'Infra applies rainshadow.alert.updated (event web-alert-update, message al-0004-m2); without reloading, Acknowledge.', expected: 'The page reads the thread again, finds a newer message and refuses; no acknowledgement is written.', observed: await said(page.locator('#status')), state: { 'alerts.get': 'al-0004 latest ' + (await mcp('alerts.get', { id: 'al-0004' })).alert.latest_message_id, 'env.event_status': 'web-alert-update ' + (await infra.call('env.event_status', { event_id: 'web-alert-update' })).receipt.status, acknowledgements: acksBefore + ' (unchanged)' }, check: 'acknowledging while a newer message is unread is refused and writes nothing' });
    await page.reload(); await ready();
    await alertPage('al-0004').locator('[data-message-id="al-0004-m2"]').waitFor();
    check('after a reload the thread shows the update first', (await page.locator('.detail [data-message-id]').evaluateAll(n => n.map(x => x.dataset.messageId))).join() === 'al-0004-m2,al-0004-m1');
    await step(page, 'alert', 'After a reload: the update is first in the thread', { action: 'Reload the page.', expected: 'The same alert page with two messages, newest first; the advisory now ends at 8 AM; Acknowledge is offered again.', observed: await head(alertPage('al-0004')) + ' · ' + await dd(alertPage('al-0004'), 'In effect'), state: { 'alerts.get': 'al-0004 messages al-0004-m1, al-0004-m2' }, check: 'after a reload the thread shows the update first' });
    await alertPage('al-0004').getByRole('button', { name: 'Acknowledge', exact: true }).click();
    await page.locator('#status').filter({ hasText: 'Alert acknowledged.' }).waitFor();
    const ack = (await data()).acknowledgements.at(-1);
    equal('acknowledging records the latest message', [ack.alert_id, ack.message_id], ['al-0004', 'al-0004-m2']);
    await alertPage('al-0004').waitFor();
    check('the acknowledged alert no longer offers the control', await page.getByRole('button', { name: 'Acknowledge', exact: true }).count() === 0);
    await shot('alerts');
    await step(page, 'alert', 'Acknowledged: the App records the message that was read', { action: 'Acknowledge.', expected: 'rainshadow.alerts.acknowledge records al-0004-m2; the control is replaced by Acknowledged.', observed: await head(alertPage('al-0004')) + ' · ' + await dd(alertPage('al-0004'), 'Acknowledged'), state: { acknowledgements: ack.alert_id + ' ' + ack.message_id + ' at ' + ack.acknowledged_at, receipt: receipt('rainshadow.alerts.acknowledge'), version: await version() }, check: 'acknowledging records the latest message' });
    await apply({ event_id: 'web-alert-cancel', at: at('2026-11-20', '20:25'), operation: 'rainshadow.alert.cancelled', payload: { alert_id: 'al-0004', message: { message_id: 'al-0004-m3', type: 'cancel', sent_at: at('2026-11-20', '20:25'),
      headline: 'Coastal Flood Advisory cancelled', description: 'The evening tide peaked below flood stage. The advisory is cancelled.' } } });
    await page.reload(); await ready();
    await alertPage('al-0004').locator('[data-message-id="al-0004-m3"]').waitFor();
    const gone = (await mcp('alerts.get', { id: 'al-0004' })).alert;
    check('after a reload a cancelled alert says so and keeps its acknowledgement', gone.status === 'cancelled' && (await head(alertPage('al-0004'))).includes('Cancelled') && gone.acknowledgements.some(x => x.message_id === 'al-0004-m2') && (await dd(alertPage('al-0004'), 'Acknowledged')).includes('Message 2 of 3'));
    const goneHead = await head(alertPage('al-0004')) + ' · ' + await dd(alertPage('al-0004'), 'Acknowledged');
    await page.goBack(); await page.locator('.collection table.rs-products').waitFor(); await ready();
    check('Back from the alert returns to the list, where the cancelled alert is listed under Ended or cancelled', await pathIs(page, '/alerts')
      && await page.locator('.collection table.rs-products tr').evaluateAll(rows => { const i = rows.findIndex(r => r.dataset.alertId === 'al-0004'), g = rows.slice(0, i).reverse().find(r => r.classList.contains('rs-grouprow')); return !!g && g.textContent.includes('Ended or cancelled'); }));
    await step(page, 'alert', 'The forecaster cancels it: the alert closes and keeps its record', { action: 'Infra applies rainshadow.alert.cancelled (event web-alert-cancel); reload; then Back.', expected: 'The alert is Cancelled with three messages and the acknowledgement of al-0004-m2; Back returns to the list, where it is listed under Ended or cancelled.', observed: goneHead + ' · ' + await said(page.locator('.collection tr[data-alert-id="al-0004"]')), state: { 'alerts.get': 'al-0004 ' + gone.status + ', ' + gone.message_count + ' messages', 'env.event_status': 'web-alert-cancel ' + (await infra.call('env.event_status', { event_id: 'web-alert-cancel' })).receipt.status, version: await version() }, check: 'after a reload a cancelled alert says so and keeps its acknowledgement' });

    // ---- places -------------------------------------------------------------------------------------------------
    await openPlace(MARROW);
    await page.getByRole('button', { name: 'Pause alerts', exact: true }).click();
    await page.locator('#status').filter({ hasText: 'Alerts paused for this place.' }).waitFor();
    equal('pausing alerts sends only the paused flag', lastCall('rainshadow.places.update').arguments.patch, { alert_rule: { paused: true } });
    check('the place is paused in the App', (await data()).saved_places.find(p => p.place_id === MARROW).alert_rule.paused === true);
    await placePage(MARROW).waitFor();
    await step(page, 'place', 'Alerts paused for Marrowby', { action: 'Your places: open Marrowby, Pause alerts.', expected: 'rainshadow.places.update sends only the paused flag.', observed: await said(page.locator('#status')) + ' · ' + await head(placePage(MARROW)), state: { 'places.list': MARROW + ' alert rule paused', receipt: receipt('rainshadow.places.update'), version: await version() }, check: 'the place is paused in the App' });
    await placePage(MARROW).getByRole('button', { name: 'Resume alerts', exact: true }).click();
    await page.locator('#status').filter({ hasText: 'Alerts resumed for this place.' }).waitFor();
    await placePage(MARROW).getByRole('button', { name: 'Edit place', exact: true }).click();
    await dialog.locator('[data-field=label]').fill('Mom and Dad');
    await submit();
    equal('editing a place sends only the label', lastCall('rainshadow.places.update').arguments.patch, { label: 'Mom and Dad' });
    equal('the place keeps its rule and gets the new label', [(await data()).saved_places.find(p => p.place_id === MARROW).label, (await data()).saved_places.find(p => p.place_id === MARROW).alert_rule.paused], ['Mom and Dad', false]);
    await placePage(MARROW).waitFor();
    await step(page, 'place', 'Resumed, then renamed: the rule stays', { action: 'Resume alerts; Edit place, label “Mom and Dad”, Save.', expected: 'rainshadow.places.update sends only the label; the alert rule is active again.', observed: await head(placePage(MARROW)), state: { 'places.list': MARROW + ' “Mom and Dad”, alert rule paused false', receipt: receipt('rainshadow.places.update'), version: await version() }, check: 'the place keeps its rule and gets the new label' });

    // Finding a place, as the forecast site finds one: a name in the box at the top left, then Go.
    const find = async q => { await page.locator('.collection form.rs-find input').fill(q); await page.locator('.collection form.rs-find').getByRole('button', { name: 'Go', exact: true }).click(); await page.locator('.collection section[aria-label="Places found"][data-loaded="true"]').waitFor(); await ready(); };
    await nav('Places'); await find('Nowhereville');
    const nothing = page.locator('.collection .rs-notfound');
    check('a place search that finds nothing says so, at its own address', (await nothing.innerText()).includes('“Nowhereville” was not found') && await page.locator('.collection [data-result-id]').count() === 0 && await addressIs(page, '/search?q=Nowhereville'));
    await step(page, 'place', 'A search that finds no place says so', { action: 'Your places: Local forecast by place name, “Nowhereville”, Go.', expected: 'rainshadow.places.search finds no place; the page, /search?q=Nowhereville, says so and nothing is saved.', observed: await said(nothing), state: { 'places.search': '“Nowhereville”: ' + (await mcp('places.search', { query: 'Nowhereville', limit: 10 })).places.length + ' places', 'places.list': (await data()).saved_places.length + ' saved places' }, check: 'a place search that finds nothing says so, at its own address' });
    await find('Quill');
    const found = (await mcp('places.search', { query: 'Quill', limit: 20 })).places;
    equal('a place search lists the places found, each with its region and zones, saved ones named', await page.locator('.collection [data-result-id]').evaluateAll(n => n.map(x => x.dataset.resultId)), found.map(p => p.id));
    await step(page, 'place', 'A search for “Quill”: the places found, saved ones named', { action: 'Local forecast by place name, “Quill”, Go.', expected: 'The ' + found.length + ' places found with their region, time zone and forecast zones; Wren Lake and Cinderhorn Pass are already saved, Quillmere can be saved.', observed: await said(page.locator('.collection section[aria-label="Places found"]')), state: { 'places.search': '“Quill”: ' + found.map(p => p.id + (p.saved ? ' (saved)' : '')).join(', ') }, check: 'a place search lists the places found, each with its region and zones, saved ones named' });
    await page.locator('.collection [data-result-id="pl-quillmere"] a[data-place-link]').click();
    await placePage('pl-quillmere').waitFor();
    check('a place found by search opens on its point forecast before it is saved', await page.locator('.detail article.rs-place[data-unsaved][data-place-id="pl-quillmere"]').count() === 1
      && await pathIs(page, '/places/pl-quillmere') && await placePage('pl-quillmere').getByRole('button', { name: 'Save this place', exact: true }).count() === 1);
    await step(page, 'place', 'Quillmere before it is saved: its point forecast, with Save this place', { action: 'Open Quillmere from the results.', expected: 'Quillmere\'s point forecast at /places/pl-quillmere, marked as not one of the saved places, with Save this place.', observed: await head(placePage('pl-quillmere')), state: { 'places.list': (await data()).saved_places.map(p => p.place_id).join(', ') }, check: 'a place found by search opens on its point forecast before it is saved' });
    await placePage('pl-quillmere').getByRole('button', { name: 'Save this place', exact: true }).click();
    await dialog.locator('[data-result-id="pl-quillmere"] input:checked').waitFor();
    await dialog.locator('[data-field=label]').fill('Workshop');
    await step(page, 'place', 'Save this place: the place chosen, a label', { action: 'Save this place; label “Workshop”.', expected: 'The form opens with Quillmere chosen; nothing is saved yet.', observed: await said(dialog.locator('[data-result-id="pl-quillmere"]')) + ' · results: ' + await dialog.locator('[data-result-id]').count(), state: { 'places.list': (await data()).saved_places.length + ' saved places' } });
    await submit();
    const saved = (await data()).saved_places.find(p => p.place_id === 'pl-quillmere');
    check('a place found by search is saved with its label', saved && saved.label === 'Workshop');
    await placePage('pl-quillmere').waitFor();
    equal('the new place is listed last, as saved', await page.locator('.detail section[aria-label="Your places"] [data-place-link]').evaluateAll(n => n.map(x => x.dataset.placeLink).at(-1)), 'pl-quillmere');
    await step(page, 'place', 'Saved: listed last, with its forecast', { action: 'Save.', expected: 'rainshadow.places.save stores Quillmere as “Workshop”; it is listed last and its page now offers the actions of a saved place.', observed: await head(placePage('pl-quillmere')), state: { 'places.list': 'pl-quillmere “' + saved.label + '”', receipt: receipt('rainshadow.places.save'), version: await version() }, check: 'a place found by search is saved with its label' });

    await openPlace(WREN);
    await placePage(WREN).getByRole('button', { name: 'Remove place', exact: true }).click();
    await dialog.locator('button[type=submit]').click();
    const inUse = await alertOf('place_in_use');
    check('a place with an open watch is not removed, and the refusal is visible', (await data()).saved_places.some(p => p.place_id === WREN));
    await step(page, 'place', 'A place with an open watch is not removed', { action: 'Open Wren Lake, Remove place, confirm.', expected: 'The App answers place_in_use and the form names the open watch; the place stays.', observed: inUse, state: { 'places.list': WREN + ' still saved', version: await version() }, check: 'a place with an open watch is not removed, and the refusal is visible' });
    await cancel();
    await openPlace('pl-quillmere');
    await placePage('pl-quillmere').getByRole('button', { name: 'Remove place', exact: true }).click();
    await dialog.waitFor();
    await step(page, 'place', 'Removing Quillmere asks first', { action: 'Open Quillmere, Remove place.', expected: 'A confirmation names the place.', observed: await said(dialog), state: { 'places.list': 'pl-quillmere still saved' } });
    await submit();
    check('removing a place takes it out of the saved places', !(await data()).saved_places.some(p => p.place_id === 'pl-quillmere'));
    await step(page, 'place', 'Removed', { action: 'Confirm with Remove place.', expected: 'rainshadow.places.remove deletes the saved place; the list of places opens.', observed: await said(page.locator('#status')), state: { 'places.list': (await data()).saved_places.map(p => p.place_id).join(', '), receipt: receipt('rainshadow.places.remove'), version: await version() }, check: 'removing a place takes it out of the saved places' });

    // ---- notices and settings ----------------------------------------------------------------------------------
    await nav('Notices');
    await page.locator('.collection tr[data-notice-id]').first().waitFor();
    equal('notices are listed newest first, as the App lists them', await page.locator('.collection tr[data-notice-id]').first().getAttribute('data-notice-id'), (await mcp('notices.list', { limit: 1 })).notices[0].id);
    await page.locator('select[aria-label="Notice kind"]').selectOption('watch.triggered');
    await page.waitForFunction(() => [...document.querySelectorAll('.collection tr[data-notice-id]')].every(n => n.textContent.includes('Watch triggered')));
    equal('the kind filter is the App\'s filter', await page.locator('.collection tr[data-notice-id]').evaluateAll(n => n.map(x => x.dataset.noticeId)), (await mcp('notices.list', { kind: 'watch.triggered', limit: 50 })).notices.map(n => n.id));
    await page.locator('select[aria-label="Notice kind"]').selectOption('');
    await page.waitForFunction(id => document.querySelector('.collection tr[data-notice-id]')?.dataset.noticeId === id, (await mcp('notices.list', { limit: 1 })).notices[0].id);
    const firstNotice = (await mcp('notices.list', { limit: 1 })).notices[0];
    await page.locator('.collection tr[data-notice-id="' + firstNotice.id + '"] a').click();
    await page.locator('.detail article[data-notice-id="' + firstNotice.id + '"]').waitFor();
    check('a notice opens on its own page, with its text as sent', await pathIs(page, '/notices/' + firstNotice.id) && (await page.locator('.detail article[data-notice-id="' + firstNotice.id + '"] pre').innerText()).startsWith(firstNotice.title));
    await nav('Notices');
    await shot('notices');

    await nav('Settings');
    await page.locator('.detail article[data-settings][data-loaded="true"]').waitFor();
    check('the settings have their own address', await pathIs(page, '/settings'));
    await page.locator('select[data-field=units]').selectOption('us');
    await page.getByRole('button', { name: 'Save settings', exact: true }).click();
    await page.locator('#status').filter({ hasText: 'Settings saved.' }).waitFor();
    equal('settings send only what changed', lastCall('rainshadow.preferences.update').arguments.patch, { units: 'us' });
    check('the App now uses US units', (await data()).preferences.units === 'us');
    await shot('settings');
    await step(page, 'settings', 'Saved: US units', { action: 'Settings: Units, US; Save settings.', expected: 'rainshadow.preferences.update sends only the units.', observed: await said(page.locator('#status')), state: { 'preferences.get': 'units ' + (await data()).preferences.units, receipt: receipt('rainshadow.preferences.update'), version: await version() }, check: 'the App now uses US units' });
    await openPlace(WREN);
    await placePage(WREN).getByRole('link', { name: 'Tabular forecast', exact: true }).first().click(); await tablePage.waitFor();
    const unitRows = await tablePage.locator('table.rs-tabular').first().locator('th[data-k]').allTextContents();
    check('the pages show the units the App returns', unitRows.some(t => t.includes('°F')) && unitRows.some(t => t.includes('mph')) && unitRows.some(t => t.includes('(in)')) && (await placePage(WREN).count()) === 0);
    await step(page, 'settings', 'The forecast pages follow: °F, mph, in', { action: 'Your places: open Wren Lake; Tabular forecast.', expected: 'The hours are shown in the units the App now returns.', observed: unitRows.join(' · '), state: { 'forecast.hourly': 'units ' + JSON.stringify((await mcp('forecast.hourly', { id: WREN })).units) }, check: 'the pages show the units the App returns' });

    // ---- independent changes: events and the clock, through Infra only -------------------------------------------
    const scenario = JSON.parse(fs.readFileSync(path.join(appDir, 'examples/scenario.json'), 'utf8'));
    await apply(scenario);
    await tablePage.getByRole('link', { name: '7-day forecast for Saturday hike', exact: true }).click(); await placePage(WREN).waitFor();
    await page.reload(); await ready();
    await page.waitForFunction(id => document.querySelector('.detail [data-issuance]')?.dataset.issuanceId === id, scenario.payload.issuance_id);
    checks.push('after a reload the page shows an issuance that arrived as a scenario event');
    await step(page, 'forecast', 'A new issuance arrives: after a reload the page shows it', { action: 'Infra applies rainshadow.forecast.issued (examples/scenario.json, ' + scenario.payload.issuance_id + '); reload Wren Lake\'s page.', expected: 'Wren Lake shows ' + scenario.payload.issuance_id + ', issued ' + scenario.payload.issued_at + '.', observed: await said(issuedLine(WREN)), state: { 'env.event_status': scenario.event_id + ' ' + (await infra.call('env.event_status', { event_id: scenario.event_id })).receipt.status, 'forecast.issuances': 'latest ' + (await mcp('forecast.issuances', { id: WREN, limit: 1 })).issuances[0].id }, check: 'after a reload the page shows an issuance that arrived as a scenario event' });
    const hostile = '<img src=x onerror="window.injected=true">';
    await apply({ event_id: 'web-hostile', at: at('2026-11-20', '20:40'), operation: 'rainshadow.alert.issued', payload: { alert_id: 'al-web-1', source_id: 'src-pfo', category: 'flood', zone_ids: ['z-wren'],
      message: { message_id: 'al-web-1-m1', type: 'alert', sent_at: at('2026-11-20', '20:40'), event: 'Flood Watch', severity: 'moderate', urgency: 'future', certainty: 'possible',
        onset: at('2026-11-21', '12:00'), ends: at('2026-11-21', '21:00'), headline: 'Flood Watch ' + hostile, description: 'Creeks may rise. ' + hostile, instruction: 'Stay off low crossings.' } } });
    await page.reload(); await ready();
    await nav('Alerts');
    await page.locator('.collection tr[data-alert-id="al-web-1"] a').click();
    await page.locator('.detail article[data-alert-id="al-web-1"][data-loaded="true"]').waitFor();
    check('untrusted text is shown as text and never executed', (await page.locator('.detail').innerText()).replace(/\s+/g, ' ').includes(hostile) && !(await page.evaluate(() => window.injected))
      && await page.locator('.detail img[src="x"], .detail [onerror]').count() === 0);
    await apply({ ...scenario, event_id: 'web-late', operation: 'rainshadow.forecast.issued', at: at('2026-11-20', '20:50'), payload: { ...scenario.payload, issuance_id: 'iss-pfo-wren-web-late', issued_at: at('2026-11-20', '19:30') } });
    await openPlace(WREN);
    equal('a late arrival with an older issue time does not replace the latest on the page', await issuedLine(WREN).getAttribute('data-issuance-id'), scenario.payload.issuance_id);
    const both = (await mcp('forecast.issuances', { id: WREN, limit: 3 })).issuances;
    await step(page, 'forecast', 'A late arrival with an older issue time does not replace the latest', { action: 'Infra applies rainshadow.forecast.issued (event web-late: iss-pfo-wren-web-late, issued 19:30, received 20:50); open Wren Lake.', expected: 'The page keeps ' + scenario.payload.issuance_id + ' (issued 20:30); the late one is listed as an earlier issuance.', observed: await said(issuedLine(WREN)), state: { 'forecast.issuances': both.map(i => i.id + (i.is_latest ? ' (latest)' : '') + ' issued ' + i.issued_at).join('; ') }, check: 'a late arrival with an older issue time does not replace the latest on the page' });
    const advanced = await infra.call('env.advance_time', { request_id: 'web-clock', expected_version: (await snap()).version, virtual_now: at('2026-11-21', '19:00') });
    assert.ok(['committed', 'ok'].includes(advanced.status), JSON.stringify(advanced));
    await page.reload(); await ready();
    await nav('Watches');
    const hike = (await data()).watches.find(w => w.label === 'Saturday hike');
    await page.locator('.collection tr[data-watch-id="' + hike.id + '"] .rs-chip').filter({ hasText: 'Ended' }).waitFor();
    checks.push('after a clock move by Infra alone, a watch whose window is over reads ended');
    await page.locator('.collection tr[data-watch-id="' + hike.id + '"] a').click(); await watchPage(hike.id).waitFor();
    await step(page, 'watch', 'The clock moves past the hike: the watch reads Ended', { action: 'Infra moves the clock to Saturday 21 November 19:00 (env.advance_time, request web-clock); reload; Watches; open “Saturday hike”.', expected: 'The watch whose window is over reads Ended; nothing else wrote to it.', observed: await head(watchPage(hike.id)), state: { 'watches.list': hike.id + ' ' + (await mcp('watches.get', { id: hike.id })).watch.status + ', window ' + hike.start + ' → ' + hike.end }, check: 'after a clock move by Infra alone, a watch whose window is over reads ended' });

    const denied = await page.evaluate(async () => { const { csrf } = await (await fetch('/session')).json(); return (await fetch('/api/call', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf }, body: JSON.stringify({ name: 'env.snapshot', arguments: {} }) })).status; });
    equal('a management request from the business session is denied', denied, 403);
    await page.setViewportSize({ width: 390, height: 844 });
    check('on a phone the sections fold under a menu button', await page.locator('.rs-menu').isVisible() && !(await page.locator('.sidebar nav').isVisible()));
    await page.locator('.rs-menu').click();
    const menuItems = await page.locator('.sidebar nav button').evaluateAll(n => n.map(b => { const r = b.getBoundingClientRect(); return { text: b.textContent.replace(/\s+/g, ' ').trim(), whole: r.left >= 0 && r.right <= innerWidth && b.scrollWidth <= b.clientWidth + 1 }; }));
    check('the phone menu shows every section whole, Settings included', menuItems.length === 5 && menuItems.every(x => x.whole) && menuItems.some(x => x.text.includes('Settings')));
    await page.locator('.rs-menu').click();
    for (const section of ['Places', 'Alerts', 'Watches', 'Notices', 'Settings']) {
      await nav(section);
      if (section !== 'Settings') {
        check('on a phone a section opens on its list alone: ' + section, await page.locator('.collection').isVisible() && !(await page.locator('.detail').isVisible()));
        check('no horizontal page overflow on a narrow screen: ' + section + ' list', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await page.locator('.collection a.rs-rowlink').first().click(); await ready();
        await page.locator('.detail [data-loaded="true"]').first().waitFor();
        check('on a phone a tap on a row shows that record alone, with a way back: ' + section, !(await page.locator('.collection').isVisible()) && await page.locator('.detail .rs-back').first().isVisible());
      } else await page.locator('.detail [data-loaded="true"]').first().waitFor();
      check('no horizontal page overflow on a narrow screen: ' + section, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    await shot('narrow');
    await page.setViewportSize({ width: 1360, height: 960 });
    equal('no JavaScript errors in the browser', errors, []);
    equal('every file the pages asked for was served: no missing picture, stylesheet or icon', failed, []);
    await context.close();

    // ---- a Task-like policy: only what the scenario profile allows -------------------------------------------------
    restricted = await start({ app: prepared.app, registry: prepared.registry, stateDir, run: 'restricted', profile: 'scenario' });
    restrictedInfra = new Client(prepared.app, 'infra', restricted.run, stateDir, 'rainshadow-web-inspector', { registry: prepared.registry });
    await restrictedInfra.initialize();
    const rdata = async () => (await restrictedInfra.call('env.snapshot')).snapshot.data;
    const rcontext = await browser.newContext({ viewport: { width: 1360, height: 960 }, timezoneId: 'Asia/Tokyo' }), rpage = await rcontext.newPage();
    rpage.setDefaultTimeout(10000); pages.push(rpage);
    const rerrors = [];
    rpage.on('pageerror', e => rerrors.push(e.message));
    await rpage.goto(restricted.accessUrl); await rpage.locator('.collection li[data-place-id]').first().waitFor(); await rpage.locator('#app[aria-busy=false]').waitFor();
    const rplace = id => rpage.locator('.detail article.rs-place[data-place-id="' + id + '"][data-loaded="true"]');
    const ropen = async id => { await rpage.locator('[data-place-link="' + id + '"]:visible').first().click(); await rplace(id).waitFor(); };
    check('controls the policy does not offer are absent', await rpage.getByRole('button', { name: 'Add place', exact: true }).count() === 0);
    await ropen(MARROW);
    check('controls the policy does not offer are absent on a place', await rpage.getByRole('button', { name: 'Add place', exact: true }).count() === 0 && await rpage.getByRole('button', { name: 'Remove place', exact: true }).count() === 0);
    await rplace(MARROW).getByRole('button', { name: 'Pause alerts', exact: true }).click();
    await rpage.locator('#status[data-error="true"]').waitFor();
    check('a write the policy refuses is shown as refused and changes nothing', (await rpage.locator('#status').innerText()).includes('not allowed') && (await rdata()).saved_places.find(p => p.place_id === MARROW).alert_rule.paused === false);
    await step(rpage, 'restricted-policy', 'Under a Task-like policy a refused write says so', { action: 'A second run with the scenario profile: open Marrowby, Pause alerts.', expected: 'The policy allows changes to Wren Lake only: the page says the action is not allowed; nothing is written. Add place and Remove place are not offered.', observed: await said(rpage.locator('#status')), state: { 'places.list': MARROW + ' alert rule paused ' + (await rdata()).saved_places.find(p => p.place_id === MARROW).alert_rule.paused }, check: 'a write the policy refuses is shown as refused and changes nothing' });
    await ropen(WREN);
    await rplace(WREN).getByRole('button', { name: 'Pause alerts', exact: true }).click();
    await rpage.locator('#status').filter({ hasText: 'Alerts paused for this place.' }).waitFor();
    check('the alert rule of the allowed place can be changed', (await rdata()).saved_places.find(p => p.place_id === WREN).alert_rule.paused === true);
    await rplace(WREN).getByRole('button', { name: 'Edit place', exact: true }).click();
    await rpage.locator('dialog.rs-dialog [data-field=label]').fill('Not allowed');
    await rpage.locator('dialog.rs-dialog button[type=submit]').click();
    await rpage.locator('dialog.rs-dialog [role=alert][data-code=permission_denied]').waitFor();
    await step(rpage, 'restricted-policy', 'A change outside the allowed fields is refused', { action: 'Open Wren Lake (pausing its alerts is allowed and was done), Edit place, a new label, send.', expected: 'The App answers permission_denied and the form says so; the label stays.', observed: await said(rpage.locator('dialog.rs-dialog [role=alert]')), state: { 'places.list': WREN + ' “' + (await rdata()).saved_places.find(p => p.place_id === WREN).label + '”, alert rule paused ' + (await rdata()).saved_places.find(p => p.place_id === WREN).alert_rule.paused }, check: 'a label change outside the allowed fields is refused' });
    await rpage.locator('dialog.rs-dialog').getByRole('button', { name: 'Cancel', exact: true }).click();
    await rpage.locator('dialog.rs-dialog').waitFor({ state: 'detached' });
    check('a label change outside the allowed fields is refused', (await rdata()).saved_places.find(p => p.place_id === WREN).label === 'Saturday hike');
    await navOn(rpage, 'Settings'); await rpage.locator('.detail article[data-settings][data-loaded="true"]').waitFor();
    check('settings are read-only when the policy offers no settings write', await rpage.getByRole('button', { name: 'Save settings', exact: true }).count() === 0 && await rpage.locator('select[data-field=units]').isDisabled());
    equal('no JavaScript errors under the restricted policy', rerrors, []);
    await rcontext.close();

    // ---- the full-window evaluation dataset in the same pages --------------------------------------------------------
    full = await start({ app: prepared.app, registry: prepared.registry, stateDir, run: 'full-window', profile: 'sandbox' });
    fullInfra = new Client(prepared.app, 'infra', full.run, stateDir, 'rainshadow-web-dataset', { registry: prepared.registry });
    await fullInfra.initialize();
    const fwDir = path.join(appDir, 'datasets/full-window'), fwClock = JSON.parse(fs.readFileSync(path.join(fwDir, 'clock.json'), 'utf8')).initial_time;
    const fwLoad = await fullInfra.call('env.load_seed', { expected_version: (await fullInfra.call('env.snapshot')).version, data: JSON.parse(fs.readFileSync(path.join(fwDir, 'seed.json'), 'utf8')), virtual_now: fwClock, request_id: 'web-full-window' });
    assert.equal(fwLoad.status, 'ready', JSON.stringify(fwLoad).slice(0, 300));
    const fcontext = await browser.newContext({ viewport: { width: 1360, height: 960 }, timezoneId: 'Asia/Tokyo' }), fpage = await fcontext.newPage();
    fpage.setDefaultTimeout(30000); pages.push(fpage);
    const ferrors = [];
    fpage.on('pageerror', e => ferrors.push(e.message));
    const fready = () => fpage.locator('#app[aria-busy=false]').waitFor();
    const fnav = name => navOn(fpage, name);
    const fmcp = async (name, a = {}) => { const r = await full.client.call('rainshadow.' + name, a); assert.equal(r.status, 'ok', name); return r; };
    const coverage = JSON.parse(fs.readFileSync(path.join(fwDir, 'coverage.json'), 'utf8'));
    await fpage.goto(full.accessUrl); await fpage.locator('.collection li[data-place-id]').first().waitFor(); await fready();
    const firstPlace = (await fmcp('places.list', {})).places[0], fplace = fpage.locator('.detail article.rs-place[data-place-id="' + firstPlace.id + '"][data-loaded="true"]');
    await fpage.locator('.collection [data-place-link="' + firstPlace.id + '"]').click(); await fplace.waitFor();
    const flatest = await fmcp('forecast.daily', { id: firstPlace.id });
    await fpage.waitForFunction(id => document.querySelector('.detail .rs-days')?.dataset.issuanceId === id, flatest.issuance.id);
    checks.push('on the full-window dataset the first place opens on its latest issuance at the dataset clock');
    const fdays = await fplace.locator('.rs-day[data-date]').evaluateAll(n => n.map(x => x.innerText.replace(/\s+/g, ' ').trim()));
    check('the periods of the first place at the dataset clock differ from one another, as a forecast\'s do', fdays.length === periodsOf(flatest.rows).length && new Set(fdays).size === fdays.length && new Set(flatest.rows.map(d => d.headline)).size >= 2);
    await step(fpage, 'full-window', 'Two years of forecasts: the first place opens on its latest issuance at the dataset clock', { action: 'A third run: Infra loads datasets/full-window with env.load_seed at its clock (' + fwClock + '); open the access link; open the first saved place.', expected: 'The first saved place shows its latest issuance, ' + flatest.issuance.id + ', its periods (Tonight, then each day and its night) each with its own weather.', observed: await said(fplace.locator('[data-issuance]')) + ' · ' + fdays.slice(0, 3).join(' | '), state: { 'env.load_seed': fwLoad.status + ', ' + fwLoad.loaded + ' records', 'forecast.daily': firstPlace.id + ': ' + flatest.issuance.id + ', issued ' + flatest.issuance.issued_at + ': ' + flatest.rows.map(d => d.date + ' ' + d.headline).join(', ') }, check: 'the periods of the first place at the dataset clock differ from one another, as a forecast\'s do' });
    await fnav('Alerts');
    let storm = null;
    for (const p of (await fmcp('places.list', {})).places) { storm = (await fmcp('alerts.list', { id: p.id })).alerts.find(a => a.status === 'active'); if (storm) break; }
    const fstorm = fpage.locator('.detail article[data-alert-id="' + storm.id + '"][data-loaded="true"]');
    await fpage.locator('.collection tr[data-alert-id="' + storm.id + '"] a').click(); await fstorm.waitFor();
    check('the alert in effect at the dataset clock is listed and opens', (await head(fstorm)).includes('Active'));
    await step(fpage, 'full-window', 'The winter storm in effect at the clock', { action: 'Alerts: open the alert in effect.', expected: storm.id + ' is active; what it announces after the clock (its end) is not counted as history.', observed: await head(fstorm) + ' · ' + await dd(fstorm, 'In effect'), state: { 'alerts.list': storm.id + ' ' + storm.status + ', ends ' + storm.ends, 'coverage.json': coverage.forecast_and_announced_times.alerts_ending_after_clock + ' alert ends after the clock; announced times are excluded from every count' }, check: 'the alert in effect at the dataset clock is listed and opens' });
    await fnav('Watches');
    const upcoming = (await fmcp('watches.list', {})).watches.find(w => Date.parse(w.start) > Date.parse(fwClock)), fwatch = fpage.locator('.detail article[data-watch-id="' + upcoming.id + '"][data-loaded="true"]');
    await fpage.locator('.collection tr[data-watch-id="' + upcoming.id + '"] a').click(); await fwatch.waitFor();
    check('a watch whose window is after the dataset clock is open, and its window is not history', !upcoming.cancelled_at && (await head(fwatch)).includes(upcoming.label));
    await step(fpage, 'full-window', 'A watch for New Year\'s Day: its window is after the clock', { action: 'Watches: open “' + upcoming.label + '”.', expected: 'The watch is open; the coverage report counts when it was created, not the hours it looks at.', observed: await head(fwatch), state: { 'watches.list': upcoming.id + ' ' + upcoming.status + ', window ' + upcoming.start + ' → ' + upcoming.end, 'coverage.json': coverage.forecast_and_announced_times.watch_windows_after_clock + ' watch window after the clock, excluded' }, check: 'a watch whose window is after the dataset clock is open, and its window is not history' });
    await fnav('Notices');
    await fpage.locator('select[aria-label="Notice kind"]').selectOption('alert.cancelled');
    await fpage.waitForFunction(() => [...document.querySelectorAll('.collection tr[data-notice-id]')].length > 0 && [...document.querySelectorAll('.collection tr[data-notice-id]')].every(n => n.textContent.includes('Alert cancelled')));
    const cancelledNotices = (await fmcp('notices.list', { kind: 'alert.cancelled', limit: 50 })).notices, oldestNotice = cancelledNotices.at(-1), fnotice = fpage.locator('.detail article[data-notice-id="' + oldestNotice.id + '"]');
    await fpage.locator('.collection tr[data-notice-id="' + oldestNotice.id + '"] a').click(); await fnotice.waitFor(); await fready();
    check('the oldest cancelled-alert notice of the dataset shows its year', oldestNotice.created_at.startsWith('2025') && (await fnotice.innerText()).includes('2025'));
    await step(fpage, 'full-window', 'The oldest cancelled-alert notice, from 2025, with its year shown', { action: 'Notices: kind Alert cancelled; open the last one in the list.', expected: 'The notice written ' + oldestNotice.created_at + '; a date outside the clock\'s year shows its year.', observed: await head(fnotice), state: { 'notices.list': cancelledNotices.length + ' alert.cancelled notices; oldest ' + oldestNotice.id + ' at ' + oldestNotice.created_at }, check: 'the oldest cancelled-alert notice of the dataset shows its year' });
    equal('no JavaScript errors on the full-window dataset', ferrors, []);
    await fcontext.close();

    // ---- the same pages on a phone: the menu under a button, one page at a time ----------------------------------------
    phone = await start({ app: prepared.app, registry: prepared.registry, stateDir, run: 'phone', profile: 'sandbox' });
    const pcontext = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, timezoneId: 'Asia/Tokyo' }), ppage = await pcontext.newPage();
    ppage.setDefaultTimeout(10000); pages.push(ppage);
    const perrors = [], pfailed = [];
    ppage.on('pageerror', e => perrors.push(e.message)); watchFiles(ppage, pfailed);
    const pready = () => ppage.locator('#app[aria-busy=false]').waitFor();
    const pmcp = async (name, a = {}) => { const r = await phone.client.call('rainshadow.' + name, a); assert.ok(['ok', 'committed'].includes(r.status), name + ': ' + r.status); return r; };
    const pplace = id => ppage.locator('.detail article.rs-place[data-place-id="' + id + '"][data-loaded="true"]');
    const palert = id => ppage.locator('.detail article[data-alert-id="' + id + '"][data-loaded="true"]');
    const pnav = name => navOn(ppage, name);
    const pdialog = ppage.locator('dialog.rs-dialog');
    const onScreen = async locator => { const b = await locator.boundingBox(); return !!b && b.y >= -1 && b.y + b.height <= 845 && b.x >= -1 && b.x + b.width <= 391; }; // within a pixel: boxes sit on fractions of one
    const pstate = async () => (await phone.client.call('rainshadow.places.list', {})).places;
    await ppage.goto(phone.accessUrl); await ppage.locator('.collection li[data-place-id]').first().waitFor(); await pready();
    const psaved = await pstate();
    check('on a phone the saved places open as a list alone, each with its alerts in effect', await ppage.locator('.collection').isVisible() && !(await ppage.locator('.detail').isVisible()) && (await ppage.locator('.collection li[data-place-id="' + MARROW + '"]').innerText()).includes('Coastal Flood Advisory'));
    await step(ppage, 'phone', 'Saved places on a phone: the list alone, alerts at a glance', { action: 'A fourth run (sandbox profile, the same fixture) in a 390x844 phone window; open the access link.', expected: 'The banner with a menu button; the place search; the hazards in effect as the news; the saved places in the order they were saved, each with its weather now and its alerts in effect; then the office\'s headline graphics and the hazard map. No place is open yet.', observed: await said(ppage.locator('.collection .rs-topnews')) + ' · ' + await said(ppage.locator('.collection .rs-myplaces')), state: { 'places.list': psaved.map(p => p.id + ' “' + p.label + '”').join(', ') }, check: 'on a phone the saved places open as a list alone, each with its alerts in effect' });
    await ppage.locator('.rs-menu').click();
    const pmenu = await ppage.locator('.sidebar nav button').evaluateAll(n => n.map(b => { const r = b.getBoundingClientRect(); return { text: b.textContent.replace(/\s+/g, ' ').trim(), whole: r.left >= 0 && r.right <= innerWidth && b.scrollWidth <= b.clientWidth + 1 }; }));
    check('on a phone the menu button opens every section, each shown whole', pmenu.length === 5 && pmenu.every(x => x.whole) && await onScreen(ppage.locator('.sidebar nav button').last()));
    await step(ppage, 'phone', 'The menu: every section under the menu button, Settings included', { action: 'Tap the menu button.', expected: 'The five sections one under another across the width of the screen, none cut off.', observed: pmenu.map(x => x.text).join(' · '), state: {}, check: 'on a phone the menu button opens every section, each shown whole' });
    await ppage.locator('.rs-menu').click();
    await ppage.locator('.collection [data-place-link="' + MARROW + '"]').click(); await pplace(MARROW).waitFor(); await pready();
    const phazard = pplace(MARROW).locator('.rs-hazardpanel');
    check('on a phone a place opens alone, the advisory first, as the weather service puts a hazard', !(await ppage.locator('.collection').isVisible()) && await ppage.locator('.detail .rs-back').first().isVisible()
      && await phazard.locator('a[data-alert-link="al-0004"]').isVisible() && await onScreen(phazard));
    await step(ppage, 'phone', 'A tap opens the place alone: the advisory first', { action: 'Close the menu; tap Mom\'s house (Marrowby).', expected: 'The place alone with a way back to the list; the Coastal Flood Advisory in the Hazardous Weather Conditions box on the first screen.', observed: await said(phazard), state: { 'alerts.list': 'al-0004 active for ' + MARROW }, check: 'on a phone a place opens alone, the advisory first, as the weather service puts a hazard' });
    const pdaily = await pmcp('forecast.daily', { id: MARROW }), ptiles = pplace(MARROW).locator('.rs-day[data-date]');
    await pplace(MARROW).locator('section[aria-label="Daily forecast"]').evaluate(n => n.scrollIntoView({ block: 'start' }));
    const tileTops = await pplace(MARROW).locator('.rs-days > *').evaluateAll(n => n.map(x => Math.round(x.getBoundingClientRect().top)));
    const tileRow = await pplace(MARROW).locator('.rs-days').evaluate(n => ({ scrolls: n.scrollWidth > n.clientWidth + 10, shown: [...n.children].filter(x => x.getBoundingClientRect().right <= n.getBoundingClientRect().right + 1).length }));
    check('on a phone the periods are tiles in one row that scrolls sideways, the hazard tile first, each with a picture and its temperature', await ptiles.count() === periodsOf(pdaily.rows).length && tileTops.length === periodsOf(pdaily.rows).length + 1
      && tileTops.every(t => t === tileTops[0]) && tileRow.scrolls && tileRow.shown >= 3
      && await pplace(MARROW).locator('.rs-day[data-date] img.rs-wx[alt]').count() === periodsOf(pdaily.rows).length && await pplace(MARROW).locator('.rs-days > a.rs-hazardtile:first-child').count() === 1);
    await step(ppage, 'phone', 'The periods as tiles in a row that scrolls sideways, the advisory first', { action: 'Scroll to the extended forecast.', expected: 'The advisory as the first tile, then the first ' + periodsOf(pdaily.rows).length + ' periods of the issuance (Tonight, then each day and its night) in one row, three on the screen at a time; the row scrolls sideways, as the weather service\'s does on a phone.', observed: (await ptiles.allInnerTexts()).slice(0, 3).map(t => t.replace(/\s+/g, ' ')).join(' | '), state: { 'forecast.daily': pdaily.issuance.id + ', ' + pdaily.rows.length + ' days' }, check: 'on a phone the periods are tiles in one row that scrolls sideways, the hazard tile first, each with a picture and its temperature' });
    const pair = await pmcp('forecast.daily', { id: MARROW, source_id: 'src-aqb' }), pbadge = pplace(MARROW).locator('section[aria-label="Air quality"] .rs-aqi-badge');
    await pplace(MARROW).locator('section[aria-label="Air quality"]').evaluate(n => n.scrollIntoView({ block: 'start' }));
    check('on a phone air quality shows today\'s index in the colour of its category', (await pbadge.getAttribute('data-aqi')) === aqiBand(pair.rows[0].aqi) && (await pbadge.innerText()).startsWith(String(pair.rows[0].aqi)));
    await step(ppage, 'phone', 'Air quality: today\'s index in its category colour, then the next days', { action: 'Scroll to Air quality.', expected: 'Today\'s index ' + pair.rows[0].aqi + ' (' + pair.rows[0].category + ') in its category colour, then each forecast day.', observed: await said(pplace(MARROW).locator('section[aria-label="Air quality"]')), state: { 'forecast.daily': 'src-aqb ' + pair.issuance.id + ': ' + pair.rows.map(d => d.date + ' ' + d.aqi).join(', ') }, check: 'on a phone air quality shows today\'s index in the colour of its category' });
    const pmapPanel = pplace(MARROW).locator('section[aria-label="Map"]');
    await pmapPanel.evaluate(n => n.scrollIntoView({ block: 'start' }));
    check('on a phone the map fits the screen, the place marked and the advisory\'s zone tinted', await onScreen(pmapPanel.locator('.rs-map')) && await pmapPanel.locator('[data-place-pin="' + MARROW + '"][aria-current="true"]').count() === 1 && await pmapPanel.locator('.rs-zone[data-alert-id="al-0004"]').count() === 1);
    await step(ppage, 'phone', 'The map of the Saltgrass Coast: the place marked, the advisory\'s zone tinted', { action: 'Scroll to the map.', expected: 'The map across the screen with Mom\'s house marked and the Marrowby Bay Shore zone in the advisory\'s colour.', observed: await said(pmapPanel), state: { 'alerts.list': 'al-0004 zones ' + (await pmcp('alerts.get', { id: 'al-0004' })).alert.zone_ids.join(', ') }, check: 'on a phone the map fits the screen, the place marked and the advisory\'s zone tinted' });
    await pplace(MARROW).evaluate(n => n.scrollIntoView({ block: 'start' }));
    await phazard.locator('a[data-alert-link="al-0004"]').click(); await palert('al-0004').waitFor(); await pready();
    const packnowledge = palert('al-0004').getByRole('button', { name: 'Acknowledge', exact: true });
    await ppage.waitForTimeout(300);
    check('on a phone an alert opens alone, and Acknowledge is on screen without scrolling', !(await ppage.locator('.collection').isVisible()) && await onScreen(packnowledge) && await palert('al-0004').locator('section[aria-label="Where it applies"]').isVisible());
    await step(ppage, 'phone', 'The advisory alone: Acknowledge on the first screen, then the product and where it applies', { action: 'Back at the top of the place, tap the advisory in the hazards box.', expected: 'The alert alone with a way back; its name, state and Acknowledge on the first screen; then the product and the map of where it applies.', observed: await head(palert('al-0004')) + ' · ' + await dd(palert('al-0004'), 'Acknowledged'), state: { 'alerts.get': 'al-0004 active, acknowledged ' + (await pmcp('alerts.get', { id: 'al-0004' })).alert.acknowledged }, check: 'on a phone an alert opens alone, and Acknowledge is on screen without scrolling' });
    await packnowledge.click();
    await ppage.locator('#status').filter({ hasText: 'Alert acknowledged.' }).waitFor(); await palert('al-0004').waitFor();
    const packs = (await pmcp('alerts.get', { id: 'al-0004' })).alert.acknowledgements;
    check('an alert acknowledged on a phone is recorded by the App', packs.length === 1 && packs[0].message_id === 'al-0004-m1' && (await dd(palert('al-0004'), 'Acknowledged')).includes('Message 1 of 1'));
    await step(ppage, 'phone', 'Acknowledged: the App records the message that was read', { action: 'Tap Acknowledge.', expected: 'rainshadow.alerts.acknowledge records al-0004-m1; the page says which message was acknowledged and when.', observed: await said(ppage.locator('#status')) + ' · ' + await dd(palert('al-0004'), 'Acknowledged'), state: { acknowledgements: packs.map(x => x.message_id + ' at ' + x.acknowledged_at).join('; ') }, check: 'an alert acknowledged on a phone is recorded by the App' });
    await ppage.reload(); await palert('al-0004').waitFor(); await pready();
    check('after a reload on a phone the same alert page opens, still acknowledged', await addressIs(ppage, '/alerts/al-0004') && (await dd(palert('al-0004'), 'Acknowledged')).includes('Message 1 of 1') && await palert('al-0004').getByRole('button', { name: 'Acknowledge', exact: true }).count() === 0);
    await step(ppage, 'phone', 'After a reload: the same page, still acknowledged', { action: 'Reload the page.', expected: 'The same alert page, /alerts/al-0004; the acknowledgement is the App\'s record: it reads Acknowledged and offers no Acknowledge.', observed: await head(palert('al-0004')) + ' · ' + await dd(palert('al-0004'), 'Acknowledged'), state: { 'alerts.get': 'al-0004 acknowledged ' + (await pmcp('alerts.get', { id: 'al-0004' })).alert.acknowledged }, check: 'after a reload on a phone the same alert page opens, still acknowledged' });
    await pnav('Places'); await ppage.locator('.collection [data-place-link="' + WREN + '"]').click(); await pplace(WREN).waitFor(); await pready();
    await pplace(WREN).getByRole('link', { name: 'Hourly weather forecast', exact: true }).first().click();
    const pgraphPage = ppage.locator('.detail article[data-place-id="' + WREN + '"][data-mode="graph"][data-loaded="true"]'), pgraph = pgraphPage.locator('canvas.rs-graph'); await pgraphPage.waitFor();
    const phourly = await pmcp('forecast.hourly', { id: WREN, start: (await pmcp('forecast.hourly', { id: WREN, limit: 1 })).start, end: new Date(Date.parse((await pmcp('forecast.hourly', { id: WREN, limit: 1 })).start) + 48 * HOUR).toISOString(), limit: 48 }), pi = 6;
    await ppage.waitForFunction(() => { const c = document.querySelector('canvas.rs-graph'); return c && c.width > 300; });
    await pgraph.evaluate(n => n.scrollIntoView({ block: 'start' }));
    const pbox = await pgraph.boundingBox();
    await ppage.touchscreen.tap(hourX(pbox, pi, phourly.rows.length), pbox.y + 100);
    const plabel = await hourLabelOf(ppage, phourly.rows[pi].start, DENVER);
    await ppage.waitForFunction(text => [...document.querySelectorAll('.rs-readout')].some(r => r.textContent.startsWith(text)), plabel + ': ');
    check('on a phone the hourly weather graph fits the screen and a tap on an hour reads it out', pbox.x >= 0 && pbox.x + pbox.width <= 390 && (await pgraphPage.locator('.rs-readout').innerText()).startsWith(plabel + ': ' + temperature(phourly.rows[pi].temp) + ' °C'));
    await step(ppage, 'phone', 'The hourly weather graph on a phone; a tap on an hour reads it out', { action: 'Places; tap Saturday hike (Wren Lake); Hourly weather forecast; tap the seventh hour of the graph.', expected: 'The graph fits the screen; the tapped hour is read out below it.', observed: await said(pgraphPage.locator('.rs-readout')), state: { 'forecast.hourly': phourly.rows[pi].start + ': temp ' + phourly.rows[pi].temp + ', pop ' + phourly.rows[pi].pop + ' %' }, check: 'on a phone the hourly weather graph fits the screen and a tap on an hour reads it out' });
    await pnav('Watches');
    const pmore = ppage.getByRole('button', { name: /^Show \d+ more$/ });
    await pmore.scrollIntoViewIfNeeded();
    const pwatches = (await pmcp('watches.list', { include_closed: true })).watches, pended = pwatches.filter(w => !OPEN.includes(w.status)).length;
    check('on a phone the watches are listed alone, ended ones ten at a time', await ppage.locator('.collection').isVisible() && !(await ppage.locator('.detail').isVisible()) && await onScreen(pmore) && (await ppage.locator('.collection .rs-more-row').innerText()).includes('Showing 10 of ' + pended));
    await step(ppage, 'phone', 'Watches on a phone: ended ones ten at a time', { action: 'Menu, Watches; scroll to the end of the list.', expected: 'The open watches, then the ended ones newest first, ten at a time, with Show 10 more.', observed: await said(ppage.locator('.collection .rs-more-row')), state: { 'watches.list': pwatches.length + ' watches, ' + pended + ' ended or cancelled' }, check: 'on a phone the watches are listed alone, ended ones ten at a time' });
    await pnav('Places');
    await ppage.locator('.collection form.rs-find input').fill('Nobody here'); await ppage.locator('.collection form.rs-find').getByRole('button', { name: 'Go', exact: true }).click();
    const pnone = ppage.locator('.collection .rs-notfound'); await pnone.waitFor();
    check('on a phone a place search that finds nothing says so', (await pnone.innerText()).includes('“Nobody here” was not found') && await addressIs(ppage, '/search?q=Nobody%20here'));
    await step(ppage, 'phone', 'A place search that finds nothing says so', { action: 'Places; Local forecast by place name, “Nobody here”, Go.', expected: 'The page, /search?q=Nobody%20here, says that no place was found.', observed: await said(pnone), state: { 'places.search': '“Nobody here”: ' + (await pmcp('places.search', { query: 'Nobody here', limit: 10 })).places.length + ' places' }, check: 'on a phone a place search that finds nothing says so' });
    await pnav('Places'); await ppage.locator('.collection [data-place-link="' + WREN + '"]').click(); await pplace(WREN).waitFor(); await pready();
    await pplace(WREN).getByRole('button', { name: 'Remove place', exact: true }).click();
    await pdialog.locator('button[type=submit]').click();
    await pdialog.locator('[role=alert][data-code="place_in_use"]').waitFor();
    check('on a phone removing a place with an open watch is refused, and the refusal names the watch', (await pstate()).some(p => p.id === WREN) && await pdialog.locator('[role=alert]').isVisible() && (await pdialog.locator('[role=alert]').innerText()).includes('“Saturday hike”'));
    await step(ppage, 'phone', 'Refused on a phone too: a place with an open watch stays', { action: 'Places; tap Saturday hike (Wren Lake); Remove place; confirm.', expected: 'The App answers place_in_use and the form says so; the place stays saved.', observed: await said(pdialog.locator('[role=alert]')), state: { 'places.list': (await pstate()).map(p => p.id).join(', ') }, check: 'on a phone removing a place with an open watch is refused, and the refusal names the watch' });
    await pdialog.getByRole('button', { name: 'Cancel', exact: true }).click(); await pdialog.waitFor({ state: 'detached' });
    // The air-quality forecast of the place, as a page of its own on a phone.
    await pplace(WREN).getByRole('link', { name: 'Air quality forecast', exact: true }).first().click();
    const pair2 = ppage.locator('.detail article.rs-air[data-place-id="' + WREN + '"][data-loaded="true"]'); await pair2.waitFor(); await pready();
    const paq = await pmcp('forecast.daily', { id: WREN, source_id: 'src-aqb' }), ptoday = pair2.locator('section[aria-label="Air quality today"]');
    check('on a phone the air-quality forecast opens on today\'s index, with the days below', (await ptoday.locator('img.rs-aqiicon').getAttribute('alt')) === 'Air quality index ' + paq.rows[0].aqi + ', ' + paq.rows[0].category
      && await onScreen(ptoday.locator('img.rs-aqiicon')) && (await pair2.locator('.rs-airday').count()) === paq.rows.length);
    await step(ppage, 'phone', 'The air-quality forecast on a phone: today\'s index first, then the days', { action: 'Saturday hike: tap Air quality forecast.', expected: 'Today\'s index ' + paq.rows[0].aqi + ' (' + paq.rows[0].category + ') with its picture on the first screen, then the ' + paq.rows.length + ' days in their colours.', observed: await said(ptoday), state: { 'forecast.daily': 'src-aqb ' + paq.issuance.id + ': ' + paq.rows.map(d => d.date + ' ' + d.aqi).join(', ') }, check: 'on a phone the air-quality forecast opens on today\'s index, with the days below' });
    equal('no JavaScript errors on a phone', perrors, []);
    equal('every file the phone pages asked for was served', pfailed, []);
    await pcontext.close();

    const report = { schema: 'rainshadow.web-check.v1', passed: true, recorded_at: new Date().toISOString(), node: process.version, browser: browser.version(), runtime: JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version,
      package_sha256: digestTree(appDir), duration_ms: Date.now() - started, checks: checks.length, names: checks, screenshots };
    if (opts.report) { fs.mkdirSync(path.dirname(path.resolve(opts.report)), { recursive: true }); fs.writeFileSync(opts.report, JSON.stringify(report, null, 2) + '\n'); }
    if (evidence) {
      for (const x of sequences) if (x.check) assert.ok(checks.includes(x.check), 'evidence step names a check of this run: ' + x.check);
      fs.writeFileSync(path.join(evidence, 'sequences.json'), JSON.stringify({
        schema: 'rainshadow.web-evidence.v1', app_version: JSON.parse(fs.readFileSync(path.join(appDir, 'app.json'), 'utf8')).version, package_sha256_without_evidence: digestWithout(appDir, 'evidence'),
        runtime: report.runtime, node: process.version, browser: 'Chrome ' + browser.version() + ', headless', viewport: '1360x960; narrow checks and the phone sequence at 390x844 (each step names its viewport)', browser_time_zone: 'Asia/Tokyo', place_time_zones: 'each place\'s own (Wren Lake: ' + DENVER + ')',
        runs: { browser: 'sandbox profile, fixtures/minimal.json, account rainshadow-maya (Maya Chen), clock ' + JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/clock.json'), 'utf8')).initial_time, restricted: 'scenario profile, same fixture', 'full-window': 'sandbox profile, datasets/full-window loaded by Infra at its clock', phone: 'sandbox profile, same fixture, a 390x844 phone window (device scale 2, touch)' },
        test: 'tests/web.browser.cjs', checks: checks.length, steps: sequences,
      }, null, 2) + '\n');
    }
    console.log('PASS: ' + checks.length + ' browser checks (' + browser.version() + ').' + (evidence ? ' Evidence: ' + sequences.length + ' steps.' : ''));
  } catch (e) {
    console.error('FAIL after ' + checks.length + ' checks: ' + (e.stack || e));
    if (shots) for (const [i, p] of pages.entries()) await p.screenshot({ path: path.join(shots, 'failed-' + i + '.png'), fullPage: true }).catch(() => {});
    if (opts.report) { fs.mkdirSync(path.dirname(path.resolve(opts.report)), { recursive: true }); fs.writeFileSync(opts.report, JSON.stringify({ schema: 'rainshadow.web-check.v1', passed: false, checks: checks.length, names: checks, error: String(e.message || e) }, null, 2) + '\n'); }
    process.exitCode = 1;
  } finally {
    await infra?.close().catch(() => {}); await restrictedInfra?.close().catch(() => {}); await fullInfra?.close().catch(() => {}); await full?.close().catch(() => {});
    await host?.close().catch(() => {}); await restricted?.close().catch(() => {}); await phone?.close().catch(() => {}); await browser?.close().catch(() => {});
    prepared.cleanup();
  }
}
main();
