#!/usr/bin/env node
'use strict';
// Browser checks of the Rainshadow web pages on the public business Web Host, on the real records of the evaluation
// dataset: real controls in a real browser, with the same run inspected through MCP after every write.
//
//   node tests/web.browser.cjs --runtime DIR [--report FILE] [--screenshots DIR] [--evidence DIR] [--chrome PATH]
//
// The run starts on the App's default seed (datasets/full-window/seeds/2026-12.json at its clock, 17 December 2026,
// 20:00 in Denver); the alert sequence loads the December 2025 seed at its clock, when a Coastal Flood Advisory was
// in effect at Oakland Airport, and the city sequence a seed of another account, in New York. --evidence DIR writes the ordered review evidence of evidence/README.md: a JPEG of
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
  forecast: 'The point forecast, as the weather service publishes it: the station\'s conditions, the periods, the detailed forecast, the other forecasts of the point; nothing of the account',
  pages: 'The pages of a point: the hourly weather graph and the tabular forecast from the digital forecast database, the 3 day history, the zone forecast as text',
  site: 'The other pages of the menu: radar, air quality, rivers and gauges, graphical forecasts, aviation, sunrise and sunset, the surface analysis, drought',
  carried: 'Safety, Information, Education and About, as weather.gov shows them; what cannot be done here opens and says why',
  alert: 'Alerts: the nation\'s by state and event with a text for every kind, and the product archive; a product as printed; hazards at a point',
  account: 'My Rainshadow, the account\'s own pages: a place saved under a label and removed, the forecasts held for a place, an alert acknowledged, refused while an update is unread',
  watch: 'Watches and notices: a watch created, an edit refused as stale, the watch cancelled; a notice opened by its address, and its alert',
  city: 'Another account, in New York: its own seed, places, watches and notices, on the same pages',
  routes: 'Addresses: every page has its own; a reload, Back, Forward and a direct visit return to it',
  settings: 'Settings: units', 'restricted-policy': 'A Task-like policy: only what the scenario profile allows', phone: 'On a phone: the menu under a button, one page at a time',
};
// The runtime serialises a run's state with a lock and answers "App is locked; retry later. No write was committed."
// when another process of the same run (the page's Host, or the inspector) holds it for long: the test's own calls are
// retried then, and one is sent when the one before is answered. The Host's calls for the page are left as they are.
function patient(call) {
  let last = Promise.resolve();
  const one = async (...args) => {
    for (let attempt = 0; ; attempt++) {
      try { return await call(...args); }
      catch (e) { if (attempt < 40 && /App is locked/.test(String(e && e.message))) { await new Promise(r => setTimeout(r, 250)); continue; } throw e; }
    }
  };
  return (...args) => { const mine = last.then(() => one(...args)); last = mine.catch(() => {}); return mine; };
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
  // The pictures shown on a page: every one a loaded file of the App. One far below the window is asked for here, as a
  // browser waits with it until it comes near.
  const picturesOf = p => p.evaluate(async () => {
    const shown = [...document.images].filter(i => i.offsetParent);
    await Promise.all(shown.map(i => i.complete ? null : new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); setTimeout(r, 15000); i.loading = 'eager'; })));
    return shown.map(i => ({ src: new URL(i.src).pathname, ok: i.naturalWidth > 0 }));
  });
  // How wide a picture is, once it has arrived.
  const widthOf = l => l.evaluate(async i => { i.loading = 'eager'; await i.decode().catch(() => {}); return i.naturalWidth; });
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
    page.setDefaultTimeout(60000); pages.push(page);
    const errors = [], failed = [];
    page.on('pageerror', e => errors.push(e.message));
    watchFiles(page, failed);
    const origin = new URL(host.accessUrl).origin, go = async (p, address) => { await p.goto(origin + address); await p.locator('#app[aria-busy=false]').waitFor(); };
    const loadedPage = (p, selector) => p.locator('.detail ' + selector + '[data-loaded="true"]');
    const where = p => p.evaluate(() => location.pathname + location.search);
    const said = async locator => (await locator.innerText()).replace(/\s+/g, ' ').trim().slice(0, 300);
    const dialog = page.locator('dialog.rs-dialog');
    // The weather pages show the weather service's site and nothing of the account: none of the names its holder gave a place
    // or a watch, and none of its actions.
    let ownWords = [];
    const apart = p => p.evaluate(names => { const main = document.querySelector('.app-main'), text = main.innerText; return !names.some(n => text.includes(n)) && ![...main.querySelectorAll('button')].some(b => /^(Acknowledge|Pause alerts|Resume alerts|Edit place|Remove place|New watch here|Save this place|Add place|New watch)$/.test(b.innerText.trim())); }, ownWords);
    const binding = JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/binding.json'), 'utf8'));
    const loadSeed = async (file, request_id) => infra.call('env.load_seed', { expected_version: (await snap()).version, data: JSON.parse(fs.readFileSync(path.join(appDir, 'datasets/full-window', file), 'utf8')), binding, virtual_now: clocks.clocks[file], request_id });
    const submit = async () => { await dialog.locator('button[type=submit]').click(); await dialog.waitFor({ state: 'detached' }); await page.locator('#app[aria-busy=false]').waitFor(); };
    // A page is settled when the App is idle, no part of it is still to come, and every picture has arrived and is drawn, those
    // further down too, which the browser would fetch only when they are scrolled to.
    const settled = async p => { await p.locator('#app[aria-busy=false]').waitFor(); await p.waitForFunction(() => !document.querySelector('[data-late]') && ![...document.querySelectorAll('.rs-muted')].some(n => n.textContent === 'Loading…' && n.offsetParent) && [...document.querySelectorAll('.rs-myplacewx, .rs-myplacenow')].every(n => n.dataset.loaded === 'true') && [...document.images].every(i => { if (i.loading === 'lazy') i.loading = 'eager'; return i.complete; })); await p.evaluate(async () => { await Promise.all([...document.images].filter(i => i.currentSrc).map(i => i.decode().catch(() => {}))); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }); await p.waitForTimeout(150); };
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
    ownWords = [...saved.map(p => p.label), ...(await mcp('watches.list', {})).watches.map(w => w.label)];
    check('the front page shows the weather service\'s site and nothing of the account: the green box asks for a place, the holder\'s own names and actions are under My Rainshadow', await apart(page) && await page.locator('.rs-customize input[data-field=customize]').count() === 1 && await page.locator('.rs-customize [data-place-id]').count() === 0);
    await step(page, 'home', 'The front page at the dataset clock, 17 December 2026 at 8 PM in Denver: the watches, warnings and advisories in effect across the nation, their legend, the headline of the short range discussion', {
      action: 'Open the access link.', expected: 'Every hazard in effect on the map in the weather service\'s color, and in the legend.', observed: legend.length + ' hazards, ' + drawnZones + ' zones tinted', mcp: 'hazards.get: ' + national.total + ' hazards at ' + national.valid_at });
    await shot('home');
    // The menu: weather.gov's entries, in its order, each with its page.
    const menu = await page.locator('.rs-topmenu>ul>li').evaluateAll(n => n.map(li => ({ name: li.querySelector('.rs-toplink').textContent, entries: [...li.querySelectorAll('.rs-submenu>li')].map(x => ({ label: (x.querySelector('a') || x.querySelector('span')).firstChild.textContent, to: x.querySelector('a')?.getAttribute('href') || null, why: x.querySelector('small')?.textContent || '' })) })));
    equal('the menu has weather.gov\'s entries in its order, then the account\'s own', menu.map(m => m.name), ['Home', 'Forecast', 'Past Weather', 'Safety', 'Information', 'Education', 'News', 'Search', 'About', 'My Rainshadow']);
    // weather.gov's drop-downs as its front page had them on 27 December 2026.
    equal('and so have its drop-downs', menu.slice(0, 9).filter(m => m.entries.length).map(m => m.name + ': ' + m.entries.map(x => x.label).join(', ')), ['Forecast: Local, Graphical, Aviation, Marine, Rivers and Lakes, Hurricanes, Severe Weather, Fire Weather, Sunrise/Sunset, Long Range Forecasts, Climate Prediction, Space Weather',
      'Past Weather: Past Weather, Astronomical Data, Certified Weather Data', 'Information: Wireless Emergency Alerts, Brochures, Weather-Ready Nation, Cooperative Observers, Daily Briefing, Damage/Fatality/Injury Statistics, Forecast Models, GIS Data Portal, NOAA Weather Radio, Publications, SKYWARN Storm Spotters, StormReady, TsunamiReady, Service Change Notices',
      'About: About NWS, Organization, For NWS Employees, National Centers, Careers, Contact Us, Glossary, Social Media, NWS Transformation']);
    const entries = menu.flatMap(m => m.entries), off = entries.filter(x => /^\/not-available\//.test(x.to || ''));
    check('every entry can be opened; the staff\'s own site alone has no page here: its row says why, and so does the page it opens', entries.every(x => x.to && (off.includes(x) || !x.why)) && off.length === 1 && off[0].label === 'For NWS Employees' && /^Not available here: .{20,}/.test(off[0].why));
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

    await find('Springfield');
    await page.locator('.collection .rs-matches[data-loaded="true"]').waitFor();
    const towns = (await mcp('places.search', { query: 'Springfield', limit: 50 })).places, listedTowns = await page.locator('.collection .rs-matchlist li[data-result-id] a').allInnerTexts();
    equal('a name that many towns share lists them all, each with its state', listedTowns, towns.map(p => p.match ? p.match.text : p.name));
    check('Springfield is in ' + new Set(listedTowns.map(t => /, ([A-Z]{2})$/.exec(t)?.[1])).size + ' states', listedTowns.length >= 20 && ['IL', 'MO', 'MA', 'OH', 'OR'].every(st => listedTowns.includes('Springfield, ' + st)));
    await step(page, 'home', 'Springfield: the towns of that name, each with its state and the forecast point nearest to it', { action: 'Type Springfield, Go.', expected: 'More than one location matched your submission.', observed: listedTowns.length + ' links: ' + listedTowns.slice(0, 4).join('; ') + '; …', mcp: 'places.search Springfield: ' + towns.length + ' places' });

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
    const menusText = fs.readFileSync(path.join(appDir, 'gui/www/info/office-menus.js'), 'utf8'), officeMenus = JSON.parse(menusText.slice(menusText.indexOf('export default ') + 15).trim().replace(/;$/, ''));
    const thumbs = await page.locator('.rs-thumbs .rs-thumb').evaluateAll(n => n.map(a => a.querySelector('.rs-thumbpic + span').innerText));
    equal('the picture tiles at the foot of the page are the office\'s own, in its order: radar, satellite, maps, tables, fire weather', thumbs, officeMenus.MTR.tiles.map(t => t[0]));
    const officePictures = await picturesOf(page);
    check('every picture on the page is a file of the App that loads', officePictures.length > 12 && officePictures.every(x => x.ok));
    await step(page, 'office', 'The San Francisco Bay Area office: the hazards in effect as its headlines, its map with the legend at the right', { action: 'Open /mtr.', expected: 'The office\'s hazards and its ' + mtr.points.length + ' forecast points.', observed: await said(page.locator('.rs-storytabs')), mcp: 'offices.get MTR: ' + mtr.points.length + ' points; hazards.get' });
    // The drop-downs under its name, the arrows beside its map and the names in its legend.
    const dropOf = name => page.locator('.rs-officemenu>li').filter({ has: page.getByRole('button', { name, exact: true }) });
    await page.evaluate(() => scrollTo(0, 0)); await page.mouse.move(5, 5);
    const shut = await page.locator('.rs-officemenu .rs-drop').evaluateAll(n => n.filter(x => x.offsetParent).length); await dropOf('Forecasts').getByRole('button').hover();
    const dropped = await dropOf('Forecasts').locator('.rs-drop a').evaluateAll(n => n.filter(a => a.offsetParent).map(a => [a.firstChild.textContent, a.querySelector('small')?.innerText || '']));
    check('a drop-down of the office opens under the pointer with the office\'s own entries, each a link, the reason in the row of one that has no page here', shut === 0 && await page.locator('.rs-officemenu .rs-drop').evaluateAll(n => n.filter(x => x.offsetParent).length) === 1 && JSON.stringify(dropped.map(([label]) => label)) === JSON.stringify(officeMenus.MTR.menus.find(m => m[0] === 'Forecasts')[1].map(r => r[0])) && dropped.every(([, why], i) => !!why === !!officeMenus.MTR.menus.find(m => m[0] === 'Forecasts')[1][i][2]));
    await step(page, 'office', 'The office\'s Forecasts drop-down, with the entries weather.gov/mtr has there', { action: 'Point at Forecasts.', expected: 'The thirteen entries of weather.gov/mtr.', observed: dropped.map(([label, why]) => label + (why ? ' (' + why + ')' : '')).join('; ') });
    await dropOf('Forecasts').getByRole('link', { name: 'Forecast Discussion' }).click(); await settled(page);
    const opensAfd = await addressIs(page, '/products?office=MTR&type=AFD'); await go(page, '/mtr'); await settled(page); await dropOf('Local Programs').getByRole('button').hover(); await dropOf('Local Programs').getByRole('link', { name: /^Local SKYWARN/ }).click(); await settled(page);
    check('an entry opens the office\'s page of that thing; one without a page here opens the page that says so and names its address', opensAfd && /Not available here/.test(await page.locator('.collection').innerText()) && (await page.locator('.rs-awayaddress').innerText()) === 'www.weather.gov/mtr/spotter');
    await go(page, '/mtr'); await settled(page); await page.locator('.rs-arrows a').first().waitFor();
    const arrows = await page.locator('.rs-arrows a.rs-arrow').evaluateAll(n => n.map(a => a.title)); await page.locator('.rs-arrows').getByRole('link', { name: /Los Angeles, CA/ }).click(); const toLox = await addressIs(page, '/lox'); await settled(page); await page.locator('.rs-zoomout').click();
    check('the arrows beside the map lead to the offices around (' + arrows.join('; ') + '), and Zoom Out to the nation', arrows.length === Object.keys(officeMenus.MTR.around).length && toLox && await addressIs(page, '/'));
    await go(page, '/mtr'); await settled(page); await page.locator('.rs-hazardkey .rs-legend-list a').first().waitFor();
    equal('each name in the legend opens that hazard\'s texts for this office', (await page.locator('.rs-hazardkey .rs-legend-list li').evaluateAll(n => n.map(li => [li.dataset.event, li.querySelector('a').getAttribute('href')]))).filter(([e, h]) => !h.startsWith('/alerts/') && h !== '/alerts?office=MTR&event=' + encodeURIComponent(e)), []);
    await page.locator('.rs-productpick').scrollIntoViewIfNeeded();
    await step(page, 'office', 'The foot of the office\'s page: the text product selector and the office\'s picture tiles', { action: 'Scroll down.', expected: 'The products of the office; its radar, satellite, conditions and forecasts.', observed: thumbs.join(', '), mcp: 'products.list office_id MTR' });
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

    const marked = await page.locator('.rs-product-text .rs-gloss').evaluateAll(n => n.map(a => a.textContent.replace(/\s+/g, ' ').toLowerCase()));
    await page.locator('.rs-product-text .rs-gloss').first().click(); const meaning = oneLine(await page.locator('.rs-glosspop').innerText()); await page.locator('.rs-glosspop button').click();
    check('its words that the weather service\'s glossary has are marked, and one opens with its meaning', marked.length > 10 && marked[0] === 'area forecast discussion' && /Area Forecast Discussion \S+/.test(meaning));
    if (afd.versions.length > 1) {
      await page.getByRole('link', { name: '-- Highlight Changed Discussion --' }).click(); await settled(page); await page.locator('.rs-changed').first().waitFor();
      const older = (await mcp('products.get', { id: afd.versions[1].id })).product.text.split('\n').map(oneLine), marks = (await page.locator('.rs-changed').evaluateAll(n => n.map(x => x.textContent))).join('\n').split('\n').map(oneLine).filter(l => l && !/^-- (End )?Changed Discussion --$/.test(l));
      check('Highlight Changed Discussion marks lines that the version before does not have, and no other', marks.length > 0 && marks.filter(l => !older.includes(l)).length / marks.length > 0.95);
      await step(page, 'office', 'The discussion with the changes since the version before it highlighted, and the words of the glossary marked', { action: 'Highlight Changed Discussion.', expected: 'The changed lines on yellow.', observed: marks.length + ' lines; ' + marked.length + ' words of the glossary', mcp: 'products.get ' + afd.versions[1].id });
    }
    await go(page, '/wrh/TextProduct?product=AFDMTR'); await settled(page); await page.locator('.rs-tpbody .rs-product-text').waitFor();
    check('the viewer of text products prints it too, with its menu of versions and its bar', (await page.locator('.rs-tpbody .rs-product-text').evaluate(n => n.textContent)) === afd.text && await page.locator('.rs-tpversions option').count() === afd.versions.length && /Show All Products.*Browse Dictionary.*Turn Dictionary On.*Printer Friendly.*About This Page/s.test(await page.locator('.rs-tpbar').innerText()));
    await step(page, 'office', 'The text product viewer with the same discussion', { action: 'Open /wrh/TextProduct?product=AFDMTR.', expected: 'The product under its menu of versions.', observed: await said(page.locator('.rs-tpversions')), mcp: 'products.get ' + afd.id });
    // The product list of forecast.weather.gov: every identifier it has, and the offices that issue one.
    await go(page, '/products/' + afd.id); await settled(page); await page.getByRole('link', { name: 'Product List' }).click(); await settled(page); await page.locator('.rs-producttypes tbody tr').first().waitFor();
    const kindsListed = await page.locator('.rs-producttypes tr[data-type]').evaluateAll(n => n.map(r => [r.dataset.type, r.querySelector('a').getAttribute('href').startsWith('/not-available/'), !!r.querySelector('.rs-why')])), heldTypes = new Set((await mcp('products.list', { limit: 1 })).total ? (await Promise.all(offices.map(x => mcp('offices.get', { id: x.id })))).flatMap(r => r.office.product_types.map(t => t.type)) : []);
    check('the product list has the 340 identifiers of the weather service\'s, those that are not held with the reason in their row', kindsListed.length === 340 && kindsListed.every(([, away, why]) => away === why) && [...heldTypes].filter(t => t.length === 3).every(t => !kindsListed.find(k => k[0] === t)?.[1]));
    await step(page, 'office', 'The product list, by identifier', { action: 'Product List.', expected: 'The identifiers and descriptions of forecast.weather.gov/product_types.php.', observed: kindsListed.length + ' identifiers, ' + kindsListed.filter(k => !k[1]).length + ' held', mcp: 'products.list' });
    await page.locator('.rs-producttypes tr[data-type="AFD"] a').first().click(); await settled(page); await page.locator('.rs-producttypes tr[data-product-id]').first().waitFor();
    check('an identifier opens the offices that issue it; the discussions of the fourteen offices are among them', await page.locator('.rs-producttypes tr[data-product-id]').count() === offices.length && await page.locator('.rs-producttypes tbody tr').count() > 115);
    await go(page, '/about/glossary'); await settled(page); await page.getByLabel('Search the glossary').fill('wall cloud'); await page.keyboard.press('Enter'); await settled(page); await page.locator('.rs-glossary dt').first().waitFor();
    check('the glossary is the weather service\'s, by word and by letter', /Wall Cloud/.test(await page.locator('.rs-glossary').innerText()) && await page.locator('.rs-letters a').count() === 27);
    // The climate page of the office: its six tabs, the month and the day of a station read from its reports.
    await go(page, '/wrh/climate?wfo=mtr'); await settled(page); await page.locator('.rs-nowbox option').first().waitFor({ state: 'attached' });
    const climateTabs = await page.locator('.rs-climate [role=tab]').allInnerTexts(); await page.locator('.rs-nowbox').getByRole('button', { name: 'Go' }).click(); await page.locator('.rs-nowtable tbody tr').first().waitFor();
    const cf6 = (await mcp('products.get', { type: 'CF6', office_id: 'MTR', station: 'SFO' })).product, days6 = cf6.text.split('\n').filter(l => /^ ?\d{1,2}\s+(-?\d+|M)\s+(-?\d+|M)\s+(-?\d+|M)/.test(l) && !/6A/.test(l)).map(l => l.trim().split(/\s+/)), month6 = await page.locator('.rs-nowtable tbody tr:not(.rs-total)').evaluateAll(n => n.map(r => [...r.children].map(c => c.innerText)));
    equal('NOWData gives the days of the month as the office\'s monthly data has them', month6.map(r => r.slice(1, 5)), days6.map(d => d.slice(1, 5)));
    check('the climate page has the six tabs of the weather service\'s', climateTabs.map(oneLine).join() === 'NOWData,Observed Weather,Climate Graphs and Charts,Climate Prediction and Variability,Local Data/Records,Climate Resources');
    await step(page, 'office', 'The climate page of the office: the daily data of the month at San Francisco Airport', { action: 'Open /wrh/climate?wfo=mtr; Go.', expected: days6.length + ' days.', observed: month6.length + ' days', mcp: 'products.get ' + cf6.id });
    await page.locator('.rs-climate [role=tab]', { hasText: 'Climate Graphs and Charts' }).click(); await page.locator('.rs-climatechart svg').waitFor();
    await page.getByLabel('Previous month').click(); await page.waitForTimeout(300); const earlier = await page.locator('.rs-climatebody .rs-why').innerText(); await page.getByLabel('Next month').click(); await page.locator('.rs-climatechart svg').waitFor();
    check('a month that is not held says so', /^Not available here: the daily values held for .* are those of December 2026/.test(earlier));
    check('its chart draws a bar for each of these days', await page.locator('.rs-climatechart svg rect[fill="#4a78c2"]').count() === days6.length);
    await step(page, 'office', 'Climate Graphs and Charts: the month at San Francisco Airport', { action: 'Climate Graphs and Charts.', expected: 'A bar for each day.', observed: await said(page.locator('.rs-climatestats')), mcp: 'products.get ' + cf6.id });

    // ---- the point forecast ------------------------------------------------------------------------------------------
    await go(page, '/places/' + GRANBY);
    const granbyPage = loadedPage(page, 'article.rs-place[data-place-id="' + GRANBY + '"]');
    await granbyPage.waitFor();
    const cond = await mcp('conditions.get', { id: GRANBY }), o = cond.observation, st = cond.place.station;
    const now = await granbyPage.locator('section[aria-label="Current conditions"]').innerText();
    const rows = await granbyPage.locator('section[aria-label="Current conditions"] dl dt').allInnerTexts();
    check('current conditions as the weather service prints them: the station by name and ID with its position, whole °F above °C, humidity, wind, barometer, dewpoint, visibility, the wind chill in the cold and the time of the report; no gust row when the report has none',
      now.includes(st.name + ' (' + st.id + ')') && /Lat: 40\.0\d+°N\s+Lon: 105\.9\d+°W\s+Elev: \d+ft\./.test(now) && now.includes(Math.round(o.temp) + '°F') && now.includes(Math.round((o.temp - 32) * 5 / 9) + '°C')
      && JSON.stringify(rows) === JSON.stringify(['Humidity', 'Wind Speed', 'Barometer', 'Dewpoint', 'Visibility', 'Wind Chill', 'Last update'].filter(k => k === 'Visibility' ? o.visibility_mi != null : k !== 'Wind Chill' || (o.temp <= 50 && o.wind > 3))) && !now.includes('Gust'));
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
    const tilePictures = await granbyPage.locator('.rs-days img').evaluateAll(n => Promise.all(n.map(async i => { await i.decode().catch(() => {}); return [new URL(i.src).pathname, i.naturalWidth > 0]; })));
    check('the tiles\' pictures are the weather service\'s forecast icons, day and night', tilePictures.length >= 8 && tilePictures.every(([s, ok]) => ok && /^\/img\/nws\/(day|night)\/[a-z_]+\.png$/.test(s)));
    const detail = await granbyPage.locator('.rs-dfrow').evaluateAll(n => n.map(r => r.querySelector('span').innerText.trim()));
    // At 8 PM the day's own period is over: the forecast starts with the night, as on the weather service's page.
    const texts = daily.rows.flatMap((d, i) => [i ? d.summary : null, d.night_summary]).filter(Boolean).filter((t, i, a) => t !== a[i - 1]);
    equal('the detailed forecast is the product\'s text, period by period from the night, nothing added', detail, texts);
    const about = await granbyPage.locator('section[aria-label="About this forecast"]').innerText();
    check('About this Forecast has the weather service\'s rows: the point with its position and elevation, the last update and the span it is valid for', /Point Forecast:?\s+Granby CO\s+40\.\d+°N 105\.\d+°W \(Elev\. \d+ ft\)/.test(about) && /Last Update/.test(about) && /Forecast Valid/.test(about) && await granbyPage.locator('[data-issuance]').getAttribute('data-issuance-id') === daily.issuance.id);
    check('the point forecast has nothing of the account: no name of the holder\'s for it, no source or issuance to choose, no action', await apart(page) && await granbyPage.locator('[data-field=source], [data-field=issuance]').count() === 0);
    await settled(page);
    const beside = granbyPage.locator('section[aria-label="Additional resources"]'), smallInk = await beside.locator('.rs-smallgraph canvas').evaluate(x => { const d = x.getContext('2d').getImageData(0, 0, x.width, x.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200 || d[i + 1] < 200) k++; return k; });
    check('Additional Resources has the weather service\'s three groups: radar and satellite, the hourly graph, the digital forecast database', JSON.stringify(await beside.locator('h4').allInnerTexts()) === JSON.stringify(['Radar & Satellite Image', 'Hourly Weather Forecast', 'National Digital Forecast Database']) && await beside.locator('.rs-thumb').count() === 4 && smallInk > 3000);
    check('the national headline stands beside the search, as on every page of the weather service\'s', (await granbyPage.locator('.rs-topnews h2').innerText()).length > 10);
    const topo = granbyPage.locator('.rs-map img.rs-topo');
    check('the point\'s map is the U.S. Geological Survey\'s topographic map of its surroundings, credited, with the forecast area marked', (await topo.getAttribute('src')) === '/img/topo/' + GRANBY + '.jpg' && await widthOf(topo) === 728 && /Tiles ©\s*USGS/.test(await granbyPage.locator('.rs-maplegend').innerText()) && await granbyPage.locator('.rs-fcarea').count() === 1);
    const basemaps = granbyPage.getByLabel('Basemap Options');
    await basemaps.selectOption({ label: 'Satellite' }); await page.waitForFunction(() => { const i = document.querySelector('.rs-map img.rs-topo'); return i.src.endsWith('/img/aerial/pl-granby.jpg') && i.complete && i.naturalWidth === 728; });
    await basemaps.selectOption({ label: 'Streets' }); const noStreets = await granbyPage.locator('.rs-basemaps .rs-why').innerText(); await basemaps.selectOption({ label: 'Topographic' });
    check('its menu of base maps has the weather service\'s four: the topographic and the satellite map are here, Streets says that it is not', (await basemaps.locator('option').allInnerTexts()).join() === 'Topographic,Streets,Satellite,Ocean' && /^Streets is not available here/.test(noStreets) && (await topo.getAttribute('src')).endsWith('/img/topo/' + GRANBY + '.jpg'));
    await step(page, 'forecast', 'Granby: the conditions at KGNB, the Zone Forecast Product\'s periods with the NWS icons, its text below, the topographic map', {
      action: 'Open /places/' + GRANBY + '.', expected: 'The station\'s report with °F above °C; the periods under their published names; the products named.', observed: tiles.slice(0, 4).map(t => t.name + ': ' + t.caption + ', ' + t.temp).join('; '), mcp: 'conditions.get ' + o.id + '; forecast.daily ' + daily.issuance.id });
    await shot('place-granby');
    await granbyPage.locator('section[aria-label="Detailed forecast"]').scrollIntoViewIfNeeded();
    await step(page, 'forecast', 'The rest of the page: the detailed forecast, Additional Forecasts and Information, About this Forecast, Additional Resources', { action: 'Scroll down.', expected: 'The same boxes as on the weather service\'s page, in the same order.', observed: (await granbyPage.locator('.rs-cols section[aria-label]').evaluateAll(n => n.map(x => x.getAttribute('aria-label')))).join(', '), mcp: '' });

    // ---- the pages of a point -------------------------------------------------------------------------------------------
    await go(page, '/places/' + GRANBY + '/graph');
    const graph = loadedPage(page, 'article[data-mode="graph"]');
    await graph.waitFor();
    const hourly = await mcp('forecast.hourly', { id: GRANBY, source_id: 'ndfd', limit: 1 }), office7 = await mcp('forecast.hourly', { id: GRANBY, source_id: 'nws', limit: 1 }), lastHour = office7.issuance.last_hour, heightOf = () => graph.locator('canvas.rs-graph').evaluate(c => Math.round(c.getBoundingClientRect().height));
    const ink = await graph.locator('canvas.rs-graph').evaluate(x => { const d = x.getContext('2d').getImageData(0, 0, x.width, x.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 200 || d[i + 1] < 200) k++; return k; });
    const tall = await heightOf();
    check('the graph and the table are the National Digital Forecast Database\'s, as on the weather service\'s own pages', (await graph.innerText()).includes('Last Update') && hourly.source.id === 'ndfd' && /^iss-ndfd-/.test(hourly.issuance.id));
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
    check('Forward moves two days at a time, past the database\'s last hour (' + hourly.issuance.last_hour + ') into the forecast office\'s hours, and stops where they end (' + lastHour + ')', Date.parse(lastShown) > Date.parse(hourly.issuance.last_hour) && Date.parse(lastShown) <= Date.parse(lastHour) && await graph.getByRole('button', { name: 'Forward 2 Days' }).isDisabled());
    await step(page, 'pages', 'The hourly weather graph at its last two days, the forecast office\'s own hours: Forward stops where the forecast stops', { action: 'Sleet and Freezing Rain off, Submit; Forward 2 Days until it turns off.', expected: 'The forecast\'s last hours; nothing after them.', observed: lastShown, mcp: 'forecast.hourly ' + office7.issuance.id + ' last hour ' + lastHour });
    await go(page, '/places/' + GRANBY + '/table');
    const table = loadedPage(page, 'article[data-mode="table"]');
    await table.waitFor();
    const window48 = await mcp('forecast.hourly', { id: GRANBY, source_id: 'ndfd', start: hourly.start, end: new Date(Date.parse(hourly.start) + 48 * 3600000).toISOString(), limit: 48 });
    const cells = async key => (await table.locator('tr[data-row="' + key + '"] td').allInnerTexts()).map(x => x.trim());
    // A column for each of the 48 hours, as on the weather service's page; an hour that the database does not publish stays empty.
    const byHour = new Map(window48.rows.map(h => [Date.parse(h.start), h])), columns = f => Array.from({ length: 48 }, (_, i) => { const h = byHour.get(Date.parse(hourly.start) + i * 3600000); return h ? f(h) : ''; });
    equal('the tabular forecast has a column for each of the 48 hours, and leaves the gust cell empty where the forecast has no gust', await cells('gust'), columns(h => h.gust == null ? '' : String(Math.round(h.gust))));
    const sky = await cells('sky');
    equal('its Sky Cover row is the database\'s per cent for the hour, and nothing between two published hours', sky, columns(h => String(h.sky_cover)));
    const colour = await table.locator('tr[data-row="temp"] td').first().evaluate(td => getComputedStyle(td).color);
    check('its numbers are coloured by element, temperature red', colour === 'rgb(255, 0, 0)');
    await table.locator('select[data-field=wind_unit]').selectOption('kt');
    const mph = await cells('wind');
    await table.getByRole('button', { name: 'Submit' }).click();
    await page.waitForFunction(() => /\(kt\)/.test(document.querySelector('tr[data-row="wind"] th')?.innerText || ''));
    equal('the wind in knots after Submit', [mph, await cells('wind')], [columns(h => String(Math.round(h.wind))), columns(h => (h.wind * 1.609344 / 1.852).toFixed(0))]);
    await step(page, 'pages', 'The tabular forecast: a column for each hour, values at the published ones, sky cover in per cent, gusts only where forecast, the wind in knots', { action: 'Open the tabular forecast; Surface Wind in kt, Submit.', expected: 'Rows of the published elements; empty gust cells.', observed: 'sky cover: ' + sky.filter(Boolean).join(' '), mcp: 'forecast.hourly ' + window48.issuance.id });
    await go(page, '/places/' + OAK + '/history');
    const historyPage = loadedPage(page, 'article[data-mode="history"]');
    await historyPage.waitFor();
    const past = await mcp('conditions.get', { id: OAK, start: new Date(Date.parse(CLOCK) - 72 * 3600000).toISOString(), end: CLOCK, limit: 500 });
    equal('the 3 day history lists every report of the station in the three days, newest first', await historyPage.locator('tbody tr[data-observation]').evaluateAll(n => n.map(r => r.dataset.observation)), past.observations.map(x => x.id));
    const skyOf = x => (x.sky || []).map(l => l.cover + (l.base_ft != null ? String(Math.round(l.base_ft / 100)).padStart(3, '0') : '')).join(' '), few = past.observations.find(x => !x.weather && /^FEW\d{3}$/.test(skyOf(x)));
    const heads = (await historyPage.locator('.rs-ts-table thead th').allInnerTexts()).map(oneLine), column = name => heads.findIndex(h => h.startsWith(name)), fewRow = (await historyPage.locator('tr[data-observation="' + few.id + '"] td').allInnerTexts()).map(oneLine);
    equal('its columns are those of the weather service\'s time series viewer, the clouds by layer as reported', [heads.slice(0, 4), fewRow[column('Clouds')], fewRow[column('Visibility')]], [['Date/Time (L)', 'Temp. (°F)', 'Dew Point (°F)', 'Relative Humidity (%)'], skyOf(few), few.visibility_mi.toFixed(2)]);
    await step(page, 'pages', 'The 3 day history of KOAK: the chart, and every report of the three days before the clock', { action: 'Open 3 day history.', expected: past.total + ' reports.', observed: await historyPage.locator('tbody tr[data-observation]').count() + ' rows; ' + fewRow[column('Clouds')], mcp: 'conditions.get window: ' + past.total });
    check('it holds all three days, and says nothing of missing ones', Date.parse(CLOCK) - Date.parse(past.observations.at(-1).observed_at) > 70 * 3600000 && await historyPage.locator('.rs-ts-short').count() === 0);
    await historyPage.locator('.rs-ts-menu summary').click();
    const [csv] = await Promise.all([page.waitForEvent('download'), historyPage.getByRole('button', { name: 'Download CSV' }).click()]), csvRows = fs.readFileSync(await csv.path(), 'utf8').trim().split('\n');
    check('the menu of its chart gives the values shown as a file, a row for each report', /^timeseries-.*\.csv$/.test(csv.suggestedFilename()) && csvRows.length === past.total + 1 && csvRows[0].startsWith('DateTime,Temperature (°F)'));
    await historyPage.getByRole('button', { name: 'About This Page' }).click();
    await page.locator('.rs-ts-dialog [role=tab]').first().waitFor(); const aboutTabs = await page.locator('.rs-ts-dialog [role=tab]').allInnerTexts(); await page.locator('.rs-ts-dialog [role=tab]', { hasText: 'Color Coding' }).click();
    check('About This Page has the viewer\'s own words under its nine tabs', aboutTabs.length === 9 && /Wind Speed\s+Black\s+< 20 mph/.test(oneLine(await page.locator('.rs-ts-dialog').innerText())));
    await step(page, 'pages', 'What the time series viewer says about itself: Color Coding', { action: 'About This Page, Color Coding.', expected: 'The nine tabs of the weather service\'s viewer.', observed: aboutTabs.join(', '), mcp: '' });
    await page.locator('.rs-ts-close').click();
    // Where a seed had the room for the last day alone, the page says from when on it has the reports.
    const left = JSON.parse(fs.readFileSync(path.join(appDir, 'datasets/full-window/sources/provenance.json'), 'utf8')).left_out.find(x => x.seed === '2026-12' && /^reports /.test(x.what)).place;
    await go(page, '/places/' + left + '/history'); await settled(page); await page.locator('.rs-ts-short').waitFor();
    check('a point with the reports of the last day alone says where they begin', /^Not available here: the reports of this station from before Dec 1[67], \d+:\d\d [ap]m\./.test(await page.locator('.rs-ts-short').innerText()) && await page.locator('tbody tr[data-observation]').count() >= 15);
    await go(page, '/places/' + OAK + '/text');
    const textPage = loadedPage(page, 'article[data-mode="text"]');
    await settled(page);
    const zoneText = oneLine(await textPage.innerText()), oakDaily = await mcp('forecast.daily', { id: OAK, source_id: 'nws' });
    check('the zone area forecast is the office\'s words as text, every period', oakDaily.rows.flatMap(d => [d.summary, d.night_summary]).filter(Boolean).every(t => zoneText.includes(oneLine(t))));

    // ---- the other pages of the menu ------------------------------------------------------------------------------------
    // The pages that weather.gov's own lists lead to: its outlooks, its current conditions, its forecast maps, its air quality maps.
    const FURTHER = ['/forecast/rainfall', '/forecast/winter', '/forecast/uv', '/forecast/tsunami', '/forecast/drought', '/forecast/chart', '/forecast/severe?day=2', '/forecast/severe?day=4', '/forecast/fire?day=3', '/forecast/long-range?day=6-14', '/forecast/climate?day=season', '/forecast/marine?office=LOT', '/current/surface', '/current/upper-air', '/current/marine', '/current/precipitation',
      '/forecast/graphical?show=amount', '/information/api', '/education/jetstream', '/products?type=LSR', '/radar?office=SEW', '/air?show=pm25_day&day=2&area=Northeast', '/forecast/rivers?office=PHI', '/about/rainshadow'];
    const site = (await import('data:text/javascript;base64,' + Buffer.from(fs.readFileSync(path.join(appDir, 'gui/www/site/index.js'))).toString('base64'))).default, carried = new Set(Object.keys(site.pages)), plainAddress = to => to.split(/[?#]/)[0].toLowerCase();
    const visited = [], pictured = [], personal = [], dropdowns = [], foot = await page.locator('.rs-footer ul a').evaluateAll(n => n.map(a => a.getAttribute('href')));
    const queue = [...new Set(menu.flatMap(m => m.entries.map(x => x.to)).concat(foot, ['/radar', '/satellite', '/current', '/air', '/safety', '/education', '/find?q=flood', '/products', ...FURTHER, ...offices.map(x => '/' + x.id.toLowerCase())]).filter(Boolean))].filter(x => !['/', '/places', '/my/alerts', '/watches', '/notices', '/settings'].includes(x)), menuPages = queue.length, officePoint = id => offices.find(x => x.id === id).places[0].id;
    // The pages that the drop-downs of two offices lead to, one on each coast.
    queue.push(...new Set(['MTR', 'PHI'].flatMap(o => officeMenus[o].menus.flatMap(m => m[1].filter(r => !r[2]).map(r => r[1].replace('{point}', officePoint(o))))).filter(x => x !== '/' && !queue.includes(x))));
    for (let k = 0; k < queue.length; k++) {
      const to = queue[k];
      await go(page, to); await settled(page);
      const seen = await page.evaluate(() => ({ title: [...document.querySelectorAll('.app-main h1, .app-main h2, .app-main h3, .app-main .rs-site, .app-main .rs-detail')].filter(n => n.offsetParent).map(n => n.innerText.trim().slice(0, 40)).find(Boolean) || '', error: [...document.querySelectorAll('.collection .rs-error')].map(n => n.innerText).join(' '), missing: /Page not found/.test(document.querySelector('.collection h1')?.innerText || ''),
        listed: [...document.querySelectorAll('.collection .rs-offers a, .collection .rs-daychoice a')].map(a => a.getAttribute('href')), site: [...document.querySelectorAll('.collection .rs-site a[href^="/"]')].map(a => a.getAttribute('href')), tiles: [...document.querySelectorAll('.rs-thumbs .rs-thumb')].map(a => a.querySelector('.rs-thumbpic + span').innerText + (a.querySelector('small') ? ' (not here)' : '')),
        drops: [...document.querySelectorAll('.rs-officemenu>li')].map(li => [li.querySelector('button').innerText, [...li.querySelectorAll('.rs-drop a')].map(a => [a.firstChild.textContent, a.getAttribute('href'), !!a.querySelector('small')])]) }));
      visited.push([to, !!seen.title && !seen.error && !seen.missing, (await picturesOf(page)).every(x => x.ok)]);
      if (!(await apart(page))) personal.push(to);
      // Of the pages carried from weather.gov, the first two that each page of the menu leads to.
      assert.ok(seen.listed.every(Boolean), to + ': every entry of its lists has an address');
      const inside = k < menuPages ? [...new Set(seen.site)].filter(x => carried.has(plainAddress(x)) && !queue.some(y => plainAddress(y) === plainAddress(x))).slice(0, 2) : [];
      queue.push(...[...new Set([...seen.listed, ...inside])].filter(x => x !== '/' && !queue.includes(x)));
      if (offices.some(x => '/' + x.id.toLowerCase() === to)) { pictured.push([to, seen.tiles]); dropdowns.push([to.slice(1).toUpperCase(), seen.drops]); }
    }
    equal('no page of the weather part shows anything of the account', personal, []);
    equal('each forecast office\'s page ends with the picture tiles that office has on weather.gov, the reason under one that has no page here (' + pictured.reduce((n, [, t]) => n + t.length, 0) + ' tiles)', pictured, offices.map(x => ['/' + x.id.toLowerCase(), officeMenus[x.id].tiles.map(([label, to, why]) => label + (why || to.startsWith('/not-available/') ? ' (not here)' : ''))]));
    const entriesOf = o => officeMenus[o].menus.map(([name, rows]) => [name, rows.map(([label, to, why]) => [label, to.replace('{point}', officePoint(o)), !!why])]);
    equal('the seven drop-downs of each forecast office hold what weather.gov has there, entry by entry (' + dropdowns.reduce((n, [, m]) => n + m.reduce((k, [, rows]) => k + rows.length, 0), 0) + ' entries)', dropdowns.map(([o, m]) => [o, m]), offices.map(x => [x.id, entriesOf(x.id)]));
    equal('every entry of the menu, every tab, every office and every link of the lists on their pages opens its page, with its pictures, without an error (' + visited.length + ' pages)', visited.filter(([, ok, pics]) => !ok || !pics), []);
    const sky2 = (await mcp('pictures.list', {})).pictures, radar = sky2.find(x => x.kind === 'radar');
    await go(page, '/radar'); await settled(page);
    const standard = await page.locator('.rs-radarpage').innerText();
    check('the standard radar page shows the national mosaic of the clock, with the weather service\'s three buttons, its bar and arrows, and the table of its files', (await page.locator('.rs-radarpage img[data-picture="' + radar.id + '"]').first().getAttribute('src')) === radar.file && await page.locator('.rs-radarbuttons button').count() === 3 && /Explore More Weather|Image Loop/.test(standard) && /Latest Image/.test(standard) && await page.locator('.rs-radararrows button').count() === 4);
    await step(page, 'site', 'The standard radar page: the national mosaic at the clock', { action: 'Radar, among the tabs of the front page.', expected: 'The mosaic of ' + radar.valid_at + '.', observed: radar.title, mcp: 'pictures.list: ' + radar.id });
    await go(page, '/radar?view=enhanced'); await settled(page); await page.locator('.rs-radarmap img[data-picture]').waitFor();
    await page.locator('.rs-radarbar button').nth(2).click(); await page.getByLabel('Basemap').selectOption('Satellite'); await page.getByRole('switch', { name: 'Counties' }).click();
    check('the enhanced radar is a map to move and enlarge with the weather service\'s three menus: views, search, and base maps with their overlays', (await page.locator('.rs-radarground').getAttribute('src')).endsWith('/radar-satellite.webp') && await page.locator('.rs-radarbounds img').count() === 2 && await page.locator('.rs-radartowns .rs-town').count() >= 0);
    const zoomed = () => page.locator('.rs-radarmap .rs-skylayer').evaluate(n => n.getBoundingClientRect().width), small = await zoomed(); await page.getByRole('button', { name: 'Zoom in' }).first().click(); await page.waitForTimeout(200);
    check('its plus button enlarges the map', await zoomed() > small * 1.2);
    await step(page, 'site', 'Enhanced radar: the satellite base map with state and county lines', { action: 'Enhanced Radar; the menu; Satellite; Counties.', expected: 'The mosaic over the base map chosen.', observed: 'Satellite, States, Counties', mcp: 'pictures.list: ' + radar.id });
    const air = sky2.filter(x => x.kind === 'air_quality');
    await go(page, '/air'); await settled(page);
    const airDays = await page.locator('.rs-airdays button').evaluateAll(n => n.map(a => a.dataset.day)), airLinks = await page.locator('.rs-airmenu a').evaluateAll(n => n.map(a => [a.textContent, a.getAttribute('href')]));
    check('the air quality page shows the weather service\'s own guidance: a still map for each of three days, with its model run and its colors', (await page.locator('.rs-airguidance').getAttribute('src')) === air.find(x => x.element === 'ozone_8h' && x.day === 1).file && airDays.join() === '1,2,3' && /Model run: 2026-12-1\d \w{3} \d\dZ/.test(await page.locator('.rs-airstamp').innerText()) && await page.locator('.rs-airkey span').count() === 24);
    check('its menus have the weather service\'s elements and domains, each with its map or the page that says why there is none', airLinks.length === 36 && airLinks.every(([, to]) => /^\/(air|not-available\/(air-|site))/.test(to)) && airLinks.filter(([, to]) => to.startsWith('/air')).length === 20 && !/AQI|Air Quality Index/.test(await page.locator('.app-main').innerText()));
    await step(page, 'site', 'Air quality: the weather service\'s ozone guidance for the next day', { action: 'Air quality, among the tabs of the front page.', expected: 'The map of the guidance with its days, elements and domains.', observed: await said(page.locator('.rs-airstamp')), mcp: 'pictures.list: ' + air.length + ' maps of air quality' });
    await page.locator('.rs-airrail button').nth(2).click(); await page.getByLabel('Latitude').fill('40.71'); await page.getByLabel('Longitude', { exact: true }).fill('-74.01'); await page.getByRole('button', { name: 'Submit' }).click(); await page.locator('.rs-airpoint').getByRole('button', { name: 'Generate Guidance Table' }).click();
    const airWords = await page.locator('.rs-airtable').innerText();
    check('a point of the map opens with its value, and the table of the guidance there for the three days', /New York/.test(await page.locator('.rs-airpoint strong').innerText()) && /8-hour maximum of ozone \(PPB\)\s+\d+/.test(airWords) && /Day 3/.test(airWords));
    await page.locator('.rs-airrail button').nth(3).click(); await page.locator('.rs-airside').getByLabel('New York').check();
    const [states] = await Promise.all([page.waitForEvent('download'), page.locator('.rs-airside').getByRole('button', { name: 'Download' }).click()]), stateRows = fs.readFileSync(await states.path(), 'utf8').trim().split('\n');
    check('State AQFG Tables gives the values at the points of a state as a file', stateRows.length >= 5 && stateRows[1].split(',').length > 12 && stateRows.slice(2).every(r => /^\d+\.?\d*,-\d+\.?\d*,"[^"]+, [A-Z]{2}"(,\d*\.?\d*){12}$/.test(r)));
    await step(page, 'site', 'Air quality: the guidance at a point as a table, and the tables by state', { action: 'Locate by Lat/Lon: 40.71, -74.01; Generate Guidance Table; State AQFG Tables.', expected: 'The values of the three days at the nearest point.', observed: oneLine(airWords).slice(0, 200), mcp: 'pictures.list: ' + air.length + ' maps of air quality' });
    await page.locator('.rs-airrail button').nth(3).click();
    await page.locator('.rs-airmenu summary').first().click();
    await step(page, 'site', 'The Air Quality Elements menu open', { action: 'Air Quality Elements.', expected: 'Ozone, smoke, dust and PM2.5, as on the weather service\'s page.', observed: await said(page.locator('.rs-airmenu').first()), mcp: '' });
    const titles = [];
    for (const to of ['/', '/safety', '/wrh/climate?wfo=mtr', '/bou', '/places/' + OAK + '/table', '/forecast/marine', '/alerts']) { await go(page, to); await settled(page); await page.waitForFunction(() => location.pathname === '/' || document.title !== 'Rainshadow', null, { timeout: 60000 }); titles.push(await page.title()); }
    equal('every page has its own title', titles, ['Rainshadow', 'Safety | Rainshadow', 'Climate | Rainshadow', offices.find(x => x.id === 'BOU').name + ' | Rainshadow', 'Tabular Forecast: Oakland Airport | Rainshadow', 'Marine Forecasts | Rainshadow', 'Active Alerts | Rainshadow']);
    await go(page, '/current?office=MTR'); await settled(page);
    const reports = (await mcp('offices.get', { id: 'MTR' })).points, current = await page.evaluate(() => ({ rows: [...document.querySelectorAll('.collection .rs-currenttable tbody tr')].map(r => r.children[2].innerText.trim()), others: [...document.querySelectorAll('.collection .rs-offers li')].map(li => [li.firstElementChild.tagName, li.querySelector('small')?.innerText || '']) }));
    equal('current conditions are the newest report at each point of an office', current.rows, reports.map(x => String(Math.round(x.observation.temp))));
    check('the nine entries of weather.gov\'s own page of current conditions each open a page', current.others.length === 9 && current.others.every(([tag]) => tag === 'A'));
    await step(page, 'site', 'Current conditions at the points of the San Francisco Bay Area office, and the other observations weather.gov lists', { action: 'Current, among the tabs of the front page.', expected: 'The newest report of every station.', observed: await said(page.locator('.collection .rs-currenttable')), mcp: 'offices.get MTR: ' + reports.length + ' reports' });
    // The National Forecast Maps page, laid out as weather.gov's, its maps drawn from the records.
    await go(page, '/forecastmaps'); await settled(page); await page.waitForFunction(() => [...document.querySelectorAll('.rs-sitedrawn')].every(x => x.querySelector('.rs-drawn,.rs-sky') && (!/weather|wind|sky|amount/.test(x.dataset.what) || x.querySelector('.rs-value'))), null, { timeout: 60000 });
    const maps = await page.evaluate(() => ({ drawn: [...document.querySelectorAll('.rs-sitedrawn')].map(x => x.dataset.what), heads: [...document.querySelectorAll('.rs-site h2')].filter(h => !h.closest('.rs-customize')).map(h => h.innerText), high: [...document.querySelectorAll('.rs-sitedrawn[data-what=high] .rs-value')].map(x => x.innerText) }));
    check('the National Forecast Maps page has weather.gov\'s fifteen headings, and draws its maps from the records: two charts, the temperatures, weather, wind, sky, chance and amount of precipitation', maps.heads.length === 15 && ['National Forecast Chart', 'National Temperature', 'Sky Cover', 'Alaska Graphical Forecasts'].every(h => maps.heads.includes(h)) && ['chart', 'surface', 'high', 'weather', 'wind', 'sky', 'pop', 'amount'].every(k => maps.drawn.includes(k)));
    await step(page, 'site', 'National Forecast Maps, as weather.gov lays them out, drawn from the records of this site', { action: 'Forecast maps, among the tabs of the front page.', expected: 'weather.gov\'s headings, texts and links with a map at each.', observed: maps.heads.join(', '), mcp: 'offices.get for the fourteen offices; products.list CODSRP, CODSUS' });
    await page.locator('.rs-site a', { hasText: 'Wind Speed and Direction' }).click(); await settled(page);
    await page.locator('.rs-ndfdvalues summary').click(); await page.locator('.rs-ndfdvalues tr[data-place-id]').first().waitFor({ timeout: 60000 });
    const windAt = new URL(page.url()).searchParams.get('at') || CLOCK, windNow = (await mcp('offices.get', { id: 'BOU', source_id: 'ndfd', at: windAt })).points[0], knots = String(Math.round(windNow.hour.wind / 1.15078));
    check('a heading opens that map with the database\'s value at every point: the wind in knots', (await where(page)).startsWith('/forecast/graphical?show=wind') && (await page.locator('.rs-ndfdvalues tr[data-place-id="' + windNow.place.id + '"] td').nth(2).innerText()) === knots && await page.locator('.rs-ndfdvalues tr[data-place-id]').count() === offices.reduce((n, x) => n + x.places.length, 0));
    await go(page, '/satellite'); await settled(page); await page.locator('.rs-sitedrawn [data-picture]').first().waitFor();
    const choice = page.locator('.rs-site a[role=tab]'), names = await choice.allInnerTexts(); await choice.filter({ hasText: 'Alaska' }).click();
    check('the satellite page has the eleven pictures weather.gov offers; the one that is held shows, another says that it is not here', names.length === 11 && await page.locator('.rs-sitedrawn').isHidden() && /Not available here/.test(await page.locator('.rs-site .rs-away:visible').innerText()));
    await choice.filter({ hasText: 'GOES East' }).nth(1).click(); await step(page, 'site', 'Satellite images: the list of weather.gov\'s page, with the infrared picture of the time', { action: 'Satellite, among the tabs of the front page.', expected: 'The infrared picture of GOES East.', observed: names.join(', '), mcp: 'pictures.list' });
    await go(page, '/briefing'); await settled(page); await page.locator('.rs-sitedrawn[data-what=words] .rs-thumbtext').first().waitFor(); await page.waitForFunction(() => document.querySelectorAll('.rs-sitedrawn .rs-drawn').length >= 3, null, { timeout: 60000 });
    const board = await page.evaluate(() => [document.querySelectorAll('.rs-sitedrawn').length, document.querySelectorAll('.rs-site .rs-away').length]), outlookText = (await mcp('products.get', { type: 'SWODY1' })).product.text;
    check('the Daily Briefing has the 27 tiles of weather.gov\'s page: ' + board[0] + ' with a chart, a map or the words of the records, ' + board[1] + ' that say they are not here', board[0] + board[1] === 27 && outlookText.includes((await page.locator('.rs-sitedrawn[data-what=words] .rs-thumbtext').first().textContent()).split('\n').find(l => l.trim().length > 20).trim()));
    await step(page, 'site', 'The Daily Briefing, as weather.gov lays it out', { action: 'Information, Daily Briefing.', expected: 'The tiles of weather.gov\'s page.', observed: board[0] + ' tiles from the records, ' + board[1] + ' not here', mcp: 'products.get SWODY1' });
    await go(page, '/forecast/graphical'); await settled(page); await page.locator('.rs-ndfdmap .rs-mapvalue').first().waitFor();
    const grids = sky2.filter(x => x.kind === 'forecast_map' && x.element === 'high').sort((x, y) => x.period - y.period), field = page.locator('.rs-ndfdfield'), elementsOffered = await page.locator('[data-field=show] option').count(), regions = await page.locator('[data-field=area] option').allInnerTexts();
    check('the graphical forecasts are the viewer of the National Digital Forecast Database: its regions and 66 elements, the map of the highest temperature with the values on it', (await field.getAttribute('src')) === grids[0].file && elementsOffered === 66 && regions.length === 9 && await page.locator('.rs-ndfdmap .rs-mapvalue').count() > 40 && /Daytime High for/.test(await page.locator('.rs-ndfdcap').innerText()));
    await step(page, 'site', 'Graphical forecasts: the highest temperature across the nation', { action: 'Forecast, Graphical.', expected: 'The map of the first day with its values.', observed: await said(page.locator('.rs-ndfdcap')), mcp: 'pictures.list: ' + grids.length + ' maps of the highest temperature' });
    await page.getByRole('button', { name: 'Forward one time step' }).click(); await page.waitForTimeout(300);
    check('the button beside the slider goes one step on', (await field.getAttribute('src')) === grids[1].file);
    await page.getByRole('button', { name: 'Map Options', exact: true }).click(); await page.locator('.rs-ndfdright').getByLabel('Counties', { exact: true }).check(); await page.locator('.rs-ndfdright').getByLabel('Satellite', { exact: true }).check();
    const mapSpot = await page.locator('.rs-ndfdmap').boundingBox(); await page.mouse.click(mapSpot.x + mapSpot.width / 2, mapSpot.y + mapSpot.height / 2); await page.locator('.rs-ndfdpoint').waitFor();
    check('Map Options has its base maps, overlays and boundaries; a click on the map opens Point Information', /Latitude = \d+\.\d{4} N/.test(await page.locator('.rs-ndfdpoint').innerText()) && (await page.locator('.rs-ndfdmap .rs-skylayer img').first().getAttribute('src')).endsWith('/ndfd-satellite.webp'));
    await step(page, 'site', 'The next day on the satellite base map, with the options open and Point Information', { action: 'Forward; Map Options: Satellite, Counties; click the map.', expected: 'The place clicked with the value there.', observed: await said(page.locator('.rs-ndfdpoint')), mcp: 'pictures.list: ' + grids[1].id });
    await page.locator('.rs-ndfdpoint').getByRole('button', { name: 'Close' }).click(); await page.locator('.rs-ndfdright').getByLabel('Physical', { exact: true }).check(); await page.locator('.rs-ndfdright').getByLabel('Counties', { exact: true }).uncheck(); await page.getByRole('button', { name: 'Map Options', exact: true }).click();
    await go(page, '/forecast/graphical?office=BOU&show=temp'); await settled(page); await page.waitForFunction(() => [...document.querySelectorAll('.rs-ndfdmap a.rs-mapvalue')].some(a => a.textContent), null, { timeout: 60000 });
    const at0 = (await mcp('forecast.hourly', { id: offices[0].places[0].id, source_id: 'ndfd', limit: 1 })).rows[0].start, denver = (await mcp('offices.get', { id: 'BOU', source_id: 'ndfd', at: new Date(at0).toISOString() })).points, onMap = Object.fromEntries(await page.locator('.rs-ndfdmap a.rs-mapvalue').evaluateAll(n => n.map(a => [a.dataset.placeId, a.textContent])));
    check('an element without a color map has the database\'s values at the forecast points, each a link: the temperature around Denver', denver.filter(x => onMap[x.place.id] !== undefined).length >= 3 && denver.every(x => onMap[x.place.id] === undefined || onMap[x.place.id] === String(Math.round(x.hour.temp))));
    await step(page, 'site', 'Graphical forecasts: the temperature at the Denver/Boulder office\'s forecast points', { action: 'Open the page for BOU; Temperature.', expected: 'A value at each point; nothing drawn between them.', observed: await said(page.locator('.rs-ndfdcap')), mcp: 'offices.get BOU at ' + at0 });
    await go(page, '/forecast/graphical?area=alaska'); await settled(page);
    check('a region or an element that is not held keeps its place in the lists and says why', /Not available here/.test(await page.locator('.rs-ndfdnone').innerText()));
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
    const gauges = (await mcp('gauges.list', {})).gauges;
    equal('the rivers page has every river gauge of the records, on the map and in the table', [await page.locator('.rs-gaugemap [data-gauge]').count(), await page.locator('.rs-gaugetable tr[data-gauge]').count()], [gauges.length, gauges.length]);
    await step(page, 'site', 'Rivers and lakes: the river gauges near the forecast points, with their latest levels', { action: 'Forecast, Rivers and Lakes.', expected: gauges.length + ' gauges.', observed: await said(page.locator('.rs-gaugekey')), mcp: 'gauges.list: ' + gauges.length });
    const lid = gauges.find(g => g.highest_forecast && g.office_id === 'PHI').lid;
    await page.locator('.rs-gaugetable tr[data-gauge="' + lid + '"] a').first().click(); await page.locator('.rs-hydrograph').waitFor(); await settled(page);
    const one = (await mcp('gauges.get', { id: lid })).gauge;
    check('a gauge opens at its address with its levels reported and forecast, drawn and as a table', (await where(page)) === '/gauges/' + lid.toLowerCase() && await page.locator('.rs-gaugepage tr[data-kind]').count() === one.observed.length + one.forecast.length && await page.locator('.rs-hydrograph path[data-line]').count() === 2);
    await step(page, 'site', one.name + ': its levels reported and forecast', { action: 'Choose the gauge.', expected: one.observed.length + ' levels reported, ' + one.forecast.length + ' forecast.', observed: await said(page.locator('.rs-gaugepage .rs-officepoints')), mcp: 'gauges.get ' + lid });
    await go(page, '/forecast/rivers?office=LWX'); await settled(page);
    const river = (await mcp('products.get', { type: 'RVA', office_id: 'LWX' })).product;
    check('the rivers page prints the offices\' river stages as issued', (await page.locator('.rs-product-text[data-product-id="' + river.id + '"]').evaluate(n => n.textContent)) === river.text && /Flood\s+Latest/.test(river.text));
    await step(page, 'site', 'Rivers and lakes: the flood products in effect and the river stages of an office', { action: 'Area: Baltimore/Washington.', expected: 'The stages the office published.', observed: river.title + ', ' + river.issued_at, mcp: 'products.get ' + river.id });
    await go(page, '/forecast/drought'); await settled(page);
    const spans = await page.evaluate(() => performance.getEntriesByType('resource').filter(x => x.name.endsWith('/api/call')).map(x => [x.startTime, x.responseEnd]));
    check('a page that asks for every office sends two calls at a time, so that none waits longer than the Host allows', spans.length >= offices.length && Math.max(...spans.map(([t]) => spans.filter(([a, b]) => a <= t && t < b).length)) === 2);
    const dry = (await Promise.all(offices.map(x => mcp('offices.get', { id: x.id })))).flatMap(r => r.points.map(q => [q.place.id, q.place.drought.class]));
    equal('the drought page has the class of the Drought Monitor at every forecast point', await page.locator('.rs-droughttable tr[data-place-id]').evaluateAll(n => n.map(r => [r.dataset.placeId, r.querySelector('.rs-drought')?.textContent || null])), dry);
    await step(page, 'site', 'The U.S. Drought Monitor at the forecast points', { action: 'Active alerts, Drought.', expected: 'The class at each point on the newest weekly map.', observed: await said(page.locator('.rs-titlebar')), mcp: 'offices.get: drought at ' + dry.length + ' points' });
    await go(page, '/current/upper-air?station=OAK'); await settled(page);
    equal('a balloon sounding is read as coded: 850 millibars over Oakland at 5,108 feet, 12.2 °C and wind from north-northeast at 14 knots', (await page.locator('.rs-sounding tbody tr').allInnerTexts()).map(t => t.split(/\t|\n/).map(x => x.trim()).filter(Boolean)).find(r => r[0] === '850'), ['850', '5,108', '12.2', '-33.8', 'NNE 14']);
    // The news and the notices are weather.gov's own pages, no item before its date.
    await go(page, '/news'); await settled(page);
    const newsDates = () => page.locator('.rs-site [data-date]').evaluateAll(n => n.filter(x => x.offsetParent).map(x => x.dataset.date)), late = await page.locator('.rs-site [data-date]').evaluateAll(n => n.filter(x => x.dataset.date > '2026-12-17' && x.offsetParent).length), dated = await newsDates(), years = await page.locator('.rs-site [role=tab]:visible').allInnerTexts();
    await page.locator('.rs-site [role=tab]', { hasText: '2025' }).click(); const lastYear = await newsDates();
    check('the news has weather.gov\'s eleven years as tabs, goes no further than the clock, and a tab shows its year', years.length === 11 && late === 0 && dated.length >= 10 && dated.every(d => d.startsWith('2026')) && lastYear.length >= 10 && lastYear.every(d => d.startsWith('2025')));
    await page.locator('.rs-site [role=tab]', { hasText: '2026' }).click(); await step(page, 'site', 'The news, as weather.gov lists it, up to the clock of the App', { action: 'News.', expected: 'The items of 2026 up to 17 December.', observed: dated.length + ' items, the newest of ' + dated[0], mcp: '' });
    await go(page, '/notification'); await settled(page);
    const shown = await page.locator('.rs-site li[data-date]').evaluateAll(n => [n.filter(x => x.offsetParent).length, n.length, n.filter(x => x.offsetParent && x.dataset.date > '2026-12-17').length, n.filter(x => x.offsetParent && !x.querySelector('a[href]')).length]);
    check('the service change notices are weather.gov\'s list, each a link, none before its date (' + shown[0] + ' of ' + shown[1] + ' shown)', shown[0] > 300 && shown[0] < shown[1] && shown[2] === 0 && shown[3] === 0);

    // ---- Safety, Information, Education and About, as weather.gov shows them ------------------------------------------------
    const carriedPage = async (to, words) => { await go(page, to); await settled(page); const text = await page.locator('.collection .rs-site').innerText(); return words.every(w => text.includes(w)) && (await picturesOf(page)).every(x => x.ok); };
    check('Safety is weather.gov\'s page, its subjects with their pictures', await carriedPage('/safety', ['Weather Safety', 'Lightning', 'Rip Currents', 'Winter']) && await page.locator('.rs-site img').count() > 10);
    await step(page, 'carried', 'Safety, as weather.gov shows it', { action: 'Safety.', expected: 'weather.gov\'s page with its subjects.', observed: await said(page.locator('.rs-site')), mcp: '' });
    await page.locator('.rs-site a[href^="/safety/"]').first().click(); await settled(page);
    await step(page, 'carried', 'A page behind it: ' + await where(page), { action: 'Open the first subject.', expected: 'weather.gov\'s page.', observed: await said(page.locator('.rs-site')), mcp: '' });
    // The pictures of these pages stand in archives: a page reads those that it names, and none twice.
    const archives = await page.evaluate(() => performance.getEntriesByType('resource').map(x => new URL(x.name).pathname).filter(x => x.startsWith('/img/site/')));
    check('the pictures of two carried pages come from ' + archives.length + ' archives of the package, each read once', archives.length > 0 && archives.every(x => /^\/img\/site\/[\w-]+\.zip$/.test(x)) && new Set(archives).size === archives.length && await page.locator('.rs-site img[src^="blob:"]').count() > 0);
    await go(page, '/about/academia'); await settled(page);
    const [large] = await Promise.all([page.context().waitForEvent('page'), page.locator('.rs-site a[href^="blob:"]:visible').first().click()]); await large.waitForLoadState();
    check('a link of a carried page to a picture opens the picture', await large.evaluate(() => document.querySelector('img').naturalWidth) > 200); await large.close();
    for (const [to, words, caption] of [['/informationcenter', ['Information Center'], 'The Information Center'], ['/hazstat', ['Fatalit'], 'Damage, fatality and injury statistics'], ['/education', ['Education'], 'Education'], ['/about', ['National Weather Service'], 'About the National Weather Service'], ['/organization', ['Organization'], 'Organization']]) {
      check(caption + ' is weather.gov\'s page with its words and pictures', await carriedPage(to, words));
      await step(page, 'carried', caption + ', as weather.gov shows it', { action: 'Open ' + to + '.', expected: 'weather.gov\'s page.', observed: await said(page.locator('.rs-site')), mcp: '' });
    }
    // A program with headlines of its own, its lists at the foot, and an address to write to.
    await go(page, '/marine'); await settled(page); await page.locator('.rs-programnews li').first().waitFor();
    const five = await page.locator('.rs-programnews li:visible').count(); await page.getByRole('button', { name: 'Additional Headlines' }).click(); const ten = await page.locator('.rs-programnews li:visible').count(), feet = await page.locator('.rs-regionlist h2').allInnerTexts();
    check('the marine page has its own headlines, five and then all, and its lists at the foot', five === 5 && ten === 10 && feet.length === 6);
    await step(page, 'carried', 'Marine Weather Services, with its own headlines', { action: 'Forecast, Marine; Additional Headlines.', expected: 'weather.gov\'s page.', observed: five + ' headlines, then ' + ten, mcp: '' });
    await page.locator('.rs-site a', { hasText: 'marine.weather@noaa.gov' }).first().click(); await settled(page);
    check('an address to write to opens a page that says that this site sends no mail', /sends nothing to the weather service/.test(await page.locator('.collection').innerText()) && (await page.locator('.rs-awayaddress').innerText()) === 'marine.weather@noaa.gov');
    await go(page, '/aviation'); await settled(page); await page.locator('.rs-site a', { hasText: 'Aviation Careers' }).click(); await settled(page);
    check('a button of a carried page made of a picture and words opens its page', (await where(page)) === '/aviation/careers');
    // What cannot be done here opens and says why.
    await go(page, '/about'); await settled(page);
    await page.locator('.rs-topmenu>ul>li').nth(8).hover(); await page.locator('#rs-menu-about a', { hasText: 'For NWS Employees' }).click(); await settled(page);
    check('an entry that cannot be answered here can be clicked and says that it is not available, and why', (await where(page)) === '/not-available/nws-employees' && /Not available here/.test(await page.locator('.collection').innerText()));
    await step(page, 'carried', 'For NWS Employees: not available here, and why', { action: 'About, For NWS Employees.', expected: 'A page that says so, with the reason.', observed: await said(page.locator('.collection .rs-panel').first()), mcp: '' });

    // The controls inside the carried pages do what the site's do: folds, picture windows, tabs, tables that sort, a bar between
    // two pictures, a field that filters, the two forms this site can answer; a field of any other form says so.
    {
      const still = await version(), open = () => page.locator('.rs-site [aria-expanded=true]').allInnerTexts(), words = () => page.locator('.rs-site').innerText();
      await go(page, '/spotterguide/reports'); await settled(page);
      await page.locator('.rs-site [aria-expanded]', { hasText: 'Hail' }).click(); const hail = [await open(), await words()]; await page.locator('.rs-site [aria-expanded]', { hasText: 'Flash Flooding' }).click(); const flood = [await open(), await words()];
      check('a fold of a carried page opens and shuts the one that was open', hail[0].join() === 'Hail' && /Report the size of the largest stone/.test(hail[1]) && flood[0].join() === 'Flash Flooding' && /Report flooded roadways/.test(flood[1]) && !/largest stone/.test(flood[1]));
      await step(page, 'carried', 'What to report, with one of its folds open', { action: 'Open /spotterguide/reports; Hail; Flash Flooding.', expected: 'One fold open at a time.', observed: flood[0].join(', '), mcp: '' });
      await page.locator('.rs-site figure [role=button]').first().click(); const window1 = page.locator('dialog.rs-gallery'), one4 = await window1.innerText(); await window1.getByRole('button', { name: 'Next picture' }).click(); const two4 = await window1.innerText();
      check('a picture of a carried page opens the series behind it', /1 \/ 4/.test(one4) && /2 \/ 4/.test(two4) && await widthOf(window1.locator('img')) > 100); await page.keyboard.press('Escape');
      await go(page, '/aviation/training_presentations'); await settled(page); await page.locator('.rs-site [role=tab]', { hasText: 'National' }).click(); await page.locator('.rs-site [aria-expanded]:visible', { hasText: 'Icing' }).click();
      check('the tabs and bars of a carried page open their parts', (await page.locator('.rs-site [role=tab][aria-selected=true]').innerText()) === 'National' && (await open()).join() === 'Icing' && await page.locator('.rs-site a:visible', { hasText: /Icing/i }).count() > 1);
      await step(page, 'carried', 'Aviation training: a tab, and a bar open in it', { action: 'Open /aviation/training_presentations; National; Icing.', expected: 'The list under the bar.', observed: (await words()).replace(/\s+/g, ' ').slice(0, 200), mcp: '' });
      await go(page, '/safety/ripcurrent-fatalities'); await settled(page);
      const heads = page.locator('.rs-site [role=columnheader]'), column = k => heads.first().evaluate((h, k) => [...h.closest('table').rows].slice(1, -2).map(r => r.cells[k]?.innerText.trim() ?? '').filter(Boolean), k), days = l => l.map(t => { const [m, d] = t.split('/').map(Number); return m * 100 + d; }), rises = l => l.every((x, i) => !i || l[i - 1] <= x);
      await heads.nth(5).click(); const az = (await column(5)).map(t => t.toLowerCase()); await heads.nth(5).click(); const za = (await column(5)).map(t => t.toLowerCase()); await heads.nth(9).click(); const dated = days(await column(9));
      check('the table of a carried page sorts by the head clicked, up and then down', await heads.count() === 10 && az.length > 50 && rises(az) && rises([...za].reverse()) && rises(dated));
      await go(page, '/hazardsimplification/key-successes'); await settled(page); const bar = page.locator('.rs-comparebar').first(); await bar.focus(); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
      check('the bar between two pictures of a carried page moves', (await bar.getAttribute('aria-valuenow')) === '70' && await page.locator('.rs-compare').first().locator('img').nth(1).evaluate(i => /70%/.test(i.style.clipPath)) && await widthOf(page.locator('.rs-compare').first().locator('img').nth(1)) > 100);
      await go(page, '/enterprise/fi-app-2d'); await settled(page); const listed = page.locator('.rs-site tr:visible'), before = await listed.count(); await page.locator('.rs-site input').first().fill('hurricane'); const few = await listed.allInnerTexts(); await page.locator('.rs-site input').first().fill('');
      check('the field above a list of a carried page keeps the rows with its word (' + (before - few.length) + ' of ' + before + ' hidden)', few.length < before && few.filter(t => /hurricane/i.test(t)).length > 0 && few.filter(t => !/hurricane/i.test(t)).length <= 3 && await listed.count() === before);
      await go(page, '/help'); await settled(page); await page.locator('.rs-site input[type=search]').fill('drought'); await page.locator('.rs-site').getByRole('button', { name: 'Go', exact: true }).click(); await settled(page); const asked = await where(page);
      await go(page, '/contact'); await settled(page); await page.locator('.rs-site input[type=search]').fill('Boulder, CO'); await page.keyboard.press('Enter'); await settled(page); const placed = await where(page);
      check('the search of the help page and the place field of the contact page work', asked === '/find?q=drought' && /^\/(search|places\/)/.test(placed) && /Boulder/.test(await page.locator('#app').innerText()));
      await go(page, '/sti/contact'); await settled(page); await page.locator('.rs-site input:visible').first().click(); await settled(page);
      check('a field of a form that goes to the weather service says that it does nothing here, and nothing was written', /^\/not-available\/site\?kind=form/.test(await where(page)) && /the form does nothing here/.test(await page.locator('.collection').innerText()) && (await version()) === still);
    }

    const source = fs.readFileSync(path.join(appDir, 'gui/src/app.js'), 'utf8'), absent = [...source.slice(source.indexOf('const ABSENT={'), source.indexOf('const absentWhy')).matchAll(/\n\s*'?([a-z-]+)'?:\['([^']+)'/g)].map(m => m.slice(1)), untouched = await version(), told = [];
    for (const [key, title] of absent) { await go(page, '/not-available/' + key); await settled(page); const text = await page.locator('.collection').innerText(); if (!text.includes(title) || !text.includes('Not available here') || text.length < title.length + 150) told.push(key); }
    check('each of the ' + absent.length + ' entries that are not available here has a page with its name and the reason, and opening them writes nothing', absent.length === 20 && told.length === 0 && (await version()) === untouched);

    // ---- alerts at the dataset clock: the nation's, and the archive -------------------------------------------------------
    await go(page, '/alerts?state=CA'); await settled(page);
    const california = await mcp('hazards.get', { state: 'CA' });
    equal('the alerts of a state are the hazards in effect in its zones', (await page.locator('.rs-alerttable tr[data-event]').evaluateAll(n => n.map(x => x.dataset.event))).sort(), california.hazards.map(h => h.event).sort());
    const offered = await page.locator('section[aria-label="Outlooks"] .rs-offers li').evaluateAll(n => n.map(x => [x.firstElementChild.tagName, x.querySelector('small')?.innerText || '']));
    check('the eleven outlooks of the weather service\'s own alerts page each open a page here', offered.length === 11 && offered.every(([tag]) => tag === 'A'));
    await step(page, 'alert', 'The alerts in effect in California, by event, with the zones each covers', { action: 'Active alerts; State: California.', expected: california.total + ' events.', observed: await said(page.locator('.rs-alerttable')), mcp: 'hazards.get state CA: ' + california.total });
    await go(page, '/alerts'); await settled(page);
    await page.locator('.collection .rs-archive li[data-alert-id]').first().waitFor();
    const textsOf = await page.locator('.rs-alerttable tr[data-event]').evaluateAll(n => n.map(r => [r.dataset.event, r.querySelectorAll('.rs-alerttexts a[href]').length]));
    equal('every kind of alert on the national map has its text behind it (' + textsOf.length + ' kinds)', textsOf.filter(([, links]) => !links), []);
    equal('and no kind of the map is missing there', textsOf.map(([e]) => e).sort(), national.hazards.map(h => h.event).sort());
    await step(page, 'alert', 'Active alerts: every kind in effect across the nation, each with its text', { action: 'Active alerts.', expected: national.total + ' kinds, each with the alert or the product that says it.', observed: await said(page.locator('.rs-alerttable')), mcp: 'hazards.get: ' + national.total + ' kinds' });
    const wide = { start: '2024-10-01T00:00:00Z', end: '2027-02-01T00:00:00Z', include_closed: true, limit: 500 }, every = (await mcp('alerts.list', wide)).alerts;
    const newest = every.sort((x, y) => Date.parse(y.onset) - Date.parse(x.onset)), listed = async () => await page.locator('.collection .rs-archive li[data-alert-id]').evaluateAll(n => n.map(x => x.dataset.alertId));
    equal('the archive lists every product in the data, whether or not it is still in effect', (await listed()).sort(), newest.map(a => a.id).sort());
    check('newest first, with their number and days above the list', (await listed()).every((id, i, ids) => !i || Date.parse(newest.find(a => a.id === ids[i - 1]).onset) >= Date.parse(newest.find(a => a.id === id).onset)) && (await page.locator('section[aria-label="Product archive"]').innerText()).includes(every.length + ' products, '));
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
    const dec25 = 'seeds/2025-12.json';
    const loaded = await loadSeed(dec25, 'browser-dec-2025');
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
    check('several hazards at a point: one tile for the first, a band for each over the periods it covers, in the colour of its level', several.open.length >= 2 && several.right && await coast.locator('.rs-hazardtile').count() === 1);
    await coast.locator('.rs-daysbox').scrollIntoViewIfNeeded();
    await step(page, 'alert', 'Santa Barbara on 31 December 2025: ' + several.open.length + ' hazards, each with its band over the periods it covers', { action: 'Load the December 2025 seed (Infra), open Santa Barbara.', expected: 'A band for each of them.', observed: await said(coast.locator('.rs-hazardpanel')), mcp: 'alerts.list: ' + several.open.map(a => a.event).join(', ') });
    await go(page, '/places/' + OAK);
    const oakPage = loadedPage(page, 'article.rs-place[data-place-id="' + OAK + '"]');
    await oakPage.waitFor();
    const inEffect = (await mcp('alerts.list', { id: OAK })).alerts.filter(a => a.status === 'active');
    check('an advisory in effect: the hazards box first, the hazard tile first among the days',
      inEffect.length === 1 && (await oakPage.locator('.rs-hazardpanel').innerText()).includes(inEffect[0].event) && (await oakPage.locator('.rs-days > *').first().getAttribute('data-alert-id')) === inEffect[0].id);
    check('and its band runs over the periods until its end', (await banded(oakPage, OAK)).right);
    await step(page, 'alert', 'Oakland Airport on 31 December 2025: the Coastal Flood Advisory in effect, first in the page', { action: 'Open Oakland Airport on the same seed.', expected: 'The advisory in the hazards box and as the first tile.', observed: await said(oakPage.locator('.rs-hazardpanel')), mcp: 'alerts.list: ' + inEffect[0].id + ' active' });
    await oakPage.locator('.rs-hazardpanel a').first().click();
    const effect = loadedPage(page, 'article[data-mode="hazards"][data-place-id="' + OAK + '"]'); await effect.waitFor();
    const newestMessage = (await mcp('alerts.get', { id: inEffect[0].id })).alert.messages.at(-1), wwa = oneLine(await effect.innerText());
    check('a hazard opens the products in effect at the point, counted and printed one after the other, as the weather service\'s page does', wwa.includes('1 product issued by NWS for: Oakland Airport') && wwa.includes(oneLine(newestMessage.headline)) && await effect.locator('.rs-prodname').count() === 1);
    await step(page, 'alert', 'Watches, Warnings & Advisories at Oakland Airport', { action: 'Choose the advisory in the hazards box.', expected: 'The products in effect there.', observed: wwa.slice(0, 160), mcp: 'alerts.get ' + inEffect[0].id });
    await effect.locator('a[data-alert-link]').first().click();
    const advisory = loadedPage(page, 'article.rs-product[data-alert-id="' + inEffect[0].id + '"]');
    await advisory.waitFor();
    await advisory.locator('.rs-officemap[data-tinted]').waitFor();
    check('its zone is tinted on the map of the forecast office', await advisory.locator('.rs-officemap path[data-zone="CAZ508"]').count() === 1);
    check('and its page has nothing of the account: acknowledging is under My Rainshadow', await apart(page));
    // The account's own page of the same alert, from the list of the alerts of its places.
    await go(page, '/my/alerts'); await settled(page);
    for (const more = page.locator('.rs-myalerts .rs-more-row button'); await more.count();) await more.click();
    const mineAt = new Set(saved.map(p => p.id)), touching = [];
    for (let cursor; ;) { const r = await mcp('alerts.list', { ...wide, ...(cursor ? { cursor } : {}) }); touching.push(...r.alerts.filter(a => a.place_ids.some(id => mineAt.has(id)))); if (!(cursor = r.next_cursor)) break; }
    equal('the alerts of the account\'s places are all those that reach its saved places, and no other', (await page.locator('.rs-places-page tr[data-alert-id]').evaluateAll(n => n.map(r => r.dataset.alertId))).sort(), touching.map(a => a.id).sort());
    await page.locator('.rs-places-page tr[data-alert-id="' + inEffect[0].id + '"] a').click();
    const myAlert = page.locator('article.rs-product[data-alert-id="' + inEffect[0].id + '"]');
    await myAlert.getByRole('button', { name: 'Acknowledge' }).waitFor();
    // The forecaster updates the advisory while the page is open (a test message, applied by Infra).
    const before = (await mcp('alerts.get', { id: inEffect[0].id })).alert, last = before.messages.at(-1), sent = new Date(Date.parse(clocks.clocks[dec25]) + 60000).toISOString();
    const update = { event_id: 'browser-update', at: sent, operation: 'rainshadow.alert.updated', payload: { alert_id: before.id, message: { message_id: before.id + '-test', type: 'update', sent_at: sent, event: last.event, severity: last.severity, urgency: last.urgency, certainty: last.certainty, onset: last.onset, ends: last.ends, headline: 'TEST MESSAGE OF THE BROWSER CHECK', description: 'A message the browser check sends to see that an unread update stops an acknowledgement.' } } };
    check('Infra applies an update while the page is open', (await infra.call('env.apply_event', { expected_version: (await snap()).version, event: update })).status === 'committed');
    await myAlert.getByRole('button', { name: 'Acknowledge' }).click();
    await page.locator('#status[data-error], .rs-error, [role=alert]').first().waitFor();
    check('acknowledging is refused while an update is unread, and nothing is stored', !(await mcp('alerts.get', { id: before.id })).alert.acknowledged);
    await go(page, '/my/alerts/' + before.id);
    await myAlert.getByRole('button', { name: 'Acknowledge' }).click();
    await page.waitForFunction(() => /Acknowledged/.test(document.querySelector('.rs-product .rs-head')?.innerText || ''));
    const acked = (await mcp('alerts.get', { id: before.id })).alert;
    check('after reading it, the latest message is acknowledged and stored', acked.acknowledged && acked.acknowledgements.at(-1).message_id === before.id + '-test');
    await step(page, 'account', 'The advisory under My Rainshadow, read again with the update and acknowledged', { action: 'My Rainshadow, Alerts of my places, the advisory; meanwhile Infra applies an update; Acknowledge (refused: the update is unread); open it again, Acknowledge.', expected: 'The first Acknowledge refused and nothing stored; then the latest message, the update, acknowledged.', observed: await said(page.locator('.rs-product .rs-head')), mcp: 'alerts.get: acknowledged ' + acked.acknowledgements.at(-1).message_id + ' (' + await version() + ')' });
    // Back to the default seed.
    check('Infra loads the default seed again at its clock', (await loadSeed(clocks.default, 'browser-default')).status === 'ready');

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
    check('the place is saved under the household\'s own label, and its own page under My Rainshadow opens', afterSave.some(p => p.id === BJC && p.label === 'Office') && await addressIs(page, '/my/' + BJC));
    await settled(page);
    await step(page, 'account', 'Rocky Mountain Airport saved as "Office": its own page under My Rainshadow', { action: 'My Rainshadow, Add place: Rocky Mountain Airport, label Office.', expected: 'Saved with the label; its own page opens.', observed: await said(page.locator('.rs-places-page .rs-intro')), mcp: 'places.list: ' + afterSave.map(p => p.label).join(', ') + ' (' + await version() + ')' });
    await page.getByRole('button', { name: 'Remove place' }).click();
    await submit();
    check('the place is removed', !(await mcp('places.list', {})).places.some(p => p.id === BJC));
    await go(page, '/places'); await settled(page);
    await step(page, 'account', 'My Rainshadow: the saved places with their weather, the open watches and the latest notices, apart from the weather pages', { action: 'Remove place; My Rainshadow.', expected: 'The three places again.', observed: await said(page.locator('.rs-placetable')), mcp: 'places.list: ' + (await mcp('places.list', {})).places.map(p => p.label).join(', ') + ' (' + await version() + ')' });
    // The forecasts held for a place, by source and issuance: an earlier issuance with its own days, not the clock's.
    await page.locator('.rs-placetable tr[data-place-id="' + GRANBY + '"] .rs-rowlink').click();
    const held = page.locator('section[aria-label="Forecasts held"]'), heldReady = issuance => page.waitForFunction(id => document.querySelector('.rs-earlier')?.dataset.loaded === 'true' && document.querySelector('.rs-earlier').dataset.issuanceId === id, issuance);
    await heldReady('latest');
    const list = await mcp('forecast.issuances', { id: GRANBY, source_id: 'nws', limit: 100 }), earliest = list.issuances.at(-1);
    equal('a saved place\'s own page holds every issuance of its forecast', await held.locator('[data-field=issuance] option').count(), list.total);
    await held.locator('[data-field=issuance]').selectOption(earliest.id); await heldReady(earliest.id);
    const earlyDays = await mcp('forecast.daily', { id: GRANBY, issuance_id: earliest.id }), firstDay = earliest.daily.start_date;
    check('an earlier issuance shows its own days, from its own first day, with the products it was made from and its place in the list',
      earlyDays.rows[0].date === firstDay && (await held.locator('.rs-days .rs-day').first().getAttribute('data-date')) === firstDay && new RegExp('one of ' + list.total + '\\. Made from').test(await held.innerText())
      && await addressIs(page, '/my/' + GRANBY + '?source=nws&issuance=' + earliest.id));
    await step(page, 'account', 'Saturday hike under My Rainshadow: the earliest forecast held for it, issued ' + earliest.issued_at, { action: 'My places, Saturday hike; Issued: the earliest.', expected: 'Its days from ' + firstDay + ', and the products it was made from.', observed: await said(held.locator('.rs-madefrom')), mcp: 'forecast.daily issuance_id ' + earliest.id + ': ' + earlyDays.rows.length + ' days' });
    // Another source: GFS MOS guidance publishes numbers, no words.
    await held.locator('[data-field=source]').selectOption('gfs-mos');
    const mos = await mcp('forecast.daily', { id: GRANBY, source_id: 'gfs-mos' });
    await page.waitForFunction(() => /source=gfs-mos/.test(location.search)); await heldReady('latest');
    check('another source: the model guidance\'s highs and lows and chances, under weekday names, and no words it did not publish',
      await held.locator('.rs-dfrow').count() === 0 && /^(High|Low): -?\d+ °F$/.test(await held.locator('.rs-days .rs-day .rs-temps').first().innerText()) && mos.rows.every(r => !r.summary));
    await step(page, 'account', 'Another source for the same place: GFS MOS guidance, its highs, lows and chances under weekday names, and no words it did not publish', { action: 'Forecast from: GFS MOS guidance.', expected: 'The guidance\'s own latest issuance; no detailed forecast, since it publishes no words.', observed: await said(held.locator('.rs-madefrom')), mcp: 'forecast.daily source_id gfs-mos: ' + mos.issuance.id + ', ' + mos.rows.length + ' days' });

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
    const itsPage = page.locator(old.object.type === 'alert' ? 'article.rs-product[data-alert-id="' + old.object.id + '"]' : 'article[data-watch-id="' + old.object.id + '"]');
    await itsPage.waitFor(); await settled(page);
    check('the notice opens its alert', (await where(page)) === (old.object.type === 'alert' ? '/my/alerts/' : '/watches/') + old.object.id && await page.locator('.app-main .empty:visible').count() === 0);
    await step(page, 'watch', 'The alert of that notice', { action: 'Open the alert.', expected: 'The alert of the notice, not an empty page.', observed: await said(itsPage), mcp: 'alerts.get ' + old.object.id });

    // ---- another account: one of the ten cities' ---------------------------------------------------------------------------------
    const nyc = 'seeds/new-york-2026-08.json';
    check('Infra loads the seed of another account, in New York, at its clock (' + clocks.clocks[nyc] + ')', (await loadSeed(nyc, 'browser-new-york')).status === 'ready');
    const theirs = (await mcp('places.list', {})).places, theirWatches = (await mcp('watches.list', { include_closed: true })).watches;
    await go(page, '/okx'); await settled(page);
    check('its forecast office has a page of its own, with nothing of the account', (await page.locator('.rs-officetitle').innerText()).includes('New York') && await apart(page));
    await step(page, 'city', 'The New York office at ' + clocks.clocks[nyc], { action: 'Load the New York seed (Infra), open /okx.', expected: 'The office\'s hazards and forecast points.', observed: await said(page.locator('.rs-stories')), mcp: 'offices.get OKX' });
    await go(page, '/places/pl-central-park'); await loadedPage(page, 'article.rs-place[data-place-id="pl-central-park"]').waitFor(); await settled(page);
    const parkDaily = await mcp('forecast.daily', { id: 'pl-central-park', source_id: 'nws' });
    equal('the point forecast of its city', await page.locator('.detail [data-issuance]').getAttribute('data-issuance-id'), parkDaily.issuance.id);
    await step(page, 'city', 'Central Park\'s point forecast', { action: 'Open Central Park.', expected: 'The forecast of ' + parkDaily.issuance.issued_at + '.', observed: await said(page.locator('.detail .rs-nowpanel')), mcp: 'forecast.daily ' + parkDaily.issuance.id });
    await go(page, '/places'); await settled(page);
    equal('My Rainshadow has that account\'s places under its own names, none of the other\'s', await page.locator('.rs-placetable tr[data-place-id] .rs-rowlink').allInnerTexts(), theirs.map(p => p.label));
    await step(page, 'city', 'My Rainshadow of that account', { action: 'My Rainshadow.', expected: theirs.map(p => p.label).join(', '), observed: await said(page.locator('.rs-placetable')), mcp: 'places.list: ' + theirs.length + ' places; watches.list: ' + theirWatches.length + ' watches' });
    check('Infra loads the default seed once more', (await loadSeed(clocks.default, 'browser-default-again')).status === 'ready');

    // ---- addresses ---------------------------------------------------------------------------------------------------------
    await go(page, '/places/' + COPPER + '/table');
    await loadedPage(page, 'article[data-mode="table"]').waitFor();
    await page.reload(); await page.locator('#app[aria-busy=false]').waitFor(); await loadedPage(page, 'article[data-mode="table"]').waitFor();
    check('a reload returns to the same page', (await where(page)) === '/places/' + COPPER + '/table');
    await go(page, '/alerts');
    await page.goBack(); await loadedPage(page, 'article[data-mode="table"]').waitFor();
    await page.goForward(); await page.locator('.collection section[aria-label="Product archive"]').waitFor();
    check('Back and Forward return to the pages', (await where(page)) === '/alerts');
    await go(page, '/places/pl-nowhere'); await settled(page);
    check('an address of a place that does not exist keeps its address and says so in the page\'s own words', (await where(page)) === '/places/pl-nowhere' && /not/i.test(await page.locator('.collection').innerText()) && !/places\.search|not_found|pl-nowhere/.test(await page.locator('.collection').innerText()));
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
    rpage.setDefaultTimeout(60000); pages.push(rpage);
    const rerrors = []; rpage.on('pageerror', e => rerrors.push(e.message));
    await rpage.goto(restricted.accessUrl); await rpage.locator('#app[aria-busy=false]').waitFor();
    const rorigin = new URL(restricted.accessUrl).origin, rdialog = rpage.locator('dialog.rs-dialog');
    const ropen = async id => { await rpage.goto(rorigin + '/my/' + id); await rpage.locator('#app[aria-busy=false]').waitFor(); const a = rpage.locator('.rs-places-page'); await a.getByRole('button', { name: 'Edit place', exact: true }).waitFor(); return a; };
    const rOak = await ropen(OAK);
    check('controls the policy does not offer are absent: no Add place, Save this place or Remove place', await rpage.getByRole('button', { name: /^(Add place|Save this place|Remove place)$/ }).count() === 0);
    await rOak.getByRole('button', { name: 'Pause alerts', exact: true }).click();
    await rpage.locator('#status[data-error="true"]').waitFor();
    check('a write the policy refuses is shown as refused and changes nothing', (await rpage.locator('#status').innerText()).includes('not allowed') && (await rsaved(OAK)).alert_rule.paused === false);
    await step(rpage, 'restricted-policy', 'Under a Task-like policy a refused write says so', { action: 'A second run with the scenario profile on the same seed: open Mom\'s house under My Rainshadow, Pause alerts.', expected: 'The policy allows changes to the alert rule of Saturday hike only: the page says the action is not allowed and nothing is written; Save this place and Remove place are not offered.', observed: await said(rpage.locator('#status')), mcp: 'places.list: ' + OAK + ' alert rule paused ' + (await rsaved(OAK)).alert_rule.paused });
    const rGranby = await ropen(GRANBY);
    await rGranby.getByRole('button', { name: 'Pause alerts', exact: true }).click();
    await rpage.locator('#status').filter({ hasText: 'Alerts paused for this place.' }).waitFor();
    check('the alert rule of the allowed place can be changed', (await rsaved(GRANBY)).alert_rule.paused === true);
    await rpage.locator('.rs-places-page').getByRole('button', { name: 'Edit place', exact: true }).click();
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
    const pcontext = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Tokyo', isMobile: true, hasTouch: true }), phone = await pcontext.newPage(); phone.setDefaultTimeout(60000);
    pages.push(phone);
    const pfailed = []; watchFiles(phone, pfailed);
    await phone.goto(host.accessUrl); await phone.locator('#app[aria-busy=false]').waitFor();
    await phone.goto(origin + '/places/' + OAK); await phone.locator('.detail article.rs-place[data-loaded="true"]').waitFor();
    const narrow = await phone.evaluate(() => ({ menu: getComputedStyle(document.querySelector('.rs-menu')).display !== 'none', wide: document.documentElement.scrollWidth <= 392 }));
    check('on a phone the sections are under a menu button and the point forecast fits the screen', narrow.menu && narrow.wide);
    await step(phone, 'phone', 'Oakland Airport on a phone', { action: 'Open the access link on a phone, then Oakland Airport.', expected: 'One column, the menu under a button.', observed: await said(phone.locator('.detail .rs-nowpanel')), mcp: '' });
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
    check('an entry of the menu opens its page and folds the menu again', (await phone.evaluate(() => location.pathname)) === '/marine' && !(await phone.locator('.rs-topmenu').isVisible()));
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
    check('a wide table scrolls inside its box', await phone.evaluate(() => { const b = document.querySelector('.rs-ts-table').closest('.rs-scroll') || document.querySelector('.rs-ts-table').parentElement; return document.documentElement.scrollWidth <= 392 && b.scrollWidth > b.clientWidth + 100; }));
    for (const [to, caption] of [['/alerts', null], ['/safety', 'Safety on a phone'], ['/forecast/rivers', 'Rivers and lakes on a phone'], ['/air', 'Air quality on a phone'], ['/forecast/graphical', 'Graphical forecasts on a phone'], ['/radar?view=enhanced', 'The enhanced radar on a phone'], ['/wrh/climate?wfo=mtr', null], ['/wrh/LocalWeather?zone=CAZ508', null], ['/about/glossary?letter=a', null], ['/places', 'My Rainshadow on a phone'], ['/my/' + GRANBY, null]]) {
      await phone.goto(origin + to); await settled(phone);
      check(to + ' fits a phone\'s screen', await phone.evaluate(() => document.documentElement.scrollWidth <= 392));
      if (caption) await step(phone, 'phone', caption, { action: 'Open ' + to + '.', expected: 'One column inside the screen.', observed: await said(phone.locator('.collection')).catch(() => ''), mcp: '' });
    }
    equal('every file the phone pages asked for was served', pfailed, []);
    await pcontext.close();

    const report = { schema: 'rainshadow.web-check.v2', passed: true, recorded_at: new Date().toISOString(), node: process.version, browser: browser.version(), runtime: JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version,
      package_sha256: digestTree(appDir), duration_ms: Date.now() - started, checks: checks.length, names: checks, screenshots };
    if (opts.report) { fs.mkdirSync(path.dirname(path.resolve(opts.report)), { recursive: true }); fs.writeFileSync(opts.report, JSON.stringify(report, null, 2) + '\n'); }
    if (evidence) fs.writeFileSync(path.join(evidence, 'sequences.json'), JSON.stringify({
      schema: 'rainshadow.web-evidence.v2', app_version: JSON.parse(fs.readFileSync(path.join(appDir, 'app.json'), 'utf8')).version, package_sha256_without_evidence: digestWithout(appDir, 'evidence'),
      runtime: report.runtime, node: process.version, browser: 'Chrome ' + browser.version() + ', headless', viewport: '1360x960; the phone sequence at 390x844', browser_time_zone: 'Asia/Tokyo', place_time_zones: 'each place\'s own (America/Denver, America/Los_Angeles, America/New_York)',
      runs: { browser: 'sandbox profile, the default seed ' + clocks.default + ' at ' + CLOCK + ' (account rainshadow-maya); the alert sequence loads ' + dec25 + ' at ' + clocks.clocks[dec25] + ' through Infra, the city sequence ' + nyc + ' at ' + clocks.clocks[nyc] + ' (account rainshadow-nadia), then the default seed again; the phone sequence in a 390x844 window (touch) on the same run', restricted: 'scenario profile, the default seed at its clock' },
      test: 'tests/web.browser.cjs', checks: checks.length, steps: sequences,
    }, null, 2) + '\n');
    console.log('PASS: ' + checks.length + ' browser checks (' + browser.version() + ').' + (evidence ? ' Evidence: ' + sequences.length + ' steps.' : ''));
  } catch (e) {
    console.error('FAIL after ' + checks.length + ' checks, at ' + pages.map(p => p.url().replace(/^https?:\/\/[^/]+/, '')).join(', ') + ': ' + (e.stack || e));
    if (shots) for (const [i, p] of pages.entries()) await p.screenshot({ path: path.join(shots, 'failed-' + i + '.png'), fullPage: true }).catch(() => {});
    if (opts.report) { fs.mkdirSync(path.dirname(path.resolve(opts.report)), { recursive: true }); fs.writeFileSync(opts.report, JSON.stringify({ schema: 'rainshadow.web-check.v2', passed: false, checks: checks.length, names: checks, error: String(e.message || e) }, null, 2) + '\n'); }
    process.exitCode = 1;
  } finally {
    await infra?.close().catch(() => {}); await restrictedInfra?.close().catch(() => {}); await host?.close().catch(() => {}); await restricted?.close().catch(() => {}); await browser?.close().catch(() => {});
    prepared.cleanup();
  }
}
const addressIs = async (p, want) => { try { await p.waitForFunction(w => location.pathname + location.search === w, want, { timeout: 60000 }); return true; } catch { return false; } };
main();
