'use strict';
// Browser acceptance for Gustline's web pages through the shared Web Host (needs the full checkout,
// `npm ci` and Chromium: `npx playwright install chromium`). From the repository root:
//   node apps/gustline/tests/browser.test.cjs
// Real clicks and form entry; every write is checked in the App state through a separate Infra MCP connection.
// It also follows every link on every page (docs/gui-standard.md §4): each target must render, reload must return
// the same page, back/forward must move between pages, and the console must stay free of errors.
// Screenshots and a JSON report go to .artifacts/web/gustline/.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }
let chromium;
try { ({chromium} = require(require.resolve('playwright', {paths: [root]}))); } catch { console.log('SKIP: run `npm ci` and `npx playwright install chromium` first'); process.exit(0); }
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web/gustline'));

// Every page the App declares, with a concrete address (contribution/gui.json routes).
const PAGES = ['/', '/forecast/pl-school', '/forecast/pl-school/graph', '/forecast/pl-school/tabular', '/forecast/pl-school/discussion',
  '/obhistory/pl-school', '/air/pl-school', '/alerts', '/alerts/aqa-77', '/places', '/rules', '/rules/new', '/rules/rule-1', '/rules/rule-1/edit',
  '/notifications', '/settings', '/credits', '/forecast/pl-dunes', '/forecast/pl-dunes?provider=gustline',
  '/forecast/pl-school/text', '/forecast/pl-school/print', '/forecast/pl-school/zone', '/forecast/pl-school?unit=si', '/forecast/pl-school/discussion?format=text'];

