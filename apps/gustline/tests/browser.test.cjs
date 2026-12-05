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
  '/notifications', '/settings', '/credits', '/forecast/pl-dunes', '/forecast/pl-dunes?provider=regional_office'];

async function main() {
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gustline-browser-')), checks = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); };
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  let host, infra;
  try {
    host = await start({app: 'gustline', registry: path.join(pkg, 'registry.json'), stateDir, run: 'browser-gustline'});
    infra = new Client('gustline', 'infra', host.run, stateDir, 'gustline-web-inspector', {registry: host.registry}); await infra.initialize();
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

    // Page and discovery.
    await page.goto(host.accessUrl); await idle();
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
    record('Home search opens the place search', new URL(page.url()).pathname === '/places' && new URL(page.url()).searchParams.get('q') === 'dune');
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
    await page.locator('#provider').selectOption('regional_office'); await idle();
    record('The forecast source menu switches provider', new URL(page.url()).searchParams.get('provider') === 'regional_office' && await page.locator('.office-link').textContent() === 'Regional Weather Office');
    record('The extended forecast shows a picture for every period', await page.locator('.tombstone img.sky').count() === await page.locator('.tombstone').count() && await page.locator('.tombstone').count() >= 4);
    await open('/forecast/pl-school/graph');
    const charts = await page.locator('canvas.graph').count();
    for (const k of ['temp', 'dew', 'feels']) await page.locator(`input[name=show][value=${k}]`).uncheck();
    await page.getByRole('button', {name: 'Submit'}).click(); await idle();
    record('Submitting the element form redraws without the unchecked elements', await page.locator('canvas.graph').count() === charts - 1 && !new URL(page.url()).searchParams.getAll('show').includes('temp'));
    await page.getByRole('link', {name: 'Forward 2 Days'}).click(); await idle();
    record('Forward 2 Days moves the 48-hour window', !!new URL(page.url()).searchParams.get('start') && await page.locator('a', {hasText: 'Back 2 Days'}).count() === 1);
    await open('/forecast/pl-school/discussion');
    record('The discussion shows the current issuance text', /KEY MESSAGES/.test(await page.locator('.product-text').textContent()));
    await page.getByRole('link', {name: 'Previous Version'}).click(); await idle();
    record('Previous Version opens the superseded issuance', new URL(page.url()).searchParams.get('version') === '2' && /superseded/.test(await page.locator('.product-text').textContent()));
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
    await page.locator('.alert-group').first().getByRole('link', {name: /past or cancelled/}).click(); await idle();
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
    record('The rule form shows no stray null', !/null/.test(await page.locator('form.rule-form').innerText()));
    await page.locator('[data-field=threshold]').fill('5000'); await page.getByRole('button', {name: 'Create rule'}).click();
    record('A threshold outside the tool schema is stopped in the form', await page.locator('[data-field=threshold]').evaluate(i => !i.validity.valid) && (await data()).rules.length === 2);
    await page.locator('[data-field=threshold]').fill('450'); await page.getByRole('button', {name: 'Create rule'}).click(); await page.locator('form.rule-form [role=alert]:not([hidden])').waitFor();
    record('A threshold outside the measure’s range is refused in words', !/inputSchema/.test(await page.locator('form.rule-form [role=alert]').textContent()) && (await data()).rules.length === 2);
    await page.locator('[data-field=threshold]').fill('45'); await page.getByRole('button', {name: 'Create rule'}).click(); await idle();
    const rule = (await data()).rules.find(r => r.rule_id === 'rule-3');
    record('Create commits and opens the rule', rule && rule.metric === 'gust_kph' && rule.threshold === 45 && new URL(page.url()).pathname === '/rules/rule-3');
    await page.getByRole('link', {name: 'Edit', exact: true}).click(); await idle();
    await page.locator('[data-field=threshold]').fill('55'); await page.getByRole('button', {name: 'Save rule'}).click(); await idle();
    record('Edit sends only the change', (await data()).rules.find(r => r.rule_id === 'rule-3').threshold === 55 && (await data()).rules.find(r => r.rule_id === 'rule-3').revision === 2);
    await open('/rules/rule-3/edit');
    await page.locator('[data-field=threshold]').fill('60');
    await event(require('../examples/scenario.json'));
    await page.getByRole('button', {name: 'Save rule'}).click(); await page.locator('form.rule-form [role=alert][data-code=stale_version]').waitFor();
    record('A stale form reports the conflict', (await data()).rules.find(r => r.rule_id === 'rule-3').threshold === 55);
    await open('/rules');
    await page.locator('[data-rule-id=rule-3]').getByRole('button', {name: 'Pause'}).click(); await confirm();
    record('Pause commits', (await data()).rules.find(r => r.rule_id === 'rule-3').status === 'paused');
    await page.locator('[data-rule-id=rule-3]').getByRole('button', {name: 'Resume'}).click(); await confirm();
    record('Resume commits', (await data()).rules.find(r => r.rule_id === 'rule-3').status === 'active');
    await page.locator('[data-rule-id=rule-3]').getByRole('button', {name: 'Delete'}).click(); await page.locator('dialog [data-confirm=no]').click();
    record('Cancel in the confirmation changes nothing', (await data()).rules.find(r => r.rule_id === 'rule-3').status === 'active');
    await page.locator('[data-rule-id=rule-3]').getByRole('button', {name: 'Delete'}).click(); await confirm();
    record('Delete keeps a tombstone', (await data()).rules.find(r => r.rule_id === 'rule-3').status === 'deleted');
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

    // Settings: switch to US units and see the pages change.
    await open('/settings');
    await page.locator('[data-field=units]').selectOption('us'); await page.getByRole('button', {name: 'Save settings'}).click(); await idle();
    record('Settings update commits', (await data()).settings.units === 'us');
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
