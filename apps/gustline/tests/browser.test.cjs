'use strict';
// Browser acceptance for Gustline's web pages through the shared Web Host (needs the full checkout,
// `npm ci` and Chromium: `npx playwright install chromium`). From the repository root:
//   node apps/gustline/tests/browser.test.cjs
// Real clicks and form entry; every write is checked in the App state through a separate Infra MCP connection.
// It opens every declared page directly and after a reload, follows every in-App link on every page
// (docs/gui-standard.md §4), uses the menus and back/forward, and checks the console stays free of errors.
// Screenshots and a JSON report go to .artifacts/web/gustline/.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }
let chromium;
try { ({chromium} = require(require.resolve('playwright', {paths: [root]}))); } catch { console.log('SKIP: run `npm ci` and `npx playwright install chromium` first'); process.exit(0); }
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web/gustline'));

// Every page the App declares, with a concrete address (contribution/gui.json routes).
const PAGES = ['/', '/forecast/pl-school', '/forecast/pl-school/graph', '/forecast/pl-school/tabular', '/forecast/pl-school/text', '/forecast/pl-school/print',
  '/forecast/pl-school/discussion', '/forecast/pl-school/zone', '/forecast/pl-school/fire', '/marine/pl-school', '/obhistory/pl-school', '/office/pl-school',
  '/astro/pl-school', '/alerts', '/alerts?past=1', '/alerts?place=pl-dunes', '/alerts/aqa-77', '/glossary', '/glossary?letter=B', '/nwr', '/nwr?state=CA', '/credits',
  '/forecast/pl-dunes', '/forecast/pl-dunes?provider=gustline', '/forecast/pl-school?unit=si', '/forecast/pl-school/discussion?format=text'];

