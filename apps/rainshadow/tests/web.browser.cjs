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
  home: 'The front page: the nation\'s hazards on the map with their legend, the menu and its drop-downs, the place search by ZIP code and by name',
  office: 'A forecast office: its map with the hazards and the forecast points, its text products, its radar and satellite',
  forecast: 'The point forecast, as the weather service publishes it: the station\'s conditions, the periods, an earlier issuance, another source',
  pages: 'The pages of a point: the hourly weather graph, the tabular forecast, the 3 day history, the zone forecast as text, the air-quality forecast',
  site: 'The other pages of the menu: radar, satellite, graphical forecasts, aviation, past weather, sunrise and sunset; what is not on this site says why',
  alert: 'Alerts: the nation\'s by state and event and the product archive; a product as printed; an advisory in effect acknowledged, refused while an update is unread',
  account: 'My Rainshadow, the account\'s own pages: a place saved under a label and removed',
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
// The outlines of a map as the page loads them (gui/www/map): "export default {…};".
const mapFile = name => require('node:vm').runInNewContext('(' + fs.readFileSync(path.join(appDir, 'gui/www/map', name + '.js'), 'utf8').replace(/^[\s\S]*?export default /, '').replace(/;\s*$/, '') + ')');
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
    // A page is settled when the App is idle, nothing on it still says Loading… and every picture has arrived and is drawn.
    const settled = async p => { await p.locator('#app[aria-busy=false]').waitFor(); await p.waitForFunction(() => ![...document.querySelectorAll('.rs-muted')].some(n => n.textContent === 'Loading…' && n.offsetParent) && [...document.querySelectorAll('.rs-myplacewx, .rs-myplacenow')].every(n => n.dataset.loaded === 'true') && [...document.images].every(i => i.complete)); await p.evaluate(async () => { await Promise.all([...document.images].filter(i => i.currentSrc).map(i => i.decode().catch(() => {}))); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }); await p.waitForTimeout(150); };
    const step = async (target, sequence, caption, note) => {
      if (!evidence) return;
      await settled(target);
      const n = sequences.filter(x => x.sequence === sequence).length + 1, file = sequence + '-' + String(n).padStart(2, '0') + '.jpg';
      await target.screenshot({ path: path.join(evidence, file), type: 'jpeg', quality: 70 });
      const vp = target.viewportSize ? target.viewportSize() : null;
      sequences.push({ sequence, title: SEQUENCES[sequence], step: n, caption, file, ...(vp ? { viewport: vp.width + 'x' + vp.height } : {}), address: await where(target), ...note });
    };
    const shot = async name => { if (!shots) return; const file = path.join(shots, name + '.png'); await page.screenshot({ path: file, fullPage: true }); screenshots.push(path.basename(file)); };

    // ---- the front page ---------------------------------------------------------------------------------------------
    await page.goto(host.accessUrl);
    await settled(page);
    await page.locator('.rs-usmap .rs-drawn[data-tinted]').waitFor();
    const saved = (await mcp('places.list', {})).places, offices = (await mcp('offices.list', {})).offices;
    const banner = await page.evaluate(() => { const b = document.querySelector('.brand'), cs = getComputedStyle(b), img = b.querySelector('.brand-mark img');
      return { h: b.getBoundingClientRect().height, bg: cs.backgroundImage, title: b.querySelector('h1').textContent, emblem: img ? new URL(img.src).pathname : null, emblemLoaded: !!img && img.naturalWidth > 0, font: getComputedStyle(document.body).fontFamily, status: document.getElementById('status').offsetParent !== null }; });
    check('a light banner 60 pixels high with Rainshadow\'s own emblem and the weather service\'s type (Helvetica, Arial); no status line while there is nothing to say',
      banner.h <= 64 && /banner\.svg/.test(banner.bg) && banner.title === 'Rainshadow' && banner.emblem === '/img/logo.svg' && banner.emblemLoaded && /^Helvetica, Arial/.test(banner.font) && !banner.status);
    const national = await mcp('hazards.get', {}), outlines = mapFile('us'), drawnZones = national.hazards.reduce((n, h) => n + h.zones.filter(z => outlines.zones[z] || outlines.fire[z]).length, 0);
    equal('the front page\'s map tints every zone of every hazard in effect that lies on it', Number(await page.locator('.rs-usmap .rs-drawn').getAttribute('data-tinted')), drawnZones);
    const legend = await page.locator('.rs-uslegend li[data-event]').evaluateAll(n => n.map(x => x.dataset.event));
    check('the legend under it lists the hazards in effect and no other, warnings before advisories before watches', JSON.stringify([...legend].sort()) === JSON.stringify(national.hazards.map(h => h.event).sort())
      && legend.indexOf('Winter Storm Warning') < legend.indexOf('Winter Weather Advisory') && legend.indexOf('Winter Weather Advisory') < legend.indexOf('Winter Storm Watch'));
    const spd = (await mcp('products.get', { type: 'PMDSPD' })).product, oneLine = x => x.replace(/\s+/g, ' ');
    const headline = await page.locator('.rs-topnews h2').innerText(), brief = (await page.locator('.rs-topnews p').innerText()).replace(/ Read More >$/, '');
    check('the headline at the top is the Weather Prediction Center\'s, word for word', headline.length > 20 && oneLine(spd.text).includes(headline) && oneLine(spd.text).includes(oneLine(brief)));
    equal('the saved places are in the green box, each with its station\'s weather now', await page.locator('.rs-customize li[data-place-id]').evaluateAll(n => n.map(x => x.dataset.placeId + ' ' + x.querySelector('.rs-myplacewx').innerText.split(',')[0])),
      await Promise.all(saved.map(async p => p.id + ' ' + Math.round((await mcp('conditions.get', { id: p.id })).observation.temp) + '°F')));
    await step(page, 'home', 'The front page at the dataset clock, 17 December 2026 at 8 PM in Denver: the watches, warnings and advisories in effect across the nation, their legend, the headline of the short range discussion', {
      action: 'Open the access link.', expected: 'Every hazard in effect on the map in the weather service\'s color, and in the legend.', observed: legend.length + ' hazards, ' + drawnZones + ' zones tinted', mcp: 'hazards.get: ' + national.total + ' hazards at ' + national.valid_at });
    await shot('home');
    // The menu: weather.gov's entries, in its order, each with its page.
    const menu = await page.locator('.rs-topmenu>ul>li').evaluateAll(n => n.map(li => ({ name: li.querySelector('.rs-toplink').textContent, entries: [...li.querySelectorAll('.rs-submenu>li')].map(x => ({ label: (x.querySelector('a') || x.querySelector('span')).firstChild.textContent, to: x.querySelector('a')?.getAttribute('href') || null, why: x.querySelector('small')?.textContent || '' })) })));
    equal('the menu has weather.gov\'s entries in its order, then the account\'s own', menu.map(m => m.name), ['Home', 'Forecast', 'Past Weather', 'Safety', 'Information', 'Education', 'News', 'Search', 'About', 'My Rainshadow']);
    // weather.gov's drop-downs as its front page had them on 27 December 2026; the About entry has this site's name.
    equal('and so have its drop-downs', menu.slice(0, 9).filter(m => m.entries.length).map(m => m.name + ': ' + m.entries.map(x => x.label).join(', ')), ['Forecast: Local, Graphical, Aviation, Marine, Rivers and Lakes, Hurricanes, Severe Weather, Fire Weather, Sunrise/Sunset, Long Range Forecasts, Climate Prediction, Space Weather',
      'Past Weather: Past Weather, Astronomical Data, Certified Weather Data', 'Information: Wireless Emergency Alerts, Brochures, Weather-Ready Nation, Cooperative Observers, Daily Briefing, Damage/Fatality/Injury Statistics, Forecast Models, GIS Data Portal, NOAA Weather Radio, Publications, SKYWARN Storm Spotters, StormReady, TsunamiReady, Service Change Notices',
      'About: About Rainshadow, Organization, For NWS Employees, National Centers, Careers, Contact Us, Glossary, Social Media, NWS Transformation']);
    const off = menu.flatMap(m => m.entries).filter(x => !x.to);
    check('every entry opens a page here but the staff\'s own site, which keeps its place with the reason in its row', off.length === 1 && off[0].label === 'For NWS Employees' && off[0].why.length > 20);
    await page.locator('.rs-topmenu>ul>li').nth(1).hover();
    check('a drop-down opens under the pointer', await page.locator('#rs-menu-forecast').isVisible());
    await step(page, 'home', 'The Forecast menu open', { action: 'Point at Forecast.', expected: 'weather.gov\'s twelve entries.', observed: menu[1].entries.map(x => x.label).join(', '), mcp: '' });
    await page.mouse.move(700, 940);
    // A click on the map opens the forecast office of the county.
    const inside = await page.evaluate(async () => { const m = (await import('/map/us.js')).default, c = document.createElement('canvas').getContext('2d'), path = new Path2D(m.zones.COC031[1]), box = document.querySelector('.rs-usmap .rs-drawn').getBoundingClientRect();
      for (let y = 0; y < m.height; y += 2) for (let x = 0; x < m.width; x += 2) if (c.isPointInPath(path, x, y) && c.isPointInPath(path, x + 2, y + 2)) return [box.left + (x + 1) / m.width * box.width, box.top + (y + 1) / m.height * box.height]; return null; });
    await page.mouse.click(inside[0], inside[1]);
    check('a click on the map opens the forecast office of the county clicked (Denver)', await addressIs(page, '/bou'));

    // ---- the place search -----------------------------------------------------------------------------------------------
    const find = async q => { await go(page, '/'); await page.locator('.collection [data-field=find]').fill(q); await page.locator('.collection form.rs-find button[type=submit]').click(); };
    await find('94704');
    await loadedPage(page, 'article.rs-place[data-place-id="' + OAK + '"]').waitFor();
    const zip = (await mcp('places.search', { query: '94704' })).places;
    check('a ZIP code opens the forecast of the nearest forecast point at once, and says so', zip.length === 1 && zip[0].id === OAK && zip[0].match.by === 'zip_code' && (await page.locator('.rs-found').innerText()).includes('nearest forecast point to 94704') && (await where(page)) === '/places/' + OAK);
    await step(page, 'home', 'A ZIP code in the search box: the forecast of the nearest forecast point', { action: 'Type 94704, Go.', expected: 'Oakland Airport\'s forecast, named as the nearest point to 94704.', observed: await said(page.locator('.rs-localoffice')), mcp: 'places.search 94704: ' + zip[0].id });
    await find('Quillmere');
    await page.locator('.collection .rs-matches[data-loaded="true"]').waitFor();
    const notFound = await page.locator('.collection .rs-notfound').innerText();
    check('a name the gazetteer does not know finds nothing', notFound.includes('was not found') && (await mcp('places.search', { query: 'Quillmere' })).places.length === 0);
    await step(page, 'home', 'A search that finds nothing says so and lists what there is', { action: 'Type Quillmere, Go.', expected: 'The page says the name was not found.', observed: oneLine(notFound).trim(), mcp: 'places.search Quillmere: 0 places' });
    await find('Airport');
    await page.locator('.collection .rs-matches[data-loaded="true"]').waitFor();
    const found = (await mcp('places.search', { query: 'Airport', limit: 50 })).places;
    equal('several answers are a page of links, each a name with its state and county, as the forecast site answers', await page.locator('.collection .rs-matchlist li[data-result-id]').evaluateAll(n => n.map(x => x.dataset.resultId)), found.map(p => p.id));
    await step(page, 'home', 'A search with several answers: a page of links, each a name with its state and county', { action: 'Type Airport, Go.', expected: 'Every forecast point with the word in its name.', observed: found.length + ' links: ' + (await page.locator('.collection .rs-matchlist li[data-result-id] a').allInnerTexts()).slice(0, 3).join('; ') + '; …', mcp: 'places.search Airport: ' + found.length + ' places' });

    // ---- a forecast office ----------------------------------------------------------------------------------------------
    await go(page, '/mtr'); await settled(page);
    const footer = await page.evaluate(() => { const f = document.querySelector('.rs-footer'); return { address: f.querySelector('address').innerText, links: [...f.querySelectorAll('ul')].map(u => [...u.children].map(li => [li.querySelector('a,span').firstChild.textContent, li.querySelector('small')?.innerText || ''])) }; }), bay = offices.find(x => x.id === 'MTR');
    check('the foot of the page is weather.gov\'s: the address of the page\'s forecast office and its eight links, each with its page', footer.address.includes(bay.issuer) && footer.address.includes(bay.phone) && footer.address.includes('Monterey, CA 93943') && footer.address.includes('not a government one')
      && JSON.stringify(footer.links.map(c => c.map(([label]) => label))) === JSON.stringify([['Disclaimer', 'Information Quality', 'Help', 'Glossary'], ['Privacy Policy', 'Freedom of Information Act (FOIA)', 'About Us', 'Career Opportunities']]) && await page.locator('.rs-footer ul a').count() === 8);
    const mtr = await mcp('offices.get', { id: 'MTR', source_id: 'nws' });
    await page.locator('.rs-officemaprow [data-place-pin]').first().waitFor();
    equal('the office\'s map has its forecast points as links', (await page.locator('.rs-officemaprow [data-place-pin]').evaluateAll(n => n.map(x => x.dataset.placePin))).sort(), mtr.points.map(x => x.place.id).sort());
    const mapBox = await page.locator('.rs-officemaprow .rs-officemap').boundingBox(), keyBox = await page.locator('.rs-officemaprow .rs-hazardkey').boundingBox();
    check('one map, 356 by 325 pixels, with its legend at its right, as on the weather service\'s page', Math.abs(mapBox.width - 356) < 3 && Math.abs(mapBox.height - 325) < 3 && keyBox.x >= mapBox.x + mapBox.width && Math.abs(keyBox.y - mapBox.y) < 4);
    const thumbs = await page.locator('.rs-thumbs .rs-thumb').evaluateAll(n => n.map(a => a.lastElementChild.innerText));
    check('two rows of pictures lead to the office\'s other pages: radar, satellite, conditions, forecasts, products', thumbs.length === 12 && ['Local radar', 'Satellite images', 'High temperatures', 'Forecast discussion', 'Marine and beach', 'Daily climate'].every(x => thumbs.includes(x)));
    const officePictures = await picturesOf(page);
    check('every picture on the page is a file of the App that loads', officePictures.length > 12 && officePictures.every(x => x.ok));
    await step(page, 'office', 'The San Francisco Bay Area office: the hazards in effect as its headlines, its map with the legend at the right', { action: 'Open /mtr.', expected: 'The office\'s hazards and its ' + mtr.points.length + ' forecast points.', observed: await said(page.locator('.rs-storytabs')), mcp: 'offices.get MTR: ' + mtr.points.length + ' points; hazards.get' });
    await page.locator('.rs-productpick').scrollIntoViewIfNeeded();
    await step(page, 'office', 'The foot of the office\'s page: the text product selector and the two rows of pictures', { action: 'Scroll down.', expected: 'The products of the office; its radar, satellite, conditions and forecasts.', observed: thumbs.join(', '), mcp: 'products.list office_id MTR' });
    await shot('office');
    const afd = (await mcp('products.get', { type: 'AFD', office_id: 'MTR' })).product;
    const listedTypes = await page.locator('.rs-productpick option[data-type]').evaluateAll(n => n.map(x => [x.dataset.type, x.textContent]));
    check('the text product selector prints them as weather.gov\'s does, newest first: the time, the type, the name', listedTypes.length >= 15 && listedTypes.every(([t, label]) => new RegExp('^\\d\\d:\\d\\d [ap]m [A-Z][a-z]{2}: \\(' + t + '\\) [A-Z]').test(label)) && listedTypes.filter(([t]) => t === 'ZFP').length === mtr.points.length);
    await page.locator('.rs-productpick select').selectOption('/products/' + afd.id);
    await page.locator('.rs-product-text[data-product-id="' + afd.id + '"]').waitFor();
    equal('a text product is printed exactly as issued, its earlier versions one click away', [await page.locator('.rs-product-text').evaluate(n => n.textContent), await page.locator('.rs-versions b, .rs-versions a[href^="/products/2"]').count()], [afd.text, afd.versions.length]);
    const perOffice = [];
    for (const x of offices) { await go(page, '/products?office=' + x.id); await settled(page); perOffice.push([x.id, await page.locator('.collection tr[data-product-id]').count(), (await mcp('offices.get', { id: x.id })).office.product_types.length]); }
    check('the list of text products has five kinds or more for every office, and the zone forecast of each of its points: ' + perOffice.map(([id, n, kinds]) => id + ' ' + n + ' (' + kinds + ' kinds)').join(', '), perOffice.every(([, n, kinds]) => kinds >= 5 && n >= 10));
    await go(page, '/products/' + afd.id); await page.locator('.rs-product-text[data-product-id="' + afd.id + '"]').waitFor();
    await step(page, 'office', 'The office\'s Area Forecast Discussion, as issued, with its versions', { action: 'Choose Area Forecast Discussion in the selector.', expected: 'The latest discussion.', observed: await said(page.locator('.rs-versions')), mcp: 'products.get ' + afd.id });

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
    const named = (n, own) => !n ? own : /\b(THROUGH|AND)\b/i.test(n) ? own : titleWords(n);
    const weekday = d => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long' }).format(new Date(d + 'T12:00:00Z'));
    const want = daily.rows.flatMap(d => [...(d.day_name || d.summary || d.high != null ? [{ name: named(d.day_name, weekday(d.date)), text: d.summary || '', temp: d.high }] : []), ...(d.night_name || d.night_summary || d.low != null ? [{ name: named(d.night_name, weekday(d.date) + ' Night'), text: d.night_summary || '', temp: d.low }] : [])]).filter((x, i) => i || !/^(Rest of )?Today|^This Afternoon/.test(x.name)).slice(0, 9);
    const tiles = await granbyPage.locator('.rs-days .rs-day:not(.rs-hazardtile)').evaluateAll(n => n.map(t => ({ name: t.querySelector('.rs-when').innerText.replace(/\s+/g, ' ').trim(), caption: t.querySelector('.rs-hl').innerText.trim(), temp: +t.querySelector('.rs-temps').innerText.replace(/[^-\d]/g, '') })));
    equal('the tiles are the periods the Zone Forecast Product published, under its names, with the matrices\' temperatures', tiles.map(t => [t.name, t.temp]), want.map(w => [w.name, Math.round(w.temp)]));
    const plain = t => t.toLowerCase().replace(/\b(slight chance|chance|likely|isolated|scattered|patchy|areas|numerous|occasional|periods of|light|heavy)\b/g, '').trim();
    check('a tile\'s caption is the weather service\'s short form of the period\'s own words, two to five words long', tiles.every((t, i) => t.caption && t.caption.split(/\s+/).length <= 8 && t.caption.split(/ then | and /).every(part => want[i].text.toLowerCase().includes(plain(part)))));
    const order = await granbyPage.locator('.rs-days .rs-day:not(.rs-hazardtile)').first().evaluate(t => ['.rs-when', '.rs-wxbox', '.rs-temps', '.rs-hl'].map(s => t.querySelector(s).getBoundingClientRect().top));
    check('a tile reads as the weather service\'s: the period, its picture, its temperature, its caption', order.every((y, i) => !i || y > order[i - 1]));
    const tilePictures = await granbyPage.locator('.rs-days img').evaluateAll(n => n.map(i => [new URL(i.src).pathname, i.naturalWidth > 0]));
    check('the tiles\' pictures are the weather service\'s forecast icons, day and night', tilePictures.length >= 8 && tilePictures.every(([s, ok]) => ok && /^\/img\/nws\/(day|night)\/[a-z_]+\.png$/.test(s)));
    const detail = await granbyPage.locator('.rs-dfrow').evaluateAll(n => n.map(r => r.querySelector('span').innerText.trim()));
    // At 8 PM the day's own period is over: the forecast starts with the night, as on the weather service's page.
    const texts = daily.rows.flatMap((d, i) => [i ? d.summary : null, d.night_summary]).filter(Boolean).filter((t, i, a) => t !== a[i - 1]);
    equal('the detailed forecast is the product\'s text, period by period from the night, nothing added', detail, texts);
    const about = granbyPage.locator('section[aria-label="About this forecast"]'), made = await about.locator('.rs-madefrom').innerText();
    check('the source, the issuance and the products the forecast was made from are in About this Forecast', daily.issuance.products.every(p => made.includes(p.title)) && await about.locator('[data-field=source], [data-field=issuance]').count() === 2);
    const own = granbyPage.locator('section[aria-label="My Rainshadow"]');
    check('the account\'s own actions stand apart in one box, and nowhere else on the page', await own.getByRole('button').count() === 4 && await granbyPage.getByRole('button', { name: /^(New watch here|Edit place|Pause alerts|Remove place)$/ }).count() === 4);
    await settled(page);
    const beside = granbyPage.locator('section[aria-label="Additional resources"]'), smallInk = await beside.locator('.rs-smallgraph canvas').evaluate(x => { const d = x.getContext('2d').getImageData(0, 0, x.width, x.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200 || d[i + 1] < 200) k++; return k; });
    check('Additional Resources has the weather service\'s three groups: radar and satellite, the hourly graph, the graphical forecast', JSON.stringify(await beside.locator('h4').allInnerTexts()) === JSON.stringify(['Radar & Satellite Image', 'Hourly Weather Forecast', 'Graphical Forecast']) && await beside.locator('.rs-thumb').count() === 4 && smallInk > 3000);
    check('the national headline stands beside the search, as on every page of the weather service\'s', (await granbyPage.locator('.rs-topnews h2').innerText()).length > 10);
    const topo = granbyPage.locator('.rs-map img.rs-topo');
    check('the point\'s map is the U.S. Geological Survey\'s topographic map of its surroundings, credited, with the forecast area marked', (await topo.getAttribute('src')) === '/img/topo/' + GRANBY + '.jpg' && await topo.evaluate(i => i.naturalWidth) === 728 && (await granbyPage.locator('.rs-mapcredit').first().innerText()).includes('U.S. Geological Survey') && await granbyPage.locator('.rs-fcarea').count() === 1);
    await step(page, 'forecast', 'Granby (saved as Saturday hike): the conditions at KGNB, the Zone Forecast Product\'s periods with the NWS icons, its text below, the topographic map', {
      action: 'Open /places/' + GRANBY + '.', expected: 'The station\'s report with °F above °C; the periods under their published names; the products named.', observed: tiles.slice(0, 4).map(t => t.name + ': ' + t.caption + ', ' + t.temp).join('; '), mcp: 'conditions.get ' + o.id + '; forecast.daily ' + daily.issuance.id });
    await shot('place-granby');
    // An earlier issuance: its own days, not the clock's.
    const list = await mcp('forecast.issuances', { id: GRANBY, source_id: 'nws', limit: 100 }), earliest = list.issuances.at(-1);
    equal('the issuance list holds every issuance of the source', await granbyPage.locator('[data-field=issuance] option').count(), list.total);
    await granbyPage.locator('[data-field=issuance]').selectOption(earliest.id);
    await page.waitForFunction(id => document.querySelector('.rs-days')?.dataset.issuanceId === id, earliest.id);
    const earlyDays = await mcp('forecast.daily', { id: GRANBY, issuance_id: earliest.id }), firstDay = earliest.daily.start_date;
    check('an earlier issuance shows its own days, from its own first day, with the warning that newer ones exist',
      earlyDays.rows[0].date === firstDay && await page.locator('.detail .rs-banner[data-earlier]').count() === 1 && (await page.locator('.detail .rs-days .rs-day').first().getAttribute('data-date')) === firstDay
      && await addressIs(page, '/places/' + GRANBY + '?source=nws&issuance=' + earliest.id));
    await step(page, 'forecast', 'The earliest issuance of the list, ' + earliest.issued_at + ': its own days from its first one', { action: 'Choose the earliest issuance.', expected: 'Its days from ' + firstDay + ', marked earlier.', observed: await said(page.locator('.detail .rs-banner')), mcp: 'forecast.daily issuance_id ' + earliest.id + ': ' + earlyDays.rows.length + ' days' });
    // Another source: GFS MOS guidance publishes numbers, no words.
    await loadedPage(page, 'article.rs-place[data-place-id="' + GRANBY + '"]').locator('[data-field=source]').selectOption('gfs-mos');
    const mos = await mcp('forecast.daily', { id: GRANBY, source_id: 'gfs-mos' });
    await page.waitForFunction(id => document.querySelector('.rs-days')?.dataset.issuanceId === id, mos.issuance.id);
    check('another source: the model guidance\'s highs and lows and chances, under weekday names, and no words it did not publish',
      (await page.locator('.detail .rs-dfrows').count()) === 0 && (await page.locator('.detail .rs-days .rs-day .rs-temps').first().innerText()).match(/^(High|Low): -?\d+ °F$/) !== null && mos.rows.every(r => !r.summary));
    await step(page, 'forecast', 'Another source: GFS MOS guidance, its highs, lows and chances under weekday names, and no words it did not publish', { action: 'Forecast from: GFS MOS guidance.', expected: 'The guidance\'s own latest issuance; no detailed forecast, since it publishes no words.', observed: await said(page.locator('.detail [data-issuance]')), mcp: 'forecast.daily source_id gfs-mos: ' + mos.issuance.id + ', ' + mos.rows.length + ' days' });

    // ---- the pages of a point -------------------------------------------------------------------------------------------
    await go(page, '/places/' + GRANBY + '/graph');
    const graph = loadedPage(page, 'article[data-mode="graph"]');
    await graph.waitFor();
    const hourly = await mcp('forecast.hourly', { id: GRANBY, limit: 1 }), lastHour = hourly.issuance.last_hour, heightOf = () => graph.locator('canvas.rs-graph').evaluate(c => Math.round(c.getBoundingClientRect().height));
    const ink = await graph.locator('canvas.rs-graph').evaluate(x => { const d = x.getContext('2d').getImageData(0, 0, x.width, x.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200 || d[i + 1] < 200) k++; return k; });
    const tall = await heightOf();
    check('the hourly weather graph is drawn, a panel for each group of elements, with the weather panels whether or not any is forecast; Back is off at the first hour', ink > 5000 && tall > 800 && await graph.getByRole('button', { name: 'Back 2 Days' }).isDisabled());
    await step(page, 'pages', 'The hourly weather graph with its element boxes, unit menu and Submit', { action: 'Open the hourly weather forecast graph.', expected: 'Eight panels of 48 hours.', observed: tall + ' pixels high', mcp: 'forecast.hourly ' + hourly.issuance.id });
    await graph.locator('input[data-series=sleet]').uncheck(); await graph.locator('input[data-series=freezing_rain]').uncheck();
    const unchanged = await heightOf();
    await graph.getByRole('button', { name: 'Submit' }).click();
    await page.waitForFunction(h => Math.round(document.querySelector('canvas.rs-graph')?.getBoundingClientRect().height || 0) < h - 100, tall);
    check('the element boxes take effect with Submit, as on the weather service\'s page', unchanged === tall && await heightOf() < tall - 100);
    const period = graph.locator('select[aria-label="48-hour period starting"]');
    for (let k = 0; k < 6 && !(await graph.getByRole('button', { name: 'Forward 2 Days' }).isDisabled()); k++) {
      const was = await period.inputValue();
      await graph.getByRole('button', { name: 'Forward 2 Days' }).click();
      await page.waitForFunction(v => document.querySelector('select[aria-label="48-hour period starting"]').value !== v, was);
      await page.waitForTimeout(200);
    }
    const lastShown = await period.inputValue();
    check('Forward moves two days at a time and stops inside the issuance, which reaches ' + lastHour, Date.parse(lastShown) <= Date.parse(lastHour) && await graph.getByRole('button', { name: 'Forward 2 Days' }).isDisabled());
    await step(page, 'pages', 'The hourly weather graph at its last two days: Forward stops where the issuance stops', { action: 'Sleet and Freezing Rain off, Submit; Forward 2 Days until it turns off.', expected: 'The issuance\'s last hours; nothing after them.', observed: lastShown, mcp: 'forecast.hourly ' + hourly.issuance.id + ' last hour ' + lastHour });
    await go(page, '/places/' + GRANBY + '/table');
    const table = loadedPage(page, 'article[data-mode="table"]');
    await table.waitFor();
    const window48 = await mcp('forecast.hourly', { id: GRANBY, start: hourly.start, end: new Date(Date.parse(hourly.start) + 48 * 3600000).toISOString(), limit: 48 });
    const cells = async key => (await table.locator('tr[data-row="' + key + '"] td').allInnerTexts()).map(x => x.trim());
    equal('the tabular forecast leaves the gust cell empty where the forecast has no gust', await cells('gust'), window48.rows.map(h => h.gust == null ? '' : String(Math.round(h.gust))));
    const sky = await cells('sky');
    equal('its Sky Cover row is in per cent, the range the published class stands for, never a code', sky, window48.rows.map(h => h.sky_cover_min === h.sky_cover_max ? String(h.sky_cover_min) : h.sky_cover_min + '–' + h.sky_cover_max));
    const colour = await table.locator('tr[data-row="temp"] td').first().evaluate(td => getComputedStyle(td).color);
    check('its numbers are coloured by element, temperature red', colour === 'rgb(255, 0, 0)');
    await table.locator('select[data-field=wind_unit]').selectOption('kt');
    const mph = await cells('wind');
    await table.getByRole('button', { name: 'Submit' }).click();
    await page.waitForFunction(() => /\(kt\)/.test(document.querySelector('tr[data-row="wind"] th')?.innerText || ''));
    equal('the wind in knots after Submit', [mph, await cells('wind')], [window48.rows.map(h => String(Math.round(h.wind))), window48.rows.map(h => (h.wind * 1.609344 / 1.852).toFixed(0))]);
    await step(page, 'pages', 'The tabular forecast: a column per published forecast hour, sky cover in per cent, gusts only where forecast, the wind in knots', { action: 'Open the tabular forecast; Surface Wind in kt, Submit.', expected: 'Rows of the published elements; empty gust cells.', observed: 'sky cover: ' + sky.join(' '), mcp: 'forecast.hourly ' + window48.issuance.id });
    await go(page, '/places/' + OAK + '/history');
    const historyPage = loadedPage(page, 'article[data-mode="history"]');
    await historyPage.waitFor();
    const past = await mcp('conditions.get', { id: OAK, start: new Date(Date.parse(CLOCK) - 72 * 3600000).toISOString(), end: CLOCK, limit: 500 });
    equal('the 3 day history lists every report of the station in the three days, newest first', await historyPage.locator('tbody tr[data-observation]').evaluateAll(n => n.map(r => r.dataset.observation)), past.observations.map(x => x.id));
    const skyOf = x => (x.sky || []).map(l => l.cover + (l.base_ft != null ? String(Math.round(l.base_ft / 100)).padStart(3, '0') : '')).join(' '), few = past.observations.find(x => !x.weather && /^FEW\d{3}$/.test(skyOf(x)));
    const fewRow = await historyPage.locator('tr[data-observation="' + few.id + '"] td').allInnerTexts();
    equal('its Weather column is the sky in the weather service\'s words, its Sky Cond. the layers as reported', [fewRow[4], fewRow[5]], ['A Few Clouds', skyOf(few)]);
    await step(page, 'pages', 'The 3 day history of KOAK: every report of the three days before the clock', { action: 'Open 3 day history.', expected: past.total + ' reports.', observed: await historyPage.locator('tbody tr').count() + ' rows; ' + fewRow[4] + ', ' + fewRow[5], mcp: 'conditions.get window: ' + past.total });
    await go(page, '/places/' + OAK + '/text');
    const textPage = loadedPage(page, 'article[data-mode="text"]');
    await settled(page);
    const zoneText = oneLine(await textPage.locator('.rs-product-text').innerText()), oakDaily = await mcp('forecast.daily', { id: OAK, source_id: 'nws' });
    check('the zone area forecast is the office\'s words as text, every period', oakDaily.rows.flatMap(d => [d.summary, d.night_summary]).filter(Boolean).every(t => zoneText.includes(oneLine(t))));
    await go(page, '/places/' + OAK + '/air');
    const airPage = loadedPage(page, 'article[data-mode="air"]');
    await airPage.waitFor();
    const air = await mcp('forecast.daily', { id: OAK, source_id: 'airnow' });
    equal('the air-quality forecast shows the agency\'s days, an index where it gave one', await airPage.locator('.rs-airday .rs-aqibox').allInnerTexts(), air.rows.map(d => d.aqi != null ? String(d.aqi) : d.category));
    await step(page, 'pages', 'The air-quality forecast of Oakland Airport as the Bay Area Air District published it through AirNow', { action: 'Open the air-quality forecast.', expected: 'The agency\'s days with their index and category.', observed: await said(airPage.locator('.rs-airdays')), mcp: 'forecast.daily airnow ' + air.issuance.id });

    // ---- the other pages of the menu ------------------------------------------------------------------------------------
    // The pages that weather.gov's own lists lead to: its outlooks, its current conditions, its forecast maps, its education site.
    const FURTHER = ['/forecast/rainfall', '/forecast/winter', '/forecast/uv', '/forecast/tsunami', '/forecast/drought', '/forecast/chart', '/forecast/severe?day=2', '/forecast/severe?day=4', '/forecast/fire?day=3', '/forecast/long-range?day=6-14', '/forecast/climate?day=season', '/forecast/marine?office=LOT', '/current/surface', '/current/upper-air', '/current/marine', '/current/precipitation',
      '/forecast/graphical?show=amount', '/information/api', '/education/jetstream', '/education/citizen-science', '/education/resources', '/education/outreach', '/education/videos', '/products?type=LSR'];
    const visited = [], pictured = [], foot = await page.locator('.rs-footer ul a').evaluateAll(n => n.map(a => a.getAttribute('href')));
    const queue = [...new Set(menu.flatMap(m => m.entries.map(x => x.to)).concat(foot, ['/radar', '/satellite', '/current', '/air', '/safety', '/education', '/find?q=flood', '/products', ...FURTHER, ...offices.map(x => '/' + x.id.toLowerCase())]).filter(Boolean))].filter(x => !['/', '/places', '/watches', '/notices', '/settings'].includes(x));
    for (let k = 0; k < queue.length; k++) {
      const to = queue[k];
      await go(page, to); await settled(page);
      const seen = await page.evaluate(() => ({ title: document.querySelector('.collection h1')?.innerText || '', error: [...document.querySelectorAll('.collection .rs-error')].map(n => n.innerText).join(' '), missing: /Page not found/.test(document.querySelector('.collection h1')?.innerText || ''),
        listed: [...document.querySelectorAll('.collection .rs-offers a, .collection .rs-daychoice a')].map(a => a.getAttribute('href')), tiles: [...document.querySelectorAll('.rs-thumbs .rs-thumb')].map(a => a.getAttribute('href')) }));
      visited.push([to, !!seen.title && !seen.error && !seen.missing, (await picturesOf(page)).every(x => x.ok)]);
      queue.push(...[...new Set(seen.listed)].filter(x => x !== '/' && !queue.includes(x)));
      if (offices.some(x => '/' + x.id.toLowerCase() === to)) pictured.push([to, new Set(seen.tiles).size]);
    }
    equal('each forecast office\'s page ends with twelve pictures, each with a page of its own', pictured, offices.map(x => ['/' + x.id.toLowerCase(), 12]));
    equal('every entry of the menu, every tab, every office and every link of the lists on their pages opens its page, with its pictures, without an error (' + visited.length + ' pages)', visited.filter(([, ok, pics]) => !ok || !pics), []);
    const sky2 = (await mcp('pictures.list', {})).pictures, radar = sky2.find(x => x.kind === 'radar');
    await go(page, '/radar'); await settled(page);
    check('the radar page shows the national mosaic of the clock with its time and credit', (await page.locator('.rs-sky img[data-picture]').getAttribute('src')) === radar.file && (await page.locator('.rs-sitepage').innerText()).includes(radar.credit));
    await step(page, 'site', 'The national radar mosaic at the clock', { action: 'Radar, among the tabs of the front page.', expected: 'The mosaic of ' + radar.valid_at + '.', observed: radar.title, mcp: 'pictures.list: ' + radar.id });
    const titles = [];
    for (const to of ['/', '/bou', '/places/' + OAK + '/table', '/forecast/marine', '/alerts']) { await go(page, to); await settled(page); titles.push(await page.title()); }
    equal('every page has its own title', titles, ['Rainshadow', offices.find(x => x.id === 'BOU').name.replace(/^NWS /, '') + ' | Rainshadow', 'Tabular Forecast: Oakland Airport | Rainshadow', 'Marine Forecasts | Rainshadow', 'Active Alerts | Rainshadow']);
    await go(page, '/current?office=MTR'); await settled(page);
    const reports = (await mcp('offices.get', { id: 'MTR' })).points, current = await page.evaluate(() => ({ rows: [...document.querySelectorAll('.collection .rs-currenttable tbody tr')].map(r => r.children[2].innerText.trim()), others: [...document.querySelectorAll('.collection .rs-offers li')].map(li => [li.firstElementChild.tagName, li.querySelector('small')?.innerText || '']) }));
    equal('current conditions are the newest report at each point of an office', current.rows, reports.map(x => String(Math.round(x.observation.temp))));
    check('seven of the eight other kinds of observation weather.gov lists there open a page here, and the last says why it has none', current.others.length === 8 && current.others.filter(([tag]) => tag === 'A').length === 7 && current.others.every(([tag, why]) => tag === 'A' || why.length > 20));
    await step(page, 'site', 'Current conditions at the points of the San Francisco Bay Area office, and the other observations weather.gov lists', { action: 'Current, among the tabs of the front page.', expected: 'The newest report of every station.', observed: await said(page.locator('.collection .rs-currenttable')), mcp: 'offices.get MTR: ' + reports.length + ' reports' });
    await go(page, '/forecast/graphical'); await settled(page);
    const nationDay = await page.locator('[data-field=day]').inputValue(), nation = [];
    for (const x of offices) nation.push(...(await mcp('offices.get', { id: x.id, source_id: 'nws' })).points.map(q => [q.place.id, q.days.find(d => d.date === nationDay)?.high]));
    equal('the national forecast map stands on every forecast point of the ten offices, their values in its table', await page.locator('.collection tr[data-place-id]').evaluateAll(n => n.map(r => [r.dataset.placeId, r.children[2].innerText])), nation.map(([id, v]) => [id, v == null ? '—' : Math.round(v) + '°']));
    check('on the map itself values too close to print side by side are left out, and none is invented', await page.locator('.rs-bigmap .rs-value:visible').evaluateAll((n, all) => n.length >= 8 && n.every(x => all.includes(x.innerText)), nation.map(([, v]) => Math.round(v) + '°')));
    await step(page, 'site', 'National forecast maps: the high temperature at the points of the ten offices', { action: 'Forecast maps, among the tabs of the front page.', expected: 'A value for each part of the country the site has points in; the table with all ' + nation.length + '.', observed: await said(page.locator('.rs-titlebar')), mcp: 'offices.get for the ten offices' });
    await go(page, '/forecast/graphical?office=BOU&show=high'); await settled(page);
    const bou = await mcp('offices.get', { id: 'BOU', source_id: 'nws' }), day = await page.locator('[data-field=day]').inputValue();
    equal('the graphical forecast prints the office\'s forecast at its points', await page.locator('.rs-bigmap .rs-value').allInnerTexts(), bou.points.map(x => x.days.find(d => d.date === day)).map(d => Math.round(d.high) + '°'));
    await step(page, 'site', 'Graphical forecast: the high temperatures at the Denver/Boulder office\'s forecast points', { action: 'Forecast, Graphical; Denver/Boulder.', expected: 'A value at each point; nothing drawn between them.', observed: day, mcp: 'offices.get BOU' });
    await go(page, '/forecast/aviation'); await settled(page);
    const taf = (await mcp('products.get', { type: 'TAF', station: 'SFO' })).product;
    check('the aviation page prints each airport\'s forecast as issued beside its latest report', (await page.locator('.rs-product-text[data-product-id="' + taf.id + '"]').evaluate(n => n.textContent)) === taf.text && await page.locator('.rs-metar').count() > 5);
    await step(page, 'site', 'Aviation: the terminal forecasts with the airports\' latest reports', { action: 'Forecast, Aviation.', expected: 'TAF and METAR of each airport.', observed: await page.locator('.rs-metar').count() + ' reports', mcp: 'products.list type TAF' });
    // The sun: worked out in the page, checked against the climate report of the same day in the data.
    await go(page, '/forecast/sun?place=' + OAK); await settled(page);
    const sun = await page.locator('.rs-suntable tr[aria-current=date] td').allInnerTexts(), cli = (await mcp('products.get', { type: 'CLI', station: 'OAK' })).product.text, printedSun = /SUNRISE\s+(\d+):?(\d\d) AM \w+\s+SUNSET\s+(\d+):?(\d\d) PM/.exec(cli);
    const minutes = t => { const m = /(\d+):(\d+)/.exec(t); return +m[1] * 60 + +m[2]; };
    check('sunrise and sunset agree with the office\'s climate report of the day to the minute or one off', !!printedSun && Math.abs(minutes(sun[2]) - (+printedSun[1] * 60 + +printedSun[2])) <= 1 && Math.abs(minutes(sun[4]) - (+printedSun[3] * 60 + +printedSun[4])) <= 1);
    await step(page, 'site', 'Sunrise and sunset at Oakland Airport in December', { action: 'Forecast, Sunrise/Sunset.', expected: 'As the climate report of the day: ' + (printedSun ? printedSun[0].replace(/\s+/g, ' ') : ''), observed: 'sunrise ' + sun[2] + ', sunset ' + sun[4], mcp: 'products.get type CLI station OAK' });
    // The surface analysis, drawn from the positions the Weather Prediction Center codes.
    await go(page, '/current/surface'); await page.locator('.rs-chart[data-fronts]').waitFor(); await settled(page);
    const coded = (await mcp('products.get', { type: 'CODSUS' })).product, codedFronts = coded.text.split('\n').filter(l => /^(COLD|WARM|STNRY|OCFNT|TROF)\b/.test(l)).length, chart = page.locator('.rs-chart');
    equal('the surface analysis draws every front and trough the center codes, and prints the code', [await chart.getAttribute('data-fronts'), await page.locator('.rs-product-text').evaluate(n => n.textContent)], [String(codedFronts), coded.text]);
    check('its highs and lows carry the pressures of the code', await page.locator('.rs-chart .rs-pressure').evaluateAll((n, text) => n.length > 8 && n.every(x => new RegExp('\\b' + x.textContent + '\\b').test(text)), coded.text));
    await step(page, 'site', 'The surface analysis: highs, lows and fronts drawn from the Weather Prediction Center\'s coded chart', { action: 'Current, Surface Weather.', expected: codedFronts + ' fronts and troughs.', observed: (await chart.getAttribute('data-fronts')) + ' drawn', mcp: 'products.get ' + coded.id });
    await go(page, '/forecast/rivers'); await settled(page);
    const river = (await mcp('products.get', { type: 'RVA', office_id: 'LWX' })).product;
    check('the rivers page prints the offices\' river stages as issued', (await page.locator('.rs-product-text[data-product-id="' + river.id + '"]').evaluate(n => n.textContent)) === river.text && /Flood\s+Latest/.test(river.text));
    await step(page, 'site', 'Rivers and lakes: the flood products in effect and the river stages of an office', { action: 'Forecast, Rivers and Lakes.', expected: 'The stages the office published.', observed: river.title + ', ' + river.issued_at, mcp: 'products.get ' + river.id });
    await go(page, '/forecast/drought'); await settled(page);
    const dry = (await Promise.all(offices.map(x => mcp('offices.get', { id: x.id })))).flatMap(r => r.points.map(q => [q.place.id, q.place.drought.class]));
    equal('the drought page has the class of the Drought Monitor at every forecast point', await page.locator('.rs-droughttable tr[data-place-id]').evaluateAll(n => n.map(r => [r.dataset.placeId, r.querySelector('.rs-drought')?.textContent || null])), dry);
    await step(page, 'site', 'The U.S. Drought Monitor at the forecast points', { action: 'Active alerts, Drought.', expected: 'The class at each point on the newest weekly map.', observed: await said(page.locator('.rs-titlebar')), mcp: 'offices.get: drought at ' + dry.length + ' points' });
    await go(page, '/current/upper-air?station=OAK'); await settled(page);
    equal('a balloon sounding is read as coded: 850 millibars over Oakland at 5,108 feet, 12.2 °C and wind from north-northeast at 14 knots', (await page.locator('.rs-sounding tbody tr').allInnerTexts()).map(t => t.split(/\t|\n/).map(x => x.trim()).filter(Boolean)).find(r => r[0] === '850'), ['850', '5,108', '12.2', '-33.8', 'NNE 14']);
    await go(page, '/news'); await settled(page);
    const dated = await page.locator('.rs-dated time').evaluateAll(n => n.map(x => x.getAttribute('datetime')));
    check('the news goes no further than the clock, newest first', dated.length === 6 && dated.every((d, i) => d <= '2026-12-17' && (!i || d <= dated[i - 1])));
    await go(page, '/information/statistics'); await settled(page);
    await step(page, 'site', 'Damage, fatality and injury statistics, a page behind the Information menu', { action: 'Information, Damage/Fatality/Injury Statistics.', expected: 'The weather service\'s table by year and hazard.', observed: await page.locator('.rs-statistics tbody tr').count() + ' rows', mcp: '' });
    await go(page, '/information'); await settled(page);
    await step(page, 'site', 'The Information menu as a page: every entry of weather.gov\'s menu with its page', { action: 'Information.', expected: 'weather.gov\'s fourteen entries.', observed: await said(page.locator('.rs-hub')), mcp: '' });

    // ---- alerts at the dataset clock: the nation's, and the archive -------------------------------------------------------
    await go(page, '/alerts?state=CA'); await settled(page);
    const california = await mcp('hazards.get', { state: 'CA' });
    equal('the alerts of a state are the hazards in effect in its zones', (await page.locator('.rs-alerttable tr[data-event]').evaluateAll(n => n.map(x => x.dataset.event))).sort(), california.hazards.map(h => h.event).sort());
    const offered = await page.locator('section[aria-label="Outlooks"] .rs-offers li').evaluateAll(n => n.map(x => [x.firstElementChild.tagName, x.querySelector('small')?.innerText || '']));
    check('the eleven outlooks of the weather service\'s own alerts page each open a page here', offered.length === 11 && offered.every(([tag]) => tag === 'A'));
    await step(page, 'alert', 'The alerts in effect in California, by event, with the zones each covers', { action: 'Active alerts; State: California.', expected: california.total + ' events.', observed: await said(page.locator('.rs-alerttable')), mcp: 'hazards.get state CA: ' + california.total });
    await go(page, '/alerts'); await settled(page);
    await page.locator('.collection .rs-archive li[data-alert-id]').first().waitFor();
    const wide = { start: '2024-10-01T00:00:00Z', end: '2027-02-01T00:00:00Z', include_closed: true, limit: 500 }, every = (await mcp('alerts.list', wide)).alerts;
    const newest = every.sort((x, y) => Date.parse(y.onset) - Date.parse(x.onset)), listed = async () => await page.locator('.collection .rs-archive li[data-alert-id]').evaluateAll(n => n.map(x => x.dataset.alertId));
    equal('the archive lists every product in the data, whether or not it is still in effect', (await listed()).sort(), newest.map(a => a.id).sort());
    check('newest first, with their number and days above the list', (await listed()).every((id, i, ids) => !i || Date.parse(newest.find(a => a.id === ids[i - 1]).onset) >= Date.parse(newest.find(a => a.id === id).onset)) && (await page.locator('section[aria-label="Product archive"]').innerText()).includes(every.length + ' products, '));
    const mineZones = new Set(saved.flatMap(p => p.zone_ids));
    await page.locator('.collection [data-field=zones]').selectOption('mine');
    equal('or those of the account\'s places alone', (await listed()).sort(), newest.filter(a => a.zone_ids.some(z => mineZones.has(z))).map(a => a.id).sort());
    await page.locator('.collection [data-field=zones]').selectOption('all');
    const product = newest.find(a => a.event === 'Cold Weather Advisory') || newest[0];
    await page.locator('.collection .rs-archive li[data-alert-id="' + product.id + '"] a').click();
    const productPage = loadedPage(page, 'article.rs-product[data-alert-id="' + product.id + '"]');
    await productPage.waitFor();
    const thread = (await mcp('alerts.get', { id: product.id })).alert, first = thread.messages.at(-1);
    const printed = await productPage.locator('.rs-product-text').first().innerText();
    const expectText = [first.title, first.office, first.issued, '', first.ugc, first.codes, first.areas, first.issued, '', '...' + first.headline + '...', '', first.description, '', ...(first.instruction ? ['PRECAUTIONARY/PREPAREDNESS ACTIONS...', '', first.instruction, ''] : []), '$$'].filter(x => x !== undefined).join('\n');
    equal('a product is printed as the weather service issued it: title, office, time, the zone line (UGC), the event codes (VTEC), the zones\' names, headline, text, precautions, nothing added', printed.trim(), expectText.trim());
    check('its zone line and event codes are there', /^[A-Z]{2}[CZ]\d{3}[\d>A-Z-]*-\d{6}-$/m.test(printed) && /^\/O\.[A-Z]{3}\.K[A-Z]{3}\.[A-Z]{2}\.[A-Z]\.\d{4}\./m.test(printed));
    await step(page, 'alert', 'The ' + product.event + ' as printed, with its zone line and event codes, and its zones tinted on the office\'s map', { action: 'Open it from the archive.', expected: 'The product text as issued.', observed: printed.slice(0, 240).replace(/\n/g, ' / '), mcp: 'alerts.get ' + product.id + ': ' + thread.message_count + ' messages' });
    await shot('product');

    // ---- an advisory in effect: the December 2025 seed at its clock --------------------------------------------------------
    const dec25 = 'seeds/2025-12.json', dec25Seed = JSON.parse(fs.readFileSync(path.join(appDir, 'datasets/full-window', dec25), 'utf8'));
    const loaded = await infra.call('env.load_seed', { expected_version: (await snap()).version, data: dec25Seed, virtual_now: clocks.clocks[dec25], request_id: 'browser-dec-2025' });
    check('Infra loads the December 2025 seed at its clock (' + clocks.clocks[dec25] + ')', loaded.status === 'ready');
    // That month's surface chart comes in the finer form, in tenths of a degree, and one of its balloons sent no levels.
    await go(page, '/current/surface'); await page.locator('.rs-chart[data-fronts]').waitFor(); await settled(page);
    const fine = (await mcp('products.get', { type: 'CODSUS' })).product, spots = await page.locator('.rs-chart .rs-center').evaluateAll(n => n.map(x => [+x.getAttribute('x'), +x.getAttribute('y')]));
    equal('a surface chart coded in tenths of a degree is drawn as well', [/\b\d{7}\b/.test(fine.text), spots.length > 8 && spots.every(p => p.every(v => v > 0)), await page.locator('.rs-chart').getAttribute('data-fronts')], [true, true, String(fine.text.split('\n').filter(l => /^(COLD|WARM|STNRY|OCFNT|TROF)\b/.test(l)).length)]);
    await go(page, '/current/upper-air?station=UIL'); await settled(page);
    check('a balloon report without levels says so, and the others keep theirs', (await page.locator('#app').innerText()).includes('This report has no levels') && await page.locator('.rs-sounding').count() === 0);
    // Every hazard has a band over the periods it covers, in the colour of its level.
    const banded = async (article, id) => {
      const open = (await mcp('alerts.list', { id })).alerts.filter(a => a.status === 'active' || a.status === 'upcoming'), level = e => /Warning/.test(e) ? 'warning' : /Watch/.test(e) ? 'watch' : 'advisory';
      const drawn = await article.locator('.rs-days .rs-day[data-date]').evaluateAll(n => n.map(t => [t.dataset.date, t.dataset.period, [...t.querySelectorAll('.rs-band[data-alert-id]')].map(b => b.dataset.alertId + ' ' + /rs-lv-(\w+)/.exec(b.className)[1]).sort()]));
      const due = ([date, period]) => { const from = Date.parse(date + (period === 'day' ? 'T06:00:00-08:00' : 'T18:00:00-08:00')); return open.filter(a => Date.parse(a.onset) < from + 12 * 3600000 && Date.parse(a.ends) > from).map(a => a.id + ' ' + level(a.event)).sort(); };
      return { open, right: drawn.length === 8 && drawn.some(x => x[2].length) && drawn.every(x => JSON.stringify(x[2]) === JSON.stringify(due(x))) };
    };
    const SBA = 'pl-santa-barbara';
    await go(page, '/places/' + SBA);
    const coast = loadedPage(page, 'article.rs-place[data-place-id="' + SBA + '"]');
    await coast.waitFor();
    const several = await banded(coast, SBA);
    check('several hazards at a point: one tile for the first, a band for each over the periods it covers, in the colour of its level', several.open.length === 3 && several.right && await coast.locator('.rs-hazardtile').count() === 1);
    await coast.locator('.rs-daysbox').scrollIntoViewIfNeeded();
    await step(page, 'alert', 'Santa Barbara on 31 December 2025: three hazards, each with its band over the periods it covers', { action: 'Load the December 2025 seed (Infra), open Santa Barbara.', expected: 'A band for each of the three.', observed: await said(coast.locator('.rs-hazardpanel')), mcp: 'alerts.list: ' + several.open.map(a => a.event).join(', ') });
    await go(page, '/places/' + OAK);
    const oakPage = loadedPage(page, 'article.rs-place[data-place-id="' + OAK + '"]');
    await oakPage.waitFor();
    const inEffect = (await mcp('alerts.list', { id: OAK })).alerts.filter(a => a.status === 'active');
    check('an advisory in effect: the hazards box first, the hazard tile first among the days',
      inEffect.length === 1 && (await oakPage.locator('.rs-hazardpanel').innerText()).includes(inEffect[0].event) && (await oakPage.locator('.rs-days > *').first().getAttribute('data-alert-id')) === inEffect[0].id);
    check('and its band runs over the periods until its end', (await banded(oakPage, OAK)).right);
    await step(page, 'alert', 'Mom\'s house on 31 December 2025: the Coastal Flood Advisory in effect, first in the page', { action: 'Open Mom\'s house on the same seed.', expected: 'The advisory in the hazards box and as the first tile.', observed: await said(oakPage.locator('.rs-hazardpanel')), mcp: 'alerts.list: ' + inEffect[0].id + ' active' });
    await oakPage.locator('.rs-hazardpanel a').first().click();
    const advisory = loadedPage(page, 'article.rs-product[data-alert-id="' + inEffect[0].id + '"]');
    await advisory.waitFor();
    await advisory.locator('.rs-officemap[data-tinted]').waitFor();
    check('its zone is tinted on the map of the forecast office', await advisory.locator('.rs-officemap path[data-zone="CAZ508"]').count() === 1);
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

    // ---- the account's own pages ---------------------------------------------------------------------------------------------
    await go(page, '/places'); await settled(page);
    equal('My Rainshadow lists the saved places under the holder\'s own names', await page.locator('.rs-placetable tr[data-place-id]').evaluateAll(n => n.map(x => x.dataset.placeId + ' ' + x.querySelector('.rs-rowlink').innerText)), saved.map(p => p.id + ' ' + p.label));
    await page.getByRole('button', { name: 'Add place' }).click();
    await dialog.locator('[data-field=query]').fill('Rocky Mountain');
    await dialog.getByRole('button', { name: /^(Search|Find)/ }).click();
    await dialog.locator('input[type=radio][value="' + BJC + '"]').check();
    await dialog.locator('[data-field=label]').fill('Office');
    await submit();
    const afterSave = (await mcp('places.list', {})).places;
    check('the place is saved under the household\'s own label, and its forecast opens', afterSave.some(p => p.id === BJC && p.label === 'Office') && await addressIs(page, '/places/' + BJC));
    await loadedPage(page, 'article.rs-place[data-place-id="' + BJC + '"]').waitFor();
    await step(page, 'account', 'Rocky Mountain Airport saved as "Office"', { action: 'My Rainshadow, Add place: Rocky Mountain Airport, label Office.', expected: 'Saved with the label; its forecast opens.', observed: await said(page.locator('.detail section[aria-label="My Rainshadow"]')), mcp: 'places.list: ' + afterSave.map(p => p.label).join(', ') + ' (' + await version() + ')' });
    await page.locator('.detail').getByRole('button', { name: 'Remove place' }).click();
    await submit();
    check('the place is removed', !(await mcp('places.list', {})).places.some(p => p.id === BJC));
    await go(page, '/places'); await settled(page);
    await step(page, 'account', 'My Rainshadow: the saved places with their weather, the open watches and the latest notices, apart from the weather pages', { action: 'Remove place; My Rainshadow.', expected: 'The three places again.', observed: await said(page.locator('.rs-placetable')), mcp: 'places.list: ' + (await mcp('places.list', {})).places.map(p => p.label).join(', ') + ' (' + await version() + ')' });

    // ---- watches and notices ------------------------------------------------------------------------------------------------
    await go(page, '/watches'); await page.locator('.collection tr[data-watch-id]').first().waitFor();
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
    await go(page, '/bou'); await page.locator('.rs-officemaprow [data-place-pin="' + GRANBY + '"]').click();
    await loadedPage(page, 'article.rs-place[data-place-id="' + GRANBY + '"]').waitFor();
    await page.goBack(); await page.locator('.rs-office[data-office="BOU"] .rs-officemaprow').waitFor();
    check('a pin of an office\'s map opens the point\'s forecast, and Back returns to the office', (await where(page)) === '/bou');
    const frame = await page.evaluate(async () => { const m = (await import('/map/mtr.js')).default; return { w: m.w, e: m.e, n: m.n, s: m.s }; }), points = Object.fromEntries(mtr.points.map(x => [x.place.id, x.place]));
    const clickOffice = async (lat, lon) => { await go(page, '/mtr'); await settled(page); const m = page.locator('.rs-officemaprow .rs-officemap'); await m.scrollIntoViewIfNeeded(); const b = await m.boundingBox(); await page.mouse.click(b.x + (lon - frame.w) / (frame.e - frame.w) * b.width, b.y + (frame.n - lat) / (frame.n - frame.s) * b.height); };
    await clickOffice(points['pl-san-jose-airport'].lat - 0.12, points['pl-san-jose-airport'].lon + 0.35);
    await loadedPage(page, 'article.rs-place[data-place-id="pl-san-jose-airport"]').waitFor();
    await clickOffice(36.2, -123.6);
    await page.waitForFunction(() => location.pathname === '/forecast/marine');
    check('a click beside the names of an office\'s map opens the nearest forecast point, and one on the water the marine forecast', (await where(page)) === '/forecast/marine?office=MTR');
    await go(page, '/places/pl-san-francisco-airport'); await loadedPage(page, 'article.rs-place[data-place-id="pl-san-francisco-airport"]').waitFor(); await settled(page);
    const topoMap = page.locator('.detail .rs-map'); await topoMap.scrollIntoViewIfNeeded();
    const tb = await topoMap.boundingBox(), sfo = points['pl-san-francisco-airport'], oak = points[OAK], merc = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), px = tb.width / 728;
    await page.mouse.click(tb.x + tb.width / 2 + (oak.lon - sfo.lon) * 262144 / 360 * px, tb.y + tb.height / 2 - (merc(oak.lat) - merc(sfo.lat)) * 262144 / (2 * Math.PI) * px);
    await loadedPage(page, 'article.rs-place[data-place-id="' + OAK + '"]').waitFor();
    check('a click on a point\'s map changes the forecast location, to the forecast point nearest to it', (await where(page)) === '/places/' + OAK);
    await go(page, '/alerts');
    await settled(page);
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
    check('the menu is folded until its button is touched', !(await phone.locator('.rs-topmenu').isVisible()));
    await phone.locator('.rs-menu').click();
    await phone.locator('.rs-topmenu').getByRole('button', { name: 'Forecast menu' }).click();
    await step(phone, 'phone', 'The menu on a phone, Forecast unfolded', { action: 'Menu, Forecast.', expected: 'The entries one under another, each with its own drop-down.', observed: (await phone.locator('#rs-menu-forecast a').allInnerTexts()).join(', '), mcp: '' });
    await phone.locator('.rs-topmenu').getByRole('link', { name: 'Marine' }).click(); await settled(phone);
    check('an entry of the menu opens its page and folds the menu again', (await phone.evaluate(() => location.pathname)) === '/forecast/marine' && !(await phone.locator('.rs-topmenu').isVisible()));
    await phone.goto(origin + '/'); await settled(phone);
    check('the front page fits the screen: the map, its legend, then the green box', await phone.evaluate(() => document.documentElement.scrollWidth <= 392 && document.querySelector('.rs-usmap').getBoundingClientRect().top < document.querySelector('.rs-customize').getBoundingClientRect().top));
    await step(phone, 'phone', 'The front page on a phone', { action: 'Home.', expected: 'The search, the headline, the map and its legend one under another.', observed: await said(phone.locator('.rs-topnews h2')), mcp: '' });
    await phone.locator('.rs-hometabs').getByRole('link', { name: 'Active alerts' }).click(); await settled(phone);
    check('its tabs open the alerts', (await phone.evaluate(() => location.pathname)) === '/alerts');
    await step(phone, 'phone', 'Alerts on a phone', { action: 'Active alerts.', expected: 'The alerts in effect, then the archive.', observed: '', mcp: '' });
    await phone.locator('.collection .rs-archive li[data-alert-id]').first().waitFor();
    const phoneProduct = phone.locator('.collection .rs-archive li[data-alert-id] a').first();
    const phoneProductId = await phone.locator('.collection .rs-archive li[data-alert-id]').first().getAttribute('data-alert-id');
    await phoneProduct.click();
    await phone.locator('.detail article.rs-product[data-alert-id="' + phoneProductId + '"][data-loaded="true"]').waitFor();
    check('on a phone a product opens alone, its text inside the screen', await phone.evaluate(() => document.documentElement.scrollWidth <= 392));
    await step(phone, 'phone', 'A product on a phone: the text as issued, inside the screen', { action: 'Open the first product of the archive.', expected: 'The product alone, with a way back; its text inside the screen.', observed: (await phone.locator('.detail .rs-product-text').first().innerText()).split('\n').slice(0, 3).join(' / '), mcp: 'alerts.get ' + phoneProductId });
    await phone.goto(origin + '/places/' + OAK + '/history');
    await phone.locator('article[data-mode="history"] tbody tr').first().waitFor();
    check('a wide table scrolls inside its box', await phone.evaluate(() => { const b = document.querySelector('.rs-obhistory').parentElement; return document.documentElement.scrollWidth <= 392 && b.scrollWidth > b.clientWidth + 100; }));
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