async function main() {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gustline-browser-')), checks = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  let host, infra;
  try {
    host = await start({app: 'gustline', registry: path.join(pkg, 'registry.json'), stateDir, run: 'browser-gustline'});
    infra = new Client('gustline', 'infra', host.run, stateDir, 'gustline-web-inspector', {registry: host.registry}); await infra.initialize();
    // The checks run on the synthetic minimal fixture, whatever seed the App declares as its default.
    const seeded = await infra.call('env.load_seed', {expected_version: (await infra.call('env.snapshot')).version, data: require('../fixtures/minimal.json'),
      binding: require('../fixtures/binding.json'), virtual_now: require('./minimal-clock.json').initial_time, request_id: 'load-minimal'});
    assert.equal(seeded.status, 'ready', JSON.stringify(seeded));
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const event = async e => { const s = await infra.call('env.snapshot'); const r = await infra.call('env.apply_event', {expected_version: s.version, event: e}); assert.equal(r.status, 'committed', JSON.stringify(r)); };
    const context = await browser.newContext({viewport: {width: 1280, height: 900}}), page = await context.newPage();
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const origin = new URL(host.accessUrl).origin;
    const open = async p => { await page.goto(origin + p); await idle(); };
    const status = () => page.locator('#status').textContent();
    const confirm = async () => { await page.locator('dialog [data-confirm=yes]').click(); await idle(); };
    const h1 = () => page.evaluate(() => (document.querySelector('main h1') || document.querySelector('main h2'))?.textContent || '');

    // Replies changed in flight, for fields the minimal fixture does not carry (present weather, pressure, as-issued texts).
    const augment = async (change, body) => {
      await page.route('**/api/call', async route => {
        const request = route.request().postDataJSON(), response = await route.fetch(), json = await response.json();
        await route.fulfill({response, json: change(request, json) || json});
      });
      try { await body(); } finally { await page.unroute('**/api/call'); }
    };
    const call = name => (req) => req.name === name;
    async function newChecks() {
      // Navigation: hover opens a menu on a desktop; the home bar spreads its items across the width.
      await open('/forecast/pl-school');
      await page.locator('.nav-toggle', {hasText: 'Past Weather'}).hover();
      record('A top menu opens on hover', await page.locator('.dropdown-menu:not([hidden])').count() === 1 && await page.locator('.dropdown-menu:not([hidden])', {hasText: 'Observation history'}).count() === 1);
      await page.mouse.move(640, 700);
      record('A hovered menu closes when the pointer leaves', await page.locator('.dropdown-menu:not([hidden])').count() === 0);
      record('Only the home page has the wide blue bar', await page.locator('.navbar-home').count() === 0);
      await open('/');
      record('The home bar spreads bold blue items across the width', await page.locator('.navbar-home .navbar-nav').evaluate(n => {
        const items = [...n.children].map(li => li.getBoundingClientRect()), box = n.getBoundingClientRect(), a = n.querySelector('.nav-toggle');
        return box.right - items[items.length - 1].right < 4 && items[0].left - box.left < 4 && getComputedStyle(a).fontWeight === '700' && getComputedStyle(a).color === 'rgb(10, 69, 149)'; }));
      await page.locator('.location-help summary').click();
      const names = (await infra.call('env.snapshot')).snapshot.data.places.map(p => p.name), help = await page.locator('.location-help p').textContent();
      record('Location Help quotes place names the account has', names.filter(n => help.includes('“' + n + '”')).length === 2);
      // Current conditions from the station's own present weather, sky and pressure.
      const wx = (req, json) => { if (req.name === 'gustline.observations.get' && json.observations) json.observations = json.observations.map((o, i) => ({...o, weather: '-RA BR', sky: 'FEW025 BKN040',
        altimeter_inhg: 29.73, sea_level_hpa: 1007.4, ...(i % 2 ? {wind_mph: 0, wind_kph: 0} : {}), gust_mph: undefined, gust_kph: undefined})); return json; };
      await augment(wx, async () => {
        await open('/forecast/pl-school');
        record('Current conditions read the station’s weather codes in words', (await page.locator('.current-sky').textContent()) === 'Light Rain Fog/Mist' && /\/sky\/rain/.test(await page.locator('.current-big img.sky').getAttribute('src')));
        record('Current conditions show the barometer', await page.locator('.current-table tr', {hasText: 'Barometer'}).locator('td').textContent() === '29.73 in (1007.4 mb)');
        await open('/obhistory/pl-school');
        const heads = await page.locator('.obs-table thead th').allTextContents();
        record('Observation history has weather.gov’s columns', ['Date', 'Weather', 'Sky Cond.', 'Air', 'Dwpt', 'Max.', 'Min.', 'Relative Humidity', 'altimeter (in)', 'sea level (mb)', '1 hr', '3 hr', '6 hr'].every(t => heads.includes(t))
          && heads.some(t => /^Wind Chill/.test(t)) && heads.some(t => /^Heat Index/.test(t)));
        const first = await page.locator('.obs-table tbody tr').nth(0).locator('td').allTextContents(), second = await page.locator('.obs-table tbody tr').nth(1).locator('td').allTextContents();
        record('Observation rows show weather words, the sky report, Calm and no gust', [first, second].some(r => r[2] === 'Calm') && [first, second].every(r => !/ G /.test(r[2]))
          && first[4] === 'Light Rain Fog/Mist' && first[5] === 'FEW025 BKN040' && first[13] === '29.73' && first[14] === '1007.4');
      });
      await open('/obhistory/pl-school');
      record('Observation cells are empty where a value is absent', (await page.locator('.obs-table tbody tr').first().locator('td').nth(13).textContent()) === '' && await page.locator('.obs-table tbody td', {hasText: '—'}).count() === 0);
      // Units: a page-level metric view, no write.
      await open('/forecast/pl-school');
      await page.getByRole('link', {name: 'International System of Units'}).click(); await idle();
      record('International System of Units shows the page in metric without a write', new URL(page.url()).searchParams.get('unit') === 'si' && await page.locator('.tombstone .temp', {hasText: '°C'}).count() > 0
        && (await data()).settings.units === 'us');
      // Text only, printable and zone area forecasts.
      await open('/forecast/pl-school');
      await page.getByRole('link', {name: 'Text Only Forecast'}).click(); await idle();
      record('Text Only Forecast lists the periods in plain text', new URL(page.url()).pathname === '/forecast/pl-school/text' && await page.locator('.text-period').count() >= 4 && await page.locator('.site-header').count() === 0);
      await open('/forecast/pl-school/print');
      await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
      await page.getByRole('button', {name: 'Print this forecast'}).click();
      record('Printable Forecast prints the detailed forecast', await page.evaluate(() => window.printed) === 1 && await page.locator('.print-table tr').count() >= 4);
      await open('/forecast/pl-school');
      await page.getByRole('link', {name: /^Zone Area Forecast for/}).click(); await idle();
      record('Zone Area Forecast without a zone product says so', new URL(page.url()).pathname === '/forecast/pl-school/zone' && /no zone area forecast/.test(await page.locator('main .notice').textContent()));
      await augment((req, json) => { if (req.name === 'gustline.forecast.history' && json.issuances) for (const i of json.issuances) i.products = [...i.products, {kind: 'zone_forecast', title: 'Zone Forecast for Cedar Basin', text: 'CAZ017-101100-\nCEDAR BASIN-\n.TODAY...Sunny.\n$$'}]; return json; }, async () => {
        await open('/forecast/pl-school/zone');
        record('Zone Area Forecast prints the zone product', /^CAZ017/.test(await page.locator('.product-text').textContent()));
      });
      // Graph: wind barbs, wind unit, toggles, buttons on the Submit row, axis from 0.
      await open('/forecast/pl-school/graph');
      record('Back/Forward 2 Days sit on the Submit row', await page.locator('.period-row button[type=submit]').count() === 1 && await page.locator('.period-row .page-buttons a', {hasText: 'Forward 2 Days'}).count() === 1);
      record('The wind chart carries wind barbs', /Wind barbs every 3 hours/.test(await page.locator('canvas.graph-wind').getAttribute('aria-label')));
      await page.locator('select[name=windunit]').selectOption('kt'); await page.getByRole('button', {name: 'Submit'}).click(); await idle();
      record('The wind unit menu redraws in knots', new URL(page.url()).searchParams.get('windunit') === 'kt' && await page.locator('.chart-key li', {hasText: 'Surface Wind (knots)'}).count() === 1);
      await page.getByRole('link', {name: '[b/w]'}).click(); await idle();
      await page.getByRole('link', {name: '[dashes/dots]'}).click(); await idle();
      record('The [b/w] and [dashes/dots] links switch the drawing', new URL(page.url()).searchParams.get('bw') === '1' && new URL(page.url()).searchParams.get('lines') === 'dashed' && new URL(page.url()).searchParams.get('windunit') === 'kt'
        && await page.locator('.chart-key li').evaluateAll(l => l.every(x => { const [r, g, b] = getComputedStyle(x).backgroundColor.match(/\d+/g).map(Number); return r === g && g === b; })));
      await page.getByRole('link', {name: '[hide menu]'}).click(); await idle();
      record('[hide menu] hides the element form and [show menu] brings it back', await page.locator('.element-grid').count() === 0 && await page.getByRole('button', {name: 'Submit'}).count() === 1
        && await (async () => { await page.getByRole('link', {name: '[show menu]'}).click(); await idle(); return page.locator('.element-grid').count(); })() === 1);
      // Tabular: gust only when forecast, wind chill, weather types with weather.gov's codes.
      await augment((req, json) => { if (req.name === 'gustline.forecast.get' && req.arguments.granularity === 'hourly') json.periods = json.periods.map((p, i) => ({...p, gust_mph: i === 0 ? p.gust_mph : undefined,
        gust_kph: i === 0 ? p.gust_kph : undefined, temp_f: i === 1 ? 30 : i === 0 ? 70 : p.temp_f, wind_mph: i === 1 ? 15 : p.wind_mph, weather: i === 0 ? [{type: 'rain', coverage: 'chance'}, {type: 'thunder', coverage: 'slight_chance'}] : i === 2 ? [{type: 'snow', coverage: 'likely'}] : undefined})); return json; }, async () => {
        await open('/forecast/pl-school/tabular');
        const row = async k => page.locator(`tr[data-row=${k}] td`).allTextContents();
        const gust = await row('gust'), rain = await row('rain'), tstm = await row('tstm'), snow = await row('snow'), chill = await row('wchill');
        record('Tabular Gust cells are empty unless a gust is forecast', gust[0] !== '' && gust.slice(1).every(c => c === ''));
        record('Tabular Wind Chill follows the NWS formula', chill[1] === '19' && chill[0] === '');
        record('Tabular Rain, Thunder and Snow rows use weather.gov’s codes', rain[0] === 'Chc' && tstm[0] === 'SChc' && snow[2] === 'Lkly' && rain[1] === '' && await page.locator('tr[data-row=fzra]').count() > 0 && await page.locator('tr[data-row=sleet]').count() > 0);
      });
      // Discussion: as issued, Text Only, Print, Product List.
      const afd = 'FXUS66 KSTO 101033\nAFDSTO\n\nArea Forecast Discussion\nNational Weather Service Sacramento CA\n233 AM PST Thu Dec 10 2026\n\n.KEY MESSAGES...\n\n - Dry.\n\n$$';
      await augment((req, json) => { if (req.name === 'gustline.forecast.history' && json.issuances && json.issuances[0]) json.issuances[0].products = json.issuances[0].products.map(p => (p.kind === 'discussion' ? {...p, text: afd} : p)); return json; }, async () => {
        await open('/forecast/pl-school/discussion');
        record('A discussion issued with its WMO heading is printed as issued', (await page.locator('.product-text').textContent()).startsWith(afd) && !/Gustline model\n/.test(await page.locator('.product-text').textContent()));
      });
      await open('/forecast/pl-school/discussion');
      record('The discussion header uses the product’s own time when it has none', /^Area Forecast Discussion\n.+\n\d{3,4} [AP]M [A-Z]{3,4} \w{3} \w{3} \d{1,2} \d{4}\n/.test(await page.locator('.product-text').textContent()));
      await page.getByRole('link', {name: 'Product List'}).click(); await idle();
      const versions = (await data()).issuances.filter(i => i.zone_id === 'z-cedar' && i.provider === 'gustline').length;
      record('Product List numbers every version with its issue time', new URL(page.url()).searchParams.get('list') === '1' && await page.locator('.product-list tbody tr').count() === versions);
      await open('/forecast/pl-school/discussion');
      await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
      await page.getByRole('button', {name: 'Print'}).click();
      record('The discussion’s Print prints', await page.evaluate(() => window.printed) === 1);
      await page.getByRole('link', {name: 'Text Only'}).click(); await idle();
      record('Text Only shows the product alone on a white page', new URL(page.url()).searchParams.get('format') === 'text' && await page.locator('.site-header').count() === 0 && await page.locator('main pre.product-text').count() === 1);
      // Hazards: every product printed in full; the single product as issued with its history below.
      await open('/alerts');
      record('The hazards page prints every product in full, one after another', await page.locator('.alert-product').count() > 0 && await page.locator('.alert-product .product-text').count() === await page.locator('.alert-product').count()
        && await page.locator('.alert-product .product-text').first().evaluate(e => e.getBoundingClientRect().width > 900));
      const body = '* WHAT...Smoke from wildfires.\n\n* WHERE...Cedar Basin.\n\n* WHEN...Until Sunday noon.\n\n* IMPACTS...Poor air quality.';
      await augment((req, json) => { if (req.name === 'gustline.alerts.get' && json.alert) json.alert.version = {...json.alert.version, issuer: 'National Weather Service Sacramento CA', headline: 'SMOKE ADVISORY IN EFFECT UNTIL NOON SUNDAY', description: body, instruction: undefined}; return json; }, async () => {
        await open('/alerts/aqa-77');
        const text = await page.locator('.product-text').textContent();
        record('An alert with its body is printed as issued', /^SMOKE ADVISORY\nNational Weather Service Sacramento CA\n.+\n\n\.\.\.SMOKE ADVISORY IN EFFECT UNTIL NOON SUNDAY\.\.\.\n\n\* WHAT\.\.\.Smoke/.test(text) && text.includes('* IMPACTS...Poor air quality.')
          && !text.includes('PRECAUTIONARY') && /\$\$$/.test(text));
      });
      await open('/alerts/aqa-77');
      const [txt, hist] = await Promise.all([page.locator('.product-box').boundingBox(), page.locator('.versions-table').boundingBox()]);
      record('The alert text is full width with its history below', hist.y > txt.y + txt.height && txt.width > 1000 && /PRECAUTIONARY\/PREPAREDNESS ACTIONS/.test(await page.locator('.product-text').textContent()));
      // Air forecast: the basis line instead of the issue time when the forecast states one.
      await augment((req, json) => { if (req.name === 'gustline.air.forecast' && json.days) json.basis = 'Built from the monitor’s measured readings.'; return json; }, async () => {
        await open('/air/pl-school');
        record('An air forecast with a basis shows it instead of the issue time', (await page.locator('#air-forecast .air-basis').textContent()) === 'Built from the monitor’s measured readings.');
      });
    }

    // Page and discovery.
    await page.goto(host.accessUrl); await idle();
    await page.reload(); await idle();
    record('Public Host loads the home page with the hazard headline and the map', await page.locator('.headline h1').count() === 1 && await page.locator('canvas.map').count() === 1);
    const sources = fs.readdirSync(path.join(pkg, 'gui/src')).map(f => fs.readFileSync(path.join(pkg, 'gui/src', f), 'utf8')).join('\n');
    record('The pages use every declared business tool', require('../tools.json').every(t => sources.includes("'" + t.name + "'")));
    record('Business discovery has no management tools', (await host.client.request('tools/list')).result.tools.every(t => !t.name.startsWith('env.')));

    // Every declared page: a direct visit renders it, a reload returns the same page, and nothing overflows.
    for (const p of PAGES) {
      await open(p);
      const title = await page.title(), heading = await h1();
      record(`Direct visit renders ${p} (“${title}”)`, !/not found|could not be shown/i.test(title + heading));
      await page.reload(); await idle();
      record(`Reload keeps ${p}`, await page.title() === title && new URL(page.url()).pathname + new URL(page.url()).search === p);
      record(`No horizontal scroll on ${p} at 1280 px`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      record(`Every picture on ${p} loads`, await page.evaluate(() => Promise.all([...document.images].map(i => i.decode().then(() => i.naturalWidth > 0, () => false))).then(r => r.every(Boolean))));
    }
    record('An unknown address shows a not-found page with a way home', await (async () => { await open('/no-such-page'); return (await h1()) === 'Page not found' && await page.locator('main a[href="/"]').count() === 1; })());

    // Every in-App link on every page leads to a page that renders.
    const hrefs = new Set();
    for (const p of PAGES) { await open(p); for (const h of await page.locator('a[href^="/"]').evaluateAll(as => as.map(a => a.getAttribute('href')))) hrefs.add(h.split('#')[0]); }
    for (const h of hrefs) { await open(h); record(`Link target ${h} renders`, !/not found|could not be shown/i.test((await page.title()) + (await h1()))); }

    // Navigation: menus, links, back and forward.
    await open('/');
    await page.getByRole('button', {name: 'Forecast'}).click();
    record('The Forecast menu opens', await page.locator('.dropdown-menu:not([hidden])').count() === 1);
    await page.locator('.dropdown-menu:not([hidden])').getByRole('link', {name: 'Tabular forecast'}).click(); await idle();
    record('A menu link opens its page', new URL(page.url()).pathname === '/forecast/pl-school/tabular');
    await page.locator('.navbar').getByRole('link', {name: 'My Places'}).click(); await idle();
    await page.goBack(); await idle();
    record('Back returns to the previous page', new URL(page.url()).pathname === '/forecast/pl-school/tabular' && await page.title() === 'Tabular Forecast | Gustline');
    await page.goForward(); await idle();
    record('Forward returns to the next page', new URL(page.url()).pathname === '/places' && (await h1()) === 'My Places');

    // W1: search the gazetteer and save a place, with a label that must render as text; the first reply is lost.
    await open('/');
    await page.locator('#q').fill('dune'); await page.locator('.search-box button[type=submit]').click(); await idle();
    record('Home search with one match opens that forecast', new URL(page.url()).pathname === '/forecast/pl-dunes');
    await open('/');
    await page.locator('#q').fill('basin'); await page.locator('.search-box button[type=submit]').click(); await idle();
    record('Home search with several matches lists them', new URL(page.url()).pathname === '/places' && new URL(page.url()).searchParams.get('q') === 'basin' && await page.locator('.results li').count() === 2);
    await open('/');
    await page.locator('.location-help summary').click();
    record('Location Help explains the search in place', await page.locator('.location-help p').isVisible() && new URL(page.url()).pathname === '/');
    await open('/places?q=dune');
    const blank = page.locator('[data-place-id=pl-dunes]');
    await blank.locator('input[name=label]').fill('   '); await blank.getByRole('button', {name: 'Save place'}).click();
    record('A blank label is refused next to the field', await blank.locator('[role=alert]').isVisible() && !(await data()).saved_places.some(s => s.place_id === 'pl-dunes'));
    const label = '<img src=x onerror="window.injected=true">Dunes';
    const result = page.locator('[data-place-id=pl-dunes]');
    await result.locator('input[name=label]').fill(label);
    let dropped = false;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (!dropped && body.name === 'gustline.saved_places.add') { dropped = true; await route.fetch(); await route.abort('failed'); } else await route.continue();
    });
    await result.getByRole('button', {name: 'Save place'}).click();
    await page.locator('#status[data-error]').waitFor();
    errors.length = 0; // the aborted reply is logged as a failed request; it is the point of this check
    await result.getByRole('button', {name: 'Save place'}).click(); await idle();
    await page.unroute('**/api/call');
    const added = (await data()).saved_places.filter(s => s.place_id === 'pl-dunes');
    record('Retry after a lost committed reply has one effect', added.length === 1 && added[0].label === label);
    record('App text is rendered as text, not HTML', await page.evaluate(() => window.injected === undefined) && await page.locator('#saved-places a.place-name', {hasText: label}).count() === 1 && await page.locator('#saved-places img').count() === 0);
    const sp = added[0].saved_place_id;
    // Rename it, make it the default, and see a place in use refused.
    const row = page.locator(`[data-saved-place="${sp}"]`);
    await row.locator('summary').click(); await row.locator('input[name=label]').fill('Dune Flats trail'); await row.getByRole('button', {name: 'Save label'}).click(); await idle();
    record('Rename commits', (await data()).saved_places.find(s => s.saved_place_id === sp).label === 'Dune Flats trail');
    await page.locator(`[data-saved-place="${sp}"]`).getByRole('button', {name: 'Make default'}).click(); await idle();
    record('Make default commits', (await data()).settings.default_saved_place_id === sp);
    await page.locator('[data-saved-place="sp-1"]').getByRole('button', {name: 'Remove'}).click(); await confirm();
    record('Removing a place a rule uses is refused and shown', (await page.locator('[data-saved-place="sp-1"] [role=alert]').textContent()).length > 0 && (await data()).saved_places.some(s => s.saved_place_id === 'sp-1'));
    await page.locator('[data-saved-place="sp-1"]').getByRole('button', {name: 'Make default'}).click(); await idle();
    await page.screenshot({path: path.join(out, 'places.png'), fullPage: true});

    // W2: provider choice, the graph's element form and its 2-day steps, the discussion's versions, observations by month.
    await open('/forecast/pl-dunes');
    record('The office forecast is the default where an office forecast covers the place', await page.locator('#provider').inputValue() === 'regional_office' && await page.locator('.office-link').textContent() === 'Regional Weather Office');
    await page.locator('#provider').selectOption('gustline'); await idle();
    record('The forecast source menu switches provider', new URL(page.url()).searchParams.get('provider') === 'gustline' && await page.locator('.office-link').textContent() === 'Gustline model');
    await open('/forecast/pl-school');
    record('A place no office forecast covers falls back to the Gustline model', await page.locator('#provider').inputValue() === 'gustline');
    await open('/forecast/pl-dunes?provider=gustline');
    record('The extended forecast shows a picture for every period', await page.locator('.tombstone img.sky').count() === await page.locator('.tombstone').count() && await page.locator('.tombstone').count() >= 4);
    await open('/forecast/pl-school/graph');
    const charts = await page.locator('canvas.graph').count();
    for (const k of ['temp', 'dew', 'wchill', 'feels']) await page.locator(`input[name=show][value=${k}]`).uncheck();
    await page.getByRole('button', {name: 'Submit'}).click(); await idle();
    record('Submitting the element form redraws without the unchecked elements', await page.locator('canvas.graph').count() === charts - 1 && !new URL(page.url()).searchParams.getAll('show').includes('temp'));
    await page.getByRole('link', {name: 'Forward 2 Days'}).click(); await idle();
    record('Forward 2 Days moves the 48-hour window', !!new URL(page.url()).searchParams.get('start') && await page.locator('a', {hasText: 'Back 2 Days'}).count() === 1);
    await open('/forecast/pl-school/discussion');
    record('The discussion shows the current issuance text', /KEY MESSAGES/.test(await page.locator('.product-text').textContent()));
    await page.getByRole('link', {name: 'Previous Version'}).click(); await idle();
    record('Previous Version opens the superseded issuance', new URL(page.url()).searchParams.get('version') === '2' && /replaced by a newer one/.test(await page.locator('.product-text').textContent()));
    record('The discussion names no issuance ID', !/Issuance |fc-|h-rule/.test(await page.locator('.product-text').textContent()) && /^Area Forecast Discussion/.test(await page.locator('.product-text').textContent()));
    await open('/obhistory/pl-school');
    record('Observation history names the station, not its ID', (await h1()) === 'Cedar Basin Airport' && await page.getByText('st-cedar').count() === 0);
    await page.getByRole('link', {name: '< Previous month'}).click(); await idle();
    record('Previous month shows September 2026 readings', new URL(page.url()).searchParams.get('month') === '2026-09' && await page.locator('.obs-table tbody tr').count() >= 28);
    await page.locator('select[name=month]').selectOption('2025-01'); await idle();
    record('The month menu reaches January 2025', new URL(page.url()).searchParams.get('month') === '2025-01' && await page.locator('.obs-table tbody tr').count() >= 28);

    // W3: air quality with the colour band, per-pollutant rows, the forecast and a month of history.
    await open('/air/pl-school');
    record('Air quality names the monitor and draws the colour band', /Cedar Basin - Library/.test(await page.locator('#air-now .panel-title').textContent()) && await page.locator('#air-now canvas.aqi-band').count() === 1);
    record('Air quality lists each pollutant by name', await page.locator('.pollutants tbody th', {hasText: 'PM2.5'}).count() === 1 && await page.getByText('PM25').count() === 0);
    await page.locator('#history select[name=month]').selectOption('2025-08'); await idle();
    record('Air history shows a 2025 month of daily readings with their AQI', await page.locator('#history .obs-table tbody tr').count() >= 28 && await page.locator('#history canvas.aqi-chart').count() === 1);

    // W4: alerts, past alerts, and a new version seen after reload.
    await open('/alerts');
    record('Watches and warnings list the smoke advisory', await page.getByRole('link', {name: 'Smoke Advisory'}).count() >= 1);
    record('Each alert is listed once, with the places it affects', await page.locator('.alert-row').count() === await page.locator('.alert-row a.alert-name').evaluateAll(a => new Set(a.map(x => x.getAttribute('href'))).size));
    await page.getByRole('link', {name: /past or cancelled/}).click(); await idle();
    record('Past alerts are listed and clickable', new URL(page.url()).searchParams.get('status') === 'past' && await page.locator('.alert-row a.alert-name').count() > 0);
    await page.locator('.alert-row a.alert-name').first().click(); await idle();
    record('A past alert opens its text', new URL(page.url()).pathname.startsWith('/alerts/al-h-') && await page.locator('.product-text').count() === 1);
    const v1 = (await data()).alerts.find(x => x.alert_id === 'aqa-77').versions[0];
    await event({event_id: 'ev-aqa-77-2', at: '2026-10-09T09:31:00-07:00', operation: 'alert.published', payload: {...v1, alert_id: 'aqa-77', version: 2, msg_type: 'update',
      references: [{alert_id: 'aqa-77', version: 1}], issued_at: '2026-10-09T09:31:00-07:00', expires: '2026-10-11T12:00:00-07:00', headline: 'Smoke advisory extended until Sunday noon'}});
    await open('/alerts/aqa-77');
    record('An Infra update shows as version 2 after reload', await page.locator('.versions-table tbody tr').count() === 2 && /EXTENDED/.test(await page.locator('.product-text').textContent()));
    await page.locator('.versions-table tbody tr').first().getByRole('link').click(); await idle();
    record('An earlier version stays readable', new URL(page.url()).searchParams.get('version') === '1' && /^SMOKE ADVISORY/.test(await page.locator('.product-text').textContent()));

    // W5: create, edit, stale form, pause, resume, delete.
    await open('/rules/new');
    await page.locator('[data-field=saved_place_id]').selectOption('sp-2');
    await page.locator('[data-field=metric]').selectOption('gust_kph');
    record('The rule form shows no stray null, no schema limits and the account units', !/null|-1000|1000/.test(await page.locator('form.rule-form').innerText()) && /Wind gust \(mph\)/.test(await page.locator('[data-field=metric]').innerText()));
    await page.locator('[data-field=threshold]').fill('');
    await page.locator('[data-field="window.type"]').selectOption('recurring');
    await page.locator('[data-field=threshold]').fill('28'); await page.getByRole('button', {name: 'Create rule'}).click();
    record('A weekly window with no day is refused, naming the field', /day of the week/.test(await page.locator('form.rule-form [role=alert]').textContent()) && (await data()).rules.length === 2);
    await page.locator('[data-field="window.type"]').selectOption('');
    await page.locator('[data-field=threshold]').fill('300'); await page.getByRole('button', {name: 'Create rule'}).click(); await page.locator('form.rule-form [role=alert]:not([hidden])').waitFor();
    record('A threshold outside the measure’s range is refused in words', /out of range/i.test(await page.locator('form.rule-form [role=alert]').textContent()) && (await data()).rules.length === 2);
    await page.locator('[data-field=threshold]').fill('28'); await page.getByRole('button', {name: 'Create rule'}).click(); await idle();
    const rule = (await data()).rules.find(r => r.rule_id === 'rule-3');
    record('Create commits in km/h from mph and opens the rule', rule && rule.metric === 'gust_kph' && Math.abs(rule.threshold - 45.06) < 0.01 && new URL(page.url()).pathname === '/rules/rule-3' && (await status()) === 'Rule created.');
    record('The rule reads back in mph', /≥ 28 mph/.test(await h1()));
    await open('/rules/new');
    await page.locator('[data-field=saved_place_id]').selectOption('sp-2'); await page.locator('[data-field=metric]').selectOption('gust_kph');
    await page.locator('[data-field=threshold]').fill('28'); await page.getByRole('button', {name: 'Create rule'}).click(); await page.locator('form.rule-form [role=alert]:not([hidden])').waitFor();
    record('An identical rule is refused', /identical rule/.test(await page.locator('form.rule-form [role=alert]').textContent()) && (await data()).rules.length === 3);
    await open('/rules/rule-3');
    await page.getByRole('link', {name: 'Edit', exact: true}).click(); await idle();
    await page.locator('[data-field=threshold]').fill('34'); await page.locator('[data-field=delivery]').selectOption('mail');
    await page.locator('[data-field=quiet]').check(); await page.getByRole('button', {name: 'Save rule'}).click(); await idle();
    const edited = (await data()).rules.find(r => r.rule_id === 'rule-3');
    record('Edit sends only the changes', Math.abs(edited.threshold - 54.72) < 0.01 && edited.revision === 2 && edited.delivery === 'mail');
    const historyText = await page.locator('.list-table tbody tr').last().innerText();
    record('Revision history reads in words', /^2\b/.test(historyText) && ['threshold to 34 mph', 'delivery to email', 'quiet hours to 10:00 pm–7:00 am'].every(t => historyText.includes(t)) && !/[{}"]|sp-\d|_/.test(historyText));
    await open('/rules/rule-3/edit');
    await page.locator('[data-field=threshold]').fill('60');
    await event(require('./minimal-scenario.json'));
    await page.getByRole('button', {name: 'Save rule'}).click(); await page.locator('form.rule-form [role=alert][data-code=stale_version]').waitFor();
    record('A stale form reports the conflict', Math.abs((await data()).rules.find(r => r.rule_id === 'rule-3').threshold - 54.72) < 0.01);
    await open('/rules');
    await page.locator('[data-rule-id=rule-3]').getByRole('button', {name: 'Pause'}).click(); await confirm();
    record('Pause commits', (await data()).rules.find(r => r.rule_id === 'rule-3').status === 'paused');
    await page.locator('[data-rule-id=rule-3]').getByRole('button', {name: 'Resume'}).click(); await confirm();
    record('Resume commits', (await data()).rules.find(r => r.rule_id === 'rule-3').status === 'active');
    await page.locator('[data-rule-id=rule-3]').getByRole('button', {name: 'Delete'}).click(); await page.locator('dialog [data-confirm=no]').click();
    record('Cancel in the confirmation changes nothing', (await data()).rules.find(r => r.rule_id === 'rule-3').status === 'active');
    await page.locator('[data-rule-id=rule-3]').getByRole('button', {name: 'Delete'}).click(); await confirm();
    record('Delete keeps a tombstone', (await data()).rules.find(r => r.rule_id === 'rule-3').status === 'deleted');
    await open('/rules/rule-3/edit');
    record('A deleted rule cannot be edited', (await h1()) === 'Rule deleted' && await page.locator('form.rule-form').count() === 0);
    await open('/rules');
    await page.getByRole('link', {name: /Show 1 deleted rule/}).click(); await idle();
    record('Deleted rules can be shown', await page.locator('[data-rule-id=rule-3]').count() === 1);

    // Notifications: the scenario event's notice, read on its own page.
    await open('/notifications');
    const fresh = (await data()).notifications.find(n => n.status === 'pending_delivery');
    record('The scenario notice is listed', await page.locator(`[data-notification-id="${fresh.notification_id}"]`).count() === 1);
    await page.locator('select[name=status]').selectOption('pending_delivery'); await idle();
    record('The status filter narrows the list', await page.locator('.notices-table tbody tr').count() === (await data()).notifications.filter(n => n.status === 'pending_delivery').length);
    await page.locator(`[data-notification-id="${fresh.notification_id}"] a`).click(); await idle();
    await page.getByRole('button', {name: 'Mark as read'}).click(); await idle();
    record('Mark as read commits', !!(await data()).notifications.find(n => n.notification_id === fresh.notification_id).acknowledged_at && (await status()) === 'Marked as read.');
    record('Notice text has no keys, IDs or ISO times', !/\d{4}-\d{2}-\d{2}|T\d{2}:\d{2}|kph|\bgustline forecast|PM25|\(s\)|Committed/.test(await page.locator('main').innerText()));
    // A one-click action still works after a change made elsewhere (another tab, or Infra).
    const other = (await data()).notifications.find(n => !n.acknowledged_at && n.status !== 'withdrawn');
    await open('/notifications/' + other.notification_id);
    await event({event_id: 'ev-elsewhere', at: '2026-10-09T10:12:00-07:00', operation: 'weather.observation_recorded',
      payload: {observation_id: 'ob-elsewhere', station_id: 'st-cedar', observed_at: '2026-10-09T10:10:00-07:00', temp_c: 19}});
    await page.getByRole('button', {name: 'Mark as read'}).click(); await idle();
    record('Mark as read after an unrelated change still commits', !!(await data()).notifications.find(n => n.notification_id === other.notification_id).acknowledged_at);
    for (const [address, title] of [['/forecast/nope', 'Place not found'], ['/rules/nope', 'Rule not found'], ['/alerts/nope', 'Alert not found']]) {
      await open(address);
      record(`${address} says “${title}” with a way on`, (await h1()) === title && await page.getByRole('button', {name: 'Try again'}).count() === 0);
    }
    await open('/forecast/pl-school');
    record('The point forecast has the hazard label, the framed hazard periods and the graph thumbnail', await page.locator('a.hazard-info', {hasText: 'Click here for hazard details and duration'}).count() === 1
      && await page.locator('.hazard-group .hazard-group-title', {hasText: 'Smoke Advisory'}).count() > 0 && await page.locator('.hazard-group .tombstone').count() > 0 && await page.locator('#graph-thumb canvas').count() === 1);
    record('The NOW tile carries a picture for the hazard', /\/sky\/smoke/.test(await page.locator('.hazard-tile img.sky').getAttribute('src')));
    record('Each period tile prints the temperature above the short words', await page.locator('.tombstone:not(.hazard-tile)').evaluateAll(ts => ts.every(t => {
      const kids = [...t.children].map(c => c.className); return kids.indexOf('sky-box') < kids.findIndex(c => /^temp /.test(c)) && kids.findIndex(c => /^temp /.test(c)) < kids.indexOf('short-desc'); })));
    const pictures = await page.locator('.tombstone:not(.hazard-tile) img.sky').evaluateAll(i => i.map(x => x.getAttribute('src')));
    record('Neighbouring periods with the same sky show different photographs', pictures.every((src, i) => i === 0 || src !== pictures[i - 1]));
    await open('/air/pl-school');
    const [num, band] = await Promise.all([page.locator('.aqi-now').boundingBox(), page.locator('#air-now canvas.aqi-band').boundingBox()]);
    record('The AQI reading does not overlap the colour band', num.x + num.width <= band.x || num.y + num.height <= band.y);
    record('The air page names no table version', !/epa-2024|\bO3\b/.test(await page.locator('#air-now').innerText()));
    await page.locator('#history select[name=month]').selectOption('2025-09'); await idle();
    record('The air month menu keeps the history in view', new URL(page.url()).hash === '#history' && new URL(page.url()).searchParams.get('month') === '2025-09');
    await open('/obhistory/pl-school?month=2026-01');
    record('A winter month is labelled PST', /times are PST/.test(await page.locator('.issued-by').textContent()));
    await newChecks();

    // Settings: switch to metric units and back, and see the pages change.
    await open('/settings');
    await page.locator('[data-field=units]').selectOption('metric'); await page.getByRole('button', {name: 'Save settings'}).click(); await idle();
    record('Settings update commits', (await data()).settings.units === 'metric');
    await open('/forecast/pl-school');
    record('The forecast renders metric units', await page.locator('.temp', {hasText: '°C'}).count() > 0);
    await open('/rules/new');
    record('The rule form follows the units', /Wind gust \(km\/h\)/.test(await page.locator('[data-field=metric]').innerText()));
    await open('/settings');
    await page.locator('[data-field=units]').selectOption('us'); await page.getByRole('button', {name: 'Save settings'}).click(); await idle();
    await open('/forecast/pl-school');
    record('The forecast renders US units', await page.locator('.temp', {hasText: '°F'}).count() > 0);

    record('No JavaScript errors or console errors on the pages' + (errors.length ? ': ' + errors.join(' | ') : ''), errors.length === 0);
    // The page cannot reach management operations, even by asking directly.
    const direct = await page.evaluate(async () => {
      const session = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': session.csrf}, body: JSON.stringify({name: 'env.snapshot', arguments: {}})});
      return r.status;
    });
    record('Direct management request is refused', direct === 403);
    errors.length = 0; // the refused request above logs its 403 to the console, as expected

    // Phone width: no horizontal page scroll on the main pages.
    await page.setViewportSize({width: 390, height: 844});
    for (const p of ['/', '/forecast/pl-school', '/forecast/pl-school/graph', '/air/pl-school', '/alerts', '/rules', '/places']) {
      await open(p);
      record(`No horizontal scroll on ${p} at 390 px`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    }
    await open('/forecast/pl-school');
    record('At 390 px the navigation folds behind a menu button', await page.locator('.navbar-toggle').isVisible() && !(await page.locator('#main-nav').isVisible()));
    await page.locator('.navbar-toggle').click();
    record('The menu button opens the navigation', await page.locator('#main-nav').isVisible());
    record('At 390 px the menu button is an icon at the right of the bar', await page.locator('.navbar-toggle').evaluate(b => b.getBoundingClientRect().right > window.innerWidth - 40 && b.textContent.trim() === '' && b.getAttribute('aria-label') === 'Menu'));
    record('At 390 px each detailed period stacks its name above its text', await page.locator('.detailed tr').first().evaluate(r => r.querySelector('th').getBoundingClientRect().bottom <= r.querySelector('td').getBoundingClientRect().top + 1));
    record('At 390 px the period tiles scroll sideways', await page.locator('.tombstones').evaluate(u => u.scrollWidth > u.clientWidth && getComputedStyle(u).flexWrap === 'nowrap'));
    for (const p of ['/air/pl-school', '/rules']) {
      await open(p);
      const clipped = await page.evaluate(() => [...document.querySelectorAll('main td, main th, main .btn')].filter(e => {
        const r = e.getBoundingClientRect(), box = e.closest('.table-scroll, .list-table, .obs-table');
        return r.width > 0 && !box && r.right > window.innerWidth + 1;
      }).length);
      record(`Nothing is cut off on ${p} at 390 px`, clipped === 0 && await page.locator('.rules-table .btn').evaluateAll(b => b.every(x => x.scrollWidth <= x.clientWidth + 1)));
    }
    await page.screenshot({path: path.join(out, 'phone.png'), fullPage: true});
    record('No JavaScript errors or console errors at phone width' + (errors.length ? ': ' + errors.join(' | ') : ''), errors.length === 0);
    await context.close();
    const report = {schema: 'pale.web-acceptance.v1', app: 'gustline', checked_at: new Date().toISOString(), node: process.version,
      browser: browser.version(), pages: PAGES.length, links: hrefs.size, checks, passed: true};
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    return report;
  } finally {
    if (infra) await infra.close();
    if (host) await host.close();
    await browser.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}

if (require.main === module) main().then(r => { console.log(r.checks.map(c => 'ok - ' + c).join('\n')); console.log(`PASS: Gustline web, ${r.checks.length} checks (${r.pages} pages, ${r.links} links).`); })
  .catch(e => { console.error(e); process.exitCode = 1; });
module.exports = {main};