async function main() {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gustline-browser-')), checks = [], timings = {};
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
    const context = await browser.newContext({viewport: {width: 1280, height: 900}, acceptDownloads: true}), page = await context.newPage();
    page.setDefaultTimeout(30000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const origin = new URL(host.accessUrl).origin;
    const open = async p => { await page.goto(origin + p); await idle(); };
    const h1 = () => page.evaluate(() => (document.querySelector('main h1') || document.querySelector('main h2') || document.querySelector('main pre'))?.textContent.slice(0, 80) || '');
    const noScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    // Replies changed in flight, for fields the minimal fixture does not carry (present weather, gusts, tenths, as-issued texts).
    const augment = async (change, body) => {
      await page.route('**/api/call', async route => {
        const request = route.request().postDataJSON(), response = await route.fetch(), json = await response.json();
        await route.fulfill({response, json: change(request, json) || json});
      });
      try { await body(); } finally { await page.unroute('**/api/call'); }
    };

    await page.goto(host.accessUrl); await idle();

    // Every declared page directly, after a reload, and without horizontal scroll at 1280 px.
    for (const p of PAGES) {
      const t = Date.now(); await open(p); timings[p] = Date.now() - t;
      const title = await page.title(), head = await h1();
      record(`Page ${p} renders`, !/not found|could not be shown|not available/i.test(title + head));
      await page.reload(); await idle();
      record(`Page ${p} returns after a reload`, await page.title() === title && await h1() === head);
      record(`No horizontal scroll on ${p} at 1280 px`, await noScroll());
    }
    // Every in-App link on every page renders.
    const hrefs = new Set();
    for (const p of PAGES) { await open(p); for (const h of await page.locator('a[href^="/"]').evaluateAll(as => as.map(a => a.getAttribute('href')))) hrefs.add(h.split('#')[0]); }
    for (const h of hrefs) { await open(h); record(`Link target ${h} renders`, !/not found|could not be shown|not available/i.test((await page.title()) + (await h1()))); }
    for (const gone of ['/places', '/rules', '/notifications', '/settings', '/air/pl-school']) { await open(gone); record(`Removed page ${gone} is not served`, /Page not found/.test(await page.title())); }
    record('No page links to a removed page', ![...hrefs].some(h => /^\/(places|rules|notifications|settings|air)\b/.test(h)));

    // Menus: weather.gov's top menus with only implemented entries; hover opens; a menu link opens its page; back/forward.
    await open('/forecast/pl-school');
    const menus = await page.locator('.navbar-nav > li').evaluateAll(l => l.map(x => x.querySelector('a,button').textContent.trim().toUpperCase()));
    record('The top menus are weather.gov’s, without empty ones', JSON.stringify(menus) === JSON.stringify(['HOME', 'FORECAST', 'PAST WEATHER', 'INFORMATION', 'ABOUT']));
    await page.locator('.nav-toggle', {hasText: 'Past Weather'}).hover();
    record('A top menu opens on hover', await page.locator('.dropdown-menu:not([hidden])', {hasText: 'Astronomical Data'}).count() === 1);
    await page.mouse.move(640, 700);
    record('A hovered menu closes when the pointer leaves', await page.locator('.dropdown-menu:not([hidden])').count() === 0);
    await page.locator('.nav-toggle', {hasText: 'Forecast'}).click();
    const forecastItems = await page.locator('.dropdown-menu:not([hidden]) a').allTextContents();
    record('FORECAST lists Local, Fire Weather, Sunrise/Sunset and Active Alerts (no Marine where the office issues none)', JSON.stringify(forecastItems) === JSON.stringify(['Local', 'Fire Weather', 'Sunrise/Sunset', 'Active Alerts']));
    await page.locator('.dropdown-menu:not([hidden])').getByRole('link', {name: 'Fire Weather'}).click(); await idle();
    record('A menu link opens its page', new URL(page.url()).pathname === '/forecast/pl-school/fire' && /Routine Fire Wx Fcst/.test(await h1()));
    await page.locator('.nav-toggle', {hasText: 'Information'}).click();
    await page.locator('.dropdown-menu:not([hidden])').getByRole('link', {name: 'NOAA Weather Radio'}).click(); await idle();
    await page.goBack(); await idle();
    record('Back returns to the previous page', new URL(page.url()).pathname === '/forecast/pl-school/fire');
    await page.goForward(); await idle();
    record('Forward returns to the next page', new URL(page.url()).pathname === '/nwr' && (await page.title()) === 'NWR Station Listing | Gustline');
    await open('/');
    record('The home and office pages have the wide blue bar', await page.locator('.navbar-home').count() === 1);

    // Home: search, Customize box (save with a lost reply retried once, label as text, remove, refused remove), hazards map and legend.
    await page.locator('#inputstring').fill('Holloman'); await page.locator('.search-box button[type=submit]').click(); await idle();
    record('Home search with one match opens that forecast', new URL(page.url()).pathname === '/forecast/pl-dunes');
    await open('/');
    await page.locator('#inputstring').fill('Davis, CA'); await page.locator('.search-box button[type=submit]').click();
    await page.locator('.search-result li').first().waitFor();
    record('Home search with several matches lists them to choose from', await page.locator('.search-result li').count() === 2 && new URL(page.url()).pathname === '/');
    record('The home page draws the hazards map with its legend and note', await page.locator('canvas.hazards-map').count() === 1 && /Click on the map above for detailed alerts/.test(await page.locator('.hazard-map figcaption').textContent()));
    await page.locator('#myfcst-location').fill('Holloman'); await page.locator('#myfcst-label').fill('   ');
    await page.getByRole('button', {name: 'Save Location'}).click();
    record('A blank label is refused next to the field', await page.locator('.myfcst-form [role=alert]').isVisible() && !(await data()).saved_places.some(s => s.place_id === 'pl-dunes'));
    const label = '<img src=x onerror="window.injected=true">Dunes';
    await page.locator('#myfcst-label').fill(label);
    let dropped = false;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (!dropped && body.name === 'gustline.saved_places.add') { dropped = true; await route.fetch(); await route.abort('failed'); } else await route.continue();
    });
    await page.getByRole('button', {name: 'Save Location'}).click();
    await page.locator('#status[data-error]').waitFor();
    errors.length = 0; // the aborted reply is logged as a failed request; it is the point of this check
    await page.unroute('**/api/call');
    record('A lost reply reports that the change may not have been saved', /may not have been saved/.test(await page.locator('#status').textContent()));
    await page.getByRole('button', {name: 'Save Location'}).click(); await idle();
    const saved = (await data()).saved_places.filter(s => s.place_id === 'pl-dunes');
    record('Sending again after a lost reply saves the place once', saved.length === 1 && saved[0].label === label);
    record('The label renders as text, not HTML', await page.locator('.myfcst-label', {hasText: 'Dunes'}).textContent() === label && await page.evaluate(() => !window.injected));
    const row = page.locator(`[data-saved-place=${saved[0].saved_place_id}]`);
    await row.getByRole('button', {name: /Remove/}).click(); await page.locator('dialog [data-confirm=yes]').click(); await idle();
    record('Remove deletes the saved place', !(await data()).saved_places.some(s => s.place_id === 'pl-dunes') && await page.locator('.myfcst-label', {hasText: 'Dunes'}).count() === 0);
    await page.locator('[data-saved-place=sp-1]').getByRole('button', {name: /Remove/}).click(); await page.locator('dialog [data-confirm=yes]').click(); await idle();
    record('A refused removal shows the App’s reason and keeps the place', /rule refers to this saved place/i.test(await page.locator('[data-saved-place=sp-1] [role=alert]').textContent()) && (await data()).saved_places.some(s => s.saved_place_id === 'sp-1'));
    await page.locator('[data-saved-place=sp-2]').getByRole('button', {name: /Remove/}).click(); await page.locator('dialog [data-confirm=no]').click();
    record('Cancel in the confirmation changes nothing', (await data()).saved_places.some(s => s.saved_place_id === 'sp-2'));

    // Point forecast: the station with its code, the gust in the Wind Speed cell, More Information, the links in weather.gov's order.
    const gusty = (req, json) => { if (req.name === 'gustline.forecast.point' && json.latest_observation) { const o = json.latest_observation; Object.assign(o, {wind_mph: 12, wind_kph: 19.3, gust_mph: 24, gust_kph: 38.6, wind_dir_deg: 225, weather: '-RA BR', sky: 'FEW025 BKN040', altimeter_inhg: 29.73, sea_level_hpa: 1007.4}); } return json; };
    await augment(gusty, async () => {
      await open('/forecast/pl-school');
      record('Current conditions name the station with its code', (await page.locator('#current-conditions .panel-title').textContent()) === 'University Airport (KEDU)');
      record('Current conditions give the station’s own Lat/Lon/Elev', (await page.locator('#current-conditions .panel-sub').textContent()) === 'Lat: 38.53150°N Lon: 121.78650°W Elev: 68.0ft.');
      record('The gust goes into the Wind Speed cell, with no Gusts row', (await page.locator('.current-table tr', {hasText: 'Wind Speed'}).locator('td').textContent()) === 'SW 12 G 24 mph' && await page.locator('.current-table th', {hasText: 'Gust'}).count() === 0);
      record('Current conditions read the station’s weather codes and barometer', (await page.locator('.current-sky').textContent()) === 'Light Rain Fog/Mist' && (await page.locator('.current-table tr', {hasText: 'Barometer'}).locator('td').textContent()) === '29.73 in (1006.77 mb)');
    });
    let calls = 0; const count = r => { if (r.url().endsWith('/api/call')) calls++; };
    page.on('request', count); await open('/forecast/pl-dunes'); page.off('request', count);
    record('The point forecast is one read', calls === 1);
    await open('/forecast/pl-school');
    record('More Information lists the office, 3 Day History and the hourly forecast', JSON.stringify(await page.locator('.more-info a').allTextContents()) === JSON.stringify(['Local Forecast Office', '3 Day History', 'Hourly Weather Forecast']));
    record('Additional Forecasts follow weather.gov’s order', JSON.stringify(await page.locator('#additional .link-block a').allTextContents()) === JSON.stringify(['Forecast Discussion', 'Printable Forecast', 'Text Only Forecast', 'Hourly Weather Forecast', 'Tabular Forecast', 'International System of Units', 'Watches and Warnings'])
      && /^Zone Area Forecast for Central Yolo and Northeast Solano Counties Including Woodland and Davis, CA$/.test(await page.locator('.zone-link a').textContent()));
    record('The office is named and linked as on weather.gov', (await page.locator('.office h3 a').textContent()) === 'Sacramento, CA');
    record('The locator map is drawn on USGS tiles with its credit', await page.locator('canvas.locator-map').count() === 1 && /USGS The National Map/.test(await page.locator('.map-footer').textContent()));
    await page.getByRole('link', {name: 'International System of Units'}).click(); await idle();
    record('International System of Units shows the page in metric without a write', new URL(page.url()).searchParams.get('unit') === 'si' && await page.locator('.tombstone .temp', {hasText: '°C'}).count() > 0 && (await data()).settings.units === 'us');
    await open('/forecast/pl-school');
    await page.getByRole('link', {name: 'Text Only Forecast'}).click(); await idle();
    record('Text Only Forecast lists the periods as text', new URL(page.url()).pathname === '/forecast/pl-school/text' && await page.locator('.text-period').count() >= 4);
    await open('/forecast/pl-school/print');
    await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
    await page.locator('.print-button').click();
    record('Printable Forecast prints', await page.evaluate(() => window.printed) === 1 && await page.locator('.print-tiles .tombstone').count() >= 4);

    // Hourly graph: weather.gov's elements only (with Fog), one chart image, XML, 2-day steps.
    await open('/forecast/pl-school/graph');
    const boxes = await page.locator('.element-grid label').allTextContents();
    record('The graph form has weather.gov’s elements, Fog included, and no others', boxes.some(b => /^Fog/.test(b.trim())) && !boxes.some(b => /Feels|Gusts|Thunder \(%\)|Precipitation amount/.test(b)) && await page.locator('.element-grid fieldset').count() === 3 && /Forecast Source/.test(await page.locator('.element-grid fieldset').nth(2).textContent()));
    record('The graph is one stacked image', await page.locator('.charts canvas').count() === 1 && /temp/.test(await page.locator('canvas.graph-image').getAttribute('data-panels')));
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.xml-button').click()]);
    const xml = fs.readFileSync(await download.path(), 'utf8');
    record('XML downloads the shown hours as DWML', /<dwml version="1.0"/.test(xml) && (xml.match(/<start-valid-time>/g) || []).length > 0);
    await page.locator('input[name=show][value=fog]').check(); await page.getByRole('button', {name: 'Submit'}).click(); await idle();
    record('Fog adds its strip to the image', new URL(page.url()).searchParams.getAll('show').includes('fog') && /fog/.test(await page.locator('canvas.graph-image').getAttribute('data-panels')));
    record('Back/Forward 2 Days sit on the Submit row', await page.locator('.period-row button[type=submit]').count() === 1 && await page.locator('.period-row .page-buttons').count() === 1);
    await page.getByRole('link', {name: '[hide menu]'}).click(); await idle();
    record('[hide menu] hides the element form', await page.locator('.element-grid').count() === 0 && await page.getByRole('button', {name: 'Submit'}).count() === 1);

    // Tabular: no Feels like / Thunder (%) rows; a weather type not forecast prints "--".
    await augment((req, json) => { if (req.name === 'gustline.forecast.point' && json.forecast) { const H = json.forecast.hourly, first = H.findIndex((p, i) => Date.parse((H[i + 1] || p).start) > Date.parse(json.as_of) || Date.parse(p.start) >= Date.parse(json.as_of));
      json.forecast.hourly = H.map((p, i) => ({...p, weather: i === first ? [{type: 'rain', coverage: 'chance'}] : null})); } return json; }, async () => {
      await open('/forecast/pl-school/tabular');
      const names = await page.locator('.tabular th').allTextContents(), rain = await page.locator('tr[data-row=rain] td').allTextContents();
      record('Tabular has no Feels like or Thunder (%) rows', !names.some(n => /Feels like|Thunder \(%\)/.test(n)));
      const given = rain.filter(c => c !== '');
      record('Tabular categorical cells print weather.gov’s codes and "--" when empty', rain.length === 48 && given[0] === 'Chc' && given.slice(1).every(c => c === '--') && (await page.locator('tr[data-row=snow] td').allTextContents()).filter(c => c).every(c => c === '--'));
    });

    // Discussion: versions, Text Only, Print, Product List, Glossary On.
    const afd = 'FXUS66 KSTO 091033\nAFDSTO\n\nArea Forecast Discussion\nNational Weather Service Sacramento CA\n333 AM PDT Fri Oct 9 2026\n\n.DISCUSSION...\nA dry cold front crosses the valley. The cold front clears by noon.\n\n$$';
    await augment((req, json) => { if (req.name === 'gustline.forecast.history' && json.issuances && json.issuances[0]) json.issuances[0].products = json.issuances[0].products.map(p => (p.kind === 'discussion' ? {...p, text_id: 'tx-test', text: afd} : p)); return json; }, async () => {
      await open('/forecast/pl-school/discussion');
      record('A discussion issued with its WMO heading is printed as issued', (await page.locator('.product-text').textContent()).startsWith('FXUS66 KSTO'));
      await page.getByRole('link', {name: 'Glossary On'}).click(); await idle();
      await page.locator('.product-text a.glossary-term').first().waitFor({timeout: 120000});
      const term = page.locator('.product-text a.glossary-term', {hasText: /cold front/i}).first();
      record('Glossary On links glossary terms found in the text', new URL(page.url()).searchParams.get('glossary') === '1' && await term.count() === 1 && /^\/glossary\?letter=C#term-cold-front$/.test(await term.getAttribute('href')));
      record('Glossary On links every occurrence, as weather.gov does', await page.locator('.product-text a.glossary-term', {hasText: /^cold front$/i}).count() === 2);
    });
    await page.locator('.product-text a.glossary-term', {hasText: /cold front/i}).first().click(); await idle();
    record('A glossary link opens the term’s definition', new URL(page.url()).pathname === '/glossary' && await page.locator('#term-cold-front').count() === 1);
    await open('/glossary?letter=F');
    record('Glossary definitions keep weather.gov’s bold words, lists and tables', await page.locator('.def-table th', {hasText: 'Rating'}).count() === 1 && await page.locator('.def-list li').count() > 0 && await page.locator('.def-text b', {hasText: 'Fujita Scale'}).count() >= 1);
    await open('/forecast/pl-school/discussion');
    const versions = await page.locator('#versions a, #versions b').count();
    record('The discussion numbers its versions', versions >= 2);
    await page.locator('#versions a').first().click(); await idle();
    record('A version link opens that version', new URL(page.url()).searchParams.get('version') === '2');
    await page.getByRole('link', {name: 'Product List'}).click(); await idle();
    record('Product List numbers every version', await page.locator('.product-list tbody tr').count() === versions);
    await page.getByRole('link', {name: 'Text Only'}).click(); await idle();
    record('Text Only shows the product alone on a white page', new URL(page.url()).searchParams.get('format') === 'text' && await page.locator('.site-header').count() === 0 && await page.locator('main pre.product-text').count() === 1);

    // Observation history: tenths, header row repeated at the foot, months that have records only.
    await augment((req, json) => { if (req.name === 'gustline.observations.get' && json.observations && json.observations.length) json.observations[json.observations.length - 1].temp_f = 53.14; return json; }, async () => {
      await open('/obhistory/pl-school');
      record('Observation temperatures show the tenth where reported', (await page.locator('.obs-table tbody tr').first().locator('td').nth(6).textContent()) === '53.1');
    });
    record('The header rows are repeated at the foot of the table', await page.locator('.obs-table tfoot tr').count() === 3 && (await page.locator('.obs-table tfoot th').allTextContents()).includes('6 hour'));
    const all = (await data()).observations.filter(o => o.station_id === 'st-kedu'), recorded = new Set(all.map(o => o.observed_at.slice(0, 7)));
    const options = (await page.locator('select[name=month] option').evaluateAll(o => o.map(x => x.value))).filter(Boolean);
    record('The month menu lists only months that have records', options.length === recorded.size && options.every(m => recorded.has(m)));
    const first = [...options].sort()[0];
    await page.locator('select[name=month]').selectOption(first); await idle();
    record('The first month has no "< Previous month"', new URL(page.url()).searchParams.get('month') === first && await page.getByRole('link', {name: '< Previous month'}).count() === 0 && await page.getByRole('link', {name: 'Next month >'}).count() === 1);

    // Watches and warnings: each product as <h3>, <hr>, <pre>, no filters; a new version via Infra appears.
    await open('/alerts');
    record('The hazards page prints each product under its heading in a grey box, with no filters or status pills', await page.locator('.wwa-product .product-name').count() > 0 && await page.locator('.wwa-product .product-box pre.product-text').count() > 0
      && /products? issued by NWS for: /.test(await page.locator('.issued-for').textContent())
      && await page.locator('main select').count() === 0 && await page.locator('.alert-status').count() === 0);
    await page.getByRole('link', {name: 'Past products'}).click(); await idle();
    record('Past products stay reachable as a list of headlines', new URL(page.url()).searchParams.get('past') === '1' && await page.locator('.past-list a').count() > 0);
    const v1 = (await data()).alerts.find(x => x.alert_id === 'aqa-77').versions[0];
    await event({event_id: 'ev-aqa-77-2', at: '2026-10-09T09:31:00-07:00', operation: 'alert.published', payload: {...v1, alert_id: 'aqa-77', version: 2, msg_type: 'update',
      references: [{alert_id: 'aqa-77', version: 1}], issued_at: '2026-10-09T09:31:00-07:00', expires: '2026-10-11T12:00:00-07:00', headline: 'Smoke advisory extended until Sunday noon'}});
    await open('/alerts/aqa-77');
    record('An Infra update shows as version 2', await page.locator('.product-tools b', {hasText: '2'}).count() === 1 && /EXTENDED/.test(await page.locator('.product-text').textContent()));
    await page.locator('.product-tools a', {hasText: /^1$/}).click(); await idle();
    record('The earlier version stays readable', new URL(page.url()).searchParams.get('version') === '1');

    // Glossary, weather radio, office and sun pages.
    await open('/glossary');
    await page.locator('#glossary-q').fill('front'); await page.getByRole('button', {name: 'Search'}).click(); await idle();
    record('Glossary search lists matching terms', new URL(page.url()).searchParams.get('query') === 'front' && await page.locator('.terms dt').count() > 0);
    await page.locator('.letters a', {hasText: /^W$/}).click(); await idle();
    record('Glossary browses by letter', new URL(page.url()).searchParams.get('letter') === 'W' && (await page.locator('.terms dt').first().textContent()).startsWith('W'));
    await open('/nwr');
    await page.locator('.states a', {hasText: 'California'}).click(); await idle();
    record('NOAA Weather Radio lists a state’s transmitters', await page.locator('.nwr-table tbody tr').count() > 5 && /CALLSIGN/.test(JSON.stringify(await page.locator('.nwr-table th').allTextContents())));
    const firstSign = await page.locator('.nwr-table tbody tr td').first().textContent();
    await page.getByRole('button', {name: 'Sort by CALLSIGN'}).click(); await page.getByRole('button', {name: 'Sort by CALLSIGN'}).click();
    record('The station table sorts by a column', (await page.locator('.nwr-table tbody tr td').first().textContent()) !== firstSign);
    await page.locator('.nwr-table tbody a').first().click(); await idle();
    await page.goBack(); await idle();
    record('The station listing says when it was current', /This information was current on: \w{3}, \d{2} \w{3} \d{4} \d{2}:\d{2}:\d{2} GMT/.test(await page.locator('.nwr-modified').textContent()));
    await page.locator('.nwr-table tbody a').first().click(); await idle();
    record('A call sign opens the transmitter with the counties it serves', new URL(page.url()).searchParams.get('site') && await page.locator('.nwr-counties tbody tr').count() > 0);
    await open('/forecast/pl-school/zone');
    record('The zone area forecast is a MapClick page with the zone’s periods', /Zone Area Forecast/.test(await page.title()) && await page.locator('#detailed-forecast').count() === 1);
    await open('/');
    await page.locator('#inputstring').fill('Davis');
    await page.locator('.search-suggest li').first().waitFor();
    record('The search box suggests places as one types, each labelled', await page.locator('.search-suggest li').count() === 2 && /Kids' school|Home/.test(await page.locator('.search-suggest').textContent()));
    await open('/office/pl-school');
    record('The office page names the office, its address and its products', /NWS Forecast Office Sacramento, CA/.test(await h1()) && /3310 El Camino/.test(await page.locator('.site-footer').textContent()) && /\(916\) 979-3051/.test(await page.locator('.office-band').textContent()) && await page.locator('.product-selector option').count() >= 2);
    record('The office page has weather.gov’s row of thumbnail tiles to its pages', await page.locator('.office-tiles .tile').count() >= 5 && await page.locator('.wrapper.www').count() === 1);
    await open('/glossary?letter=F');
    record('The glossary is a bare page, as glossary.php is', await page.locator('.site-header').count() === 0 && /Here are the results for the letter/.test(await page.locator('main').textContent()));
    await open('/astro/pl-school');
    await page.getByRole('link', {name: 'Next day >'}).click(); await idle();
    record('Sunrise/Sunset steps a day', new URL(page.url()).searchParams.get('date') === '2026-10-10' && /Sunrise/.test(await page.locator('.astro-table').textContent()));

    record('No JavaScript errors or console errors on the pages' + (errors.length ? ': ' + errors.join(' | ') : ''), errors.length === 0);
    await page.setViewportSize({width: 1280, height: 900}); await open('/forecast/pl-school'); await page.screenshot({path: path.join(out, 'forecast.png'), fullPage: true});

    // Phone width: a thin banner strip with the menu button on its own row, no horizontal scroll.
    await page.setViewportSize({width: 390, height: 844});
    for (const p of PAGES.filter(x => !/format=text/.test(x))) { await open(p); record(`No horizontal scroll on ${p} at 390 px`, await noScroll()); }
    await open('/forecast/pl-school');
    const toggle = page.locator('.navbar-header .navbar-toggle');
    record('At 390 px the banner is a thin strip and the menu button sits on its own row below it, as on weather.gov', await toggle.isVisible() && await page.evaluate(() => { const b = document.querySelector('.banner').getBoundingClientRect(), t = document.querySelector('.navbar-toggle').getBoundingClientRect(); return b.height <= 40 && t.top >= b.bottom; }));
    await toggle.click();
    record('The menu button opens the menus', await page.locator('#main-nav.open').isVisible());
    await page.screenshot({path: path.join(out, 'phone.png'), fullPage: true});
    record('No JavaScript errors or console errors at phone width' + (errors.length ? ': ' + errors.join(' | ') : ''), errors.length === 0);
    await context.close();
    const report = {schema: 'pale.web-acceptance.v1', app: 'gustline', checked_at: new Date().toISOString(), node: process.version,
      browser: browser.version(), pages: PAGES.length, links: hrefs.size, load_ms: timings, checks, passed: true};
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
