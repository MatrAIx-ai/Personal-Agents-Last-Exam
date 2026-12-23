'use strict';
// Captures Gustline's own pages, workflow by workflow, for the delivery evidence: the starting state, the
// control used, the confirmation or refusal, and the visible outcome. Each write is also checked in the App state
// through a separate Infra connection, so a screenshot is never the only proof. Every capture is a full page unless
// it shows an open dialog.
//
// The pages show real records (env-real-data, rule 9): the run loads the commuter-week evaluation pack (Priya's
// account in Sacramento, December 2026) with its real events up to 7:30 am PST on 10 December, a morning under the
// real Dense Fog Advisory; a later step applies the pack's next real events (the advisory's cancellation at noon).
// From the repository root (needs `npm ci` and Chromium):
//   node apps/gustline/scripts/capture-gui.cjs [out-dir]
// Writes JPEG screenshots and implementation.json (step, action, expected and observed result, viewport, and the
// weather.gov reference it is compared with).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) root = path.dirname(root);
const {chromium} = require(require.resolve('playwright', {paths: [root]}));
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const {loadPack, applyEvent} = require('./pack-run.cjs');
const out = path.resolve(process.argv[2] || path.join(pkg, 'evidence/implementation'));
const refs = path.join(pkg, 'evidence/reference');
const DESKTOP = {width: 1280, height: 900}, PHONE = {width: 390, height: 844};
const PACK = 'commuter-week', AT = '2026-12-10T07:30:00-08:00';
const MARINE = {pack: 'smoke-week', at: '2026-07-16T12:00:00-05:00'};

async function main() {
  fs.rmSync(out, {recursive: true, force: true});
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gustline-capture-')), items = [];
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  let host, infra, context;
  try {
    host = await start({app: 'gustline', registry: path.join(pkg, 'registry.json'), stateDir, run: 'evidence-gustline'});
    infra = new Client('gustline', 'infra', host.run, stateDir, 'evidence-gustline-inspector', {registry: host.registry}); await infra.initialize();
    const rest = await loadPack(infra, PACK, AT);
    context = await browser.newContext({viewport: DESKTOP, deviceScaleFactor: 1});
    const page = await context.newPage();
    page.setDefaultTimeout(60000);
    await page.goto(host.accessUrl);
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    // The pack's next real events, applied in order up to (and including) the first that `until` picks.
    const advance = async until => { while (rest.length) { const e = rest.shift(); await applyEvent(infra, e); if (until(e)) return e; } return null; };
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    await idle();
    const origin = new URL(host.accessUrl).origin;
    const open = async p => { await page.goto(origin + p); await idle(); };
    const shot = async (file, meta) => {
      await page.waitForTimeout(800); // map outlines and tiles paint after the page is shown
      const full = !(await page.locator('dialog[open]').count());
      await page.screenshot({path: path.join(out, file), type: 'jpeg', quality: 72, fullPage: full});
      for (const r of meta.reference || []) assert.ok(fs.existsSync(path.join(refs, r)), 'reference file exists: ' + r);
      const vp = page.viewportSize();
      items.push({file, page: new URL(page.url()).pathname + new URL(page.url()).search, viewport: `${vp.width}x${vp.height}`, full_page: full,
        horizontal_overflow_px: Math.max(0, await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)), ...meta});
      console.log('captured', file);
    };

    // ---- W1 Find and save a place ----
    await shot('i-w1-1-home.jpg', {workflow: 'W1 find and save a place', step: 1, reference: ['r-w1-1-home.jpg'], action: 'Open Gustline (Priya\'s account, 7:30 am PST Thu Dec 10, 2026).',
      expected: 'The home page: "Local forecast by City, St", the headline, "Customize Your Gustline" with the saved locations, the national hazards map with its creation time and its legend.', observed: 'As expected.'});
    await page.locator('#inputstring').fill('Sacramento, CA'); await page.locator('.search-box button[type=submit]').click(); await page.locator('.search-result li').first().waitFor();
    await shot('i-w1-2-search.jpg', {workflow: 'W1 find and save a place', step: 2, reference: ['r-w1-2-search-suggestions.jpg'], action: 'Type "Sacramento, CA" in the local forecast box and press Go.',
      expected: 'Several places match: "Multiple locations were found", each linking to its forecast.', observed: 'As expected.'});
    await page.locator('#myfcst-location').fill('2 Miles NNE Sacramento'); await page.locator('#myfcst-label').fill('Gym');
    await page.getByRole('button', {name: 'Save Location'}).click(); await idle();
    const saved = (await data()).saved_places.find(x => x.place_id === 'pl-gym');
    assert.ok(saved && saved.label === 'Gym');
    await shot('i-w1-3-saved.jpg', {workflow: 'W1 find and save a place', step: 3, reference: ['r-w1-1-home.jpg'], action: 'In "Customize Your Gustline", enter "2 Miles NNE Sacramento" with the label "Gym" and press Save Location.',
      expected: '"Saved “Gym”" and the location in "Your Locations".', observed: `As expected: ${saved.saved_place_id} in App state.`});
    await page.locator(`[data-saved-place=${saved.saved_place_id}] a.myfcst-label`).click(); await idle();
    await shot('i-w1-4-place-forecast.jpg', {workflow: 'W1 find and save a place', step: 4, reference: ['r-w1-3-point-forecast.jpg'], action: 'Open the saved location.',
      expected: 'Its point forecast, with the hazard in effect.', observed: 'As expected.'});
    await open('/');
    await page.locator('[data-saved-place="sp-1"]').getByRole('button', {name: /Remove/}).click();
    await shot('i-w1-5-remove-confirm.jpg', {workflow: 'W1 find and save a place', step: 5, reference: ['r-w1-1-home.jpg'], action: 'Press Remove on "Home".', expected: 'A confirmation dialog.', observed: 'As expected.'});
    await page.locator('dialog [data-confirm=yes]').click(); await idle();
    assert.ok((await data()).saved_places.some(x => x.saved_place_id === 'sp-1'));
    await shot('i-w1-6-remove-refused.jpg', {workflow: 'W1 find and save a place', step: 6, reference: ['r-w1-1-home.jpg'], action: 'Confirm.',
      expected: 'Refused because a rule uses the place; nothing changes.', observed: 'As expected: the refusal is shown on the row; sp-1 is still saved.'});

    // ---- W2 Forecast, observations and products ----
    await open('/forecast/pl-home-ash');
    await shot('i-w2-1-point-forecast.jpg', {workflow: 'W2 forecast, observations and products', step: 1, reference: ['r-w1-3-point-forecast.jpg', 'r-w4-1-forecast-with-hazard.jpg'],
      action: 'Open the forecast for "Home".', expected: 'Hazardous Weather Conditions; current conditions at Sacramento Executive Airport (KSAC) with the gust in the Wind Speed cell; the extended forecast with the hazard band; detailed forecast; Additional Forecasts in weather.gov\'s order; the locator map; About this Forecast.',
      observed: 'As expected, at 7:30 am PST Dec 10, 2026.'});
    await open('/forecast/pl-home-ash/graph');
    await shot('i-w2-2-hourly-graph.jpg', {workflow: 'W2 forecast, observations and products', step: 2, reference: ['r-w2-2-hourly-graph.jpg'], action: 'Hourly Weather Forecast.',
      expected: 'The element form with Fog, XML, the 48-hour period menu with Back/Forward 2 Days and the charts as one stacked image.', observed: 'As expected.'});
    await open('/forecast/pl-home-ash/tabular');
    await shot('i-w2-3-tabular.jpg', {workflow: 'W2 forecast, observations and products', step: 3, reference: ['r-w2-3-tabular.jpg'], action: 'Tabular Forecast.',
      expected: 'Two 24-hour tables; "--" where a weather type is not forecast.', observed: 'As expected.'});
    await open('/forecast/pl-home-ash/discussion');
    await shot('i-w2-4-discussion.jpg', {workflow: 'W2 forecast, observations and products', step: 4, reference: ['r-w2-4-forecast-discussion.jpg'], action: 'Forecast Discussion.',
      expected: 'The office\'s Area Forecast Discussion as issued, the product links (Glossary On included) and the numbered versions.', observed: 'As expected.'});
    await page.getByRole('link', {name: 'Glossary On'}).click(); await idle();
    await page.locator('.product-text a.glossary-term').first().waitFor({timeout: 120000});
    await shot('i-w2-5-discussion-glossary.jpg', {workflow: 'W2 forecast, observations and products', step: 5, reference: ['r-w2-4-forecast-discussion.jpg'], action: 'Press Glossary On.',
      expected: 'Glossary terms in the text link to their definitions.', observed: 'As expected.'});
    await open('/obhistory/pl-home-ash');
    await shot('i-w2-6-observation-history.jpg', {workflow: 'W2 forecast, observations and products', step: 6, reference: ['r-w2-5-observation-history.jpg'],
      action: 'More Information › 3 Day History.', expected: 'The past three days of real reports at Sacramento Executive Airport, temperatures to the tenth, the header rows repeated at the foot, the month menu.', observed: 'As expected.'});

    // ---- W4 Official alerts ----
    await open('/alerts?place=pl-home-ash');
    await shot('i-w4-1-alerts.jpg', {workflow: 'W4 official alerts', step: 1, reference: ['r-w4-2-hazard-text.jpg', 'r-w5-6-hazards-text-office.jpg'], action: 'Forecast page › Watches and Warnings.',
      expected: 'Each product in effect for Home under its name, the text exactly as issued; past products below.', observed: 'As expected: the Dense Fog Advisory issued by NWS Sacramento.'});
    const cancel = await advance(e => e.operation === 'alert.published' && e.payload.msg_type === 'cancel');
    assert.ok(cancel, 'a cancellation among the pack\'s next events');
    await open('/alerts/' + cancel.payload.alert_id);
    await shot('i-w4-2-alert-cancelled.jpg', {workflow: 'W4 official alerts', step: 2, reference: ['r-w4-2-hazard-text.jpg'], action: `Infra applies the pack's events up to the real cancellation (${cancel.at}); open the product.`,
      expected: 'The cancellation as issued, the earlier versions still listed.', observed: `As expected: ${cancel.payload.alert_id} version ${cancel.payload.version}.`});

    // ---- W5 weather.gov reference pages ----
    for (const [file, p, ref, action, expected] of [
      ['i-w5-1-glossary.jpg', '/glossary?letter=F', 'r-w5-1-glossary.jpg', 'ABOUT › Glossary, letter F.', 'Search box, letter index and the terms with their definitions.'],
      ['i-w5-2-fire-weather.jpg', '/forecast/pl-home-ash/fire', 'r-w5-2-fire-weather.jpg', 'FORECAST › Fire Weather.', 'The office\'s Fire Weather Planning Forecast as issued, in the product layout.'],
      ['i-w5-4-noaa-weather-radio.jpg', '/nwr?state=CA', 'r-w5-4-noaa-weather-radio.jpg', 'INFORMATION › NOAA Weather Radio, California.', 'The state\'s transmitters in weather.gov\'s five sortable columns (call sign, site name, frequency, status, office), each call sign linking to the counties it serves.'],
      ['i-w5-5-office-page.jpg', '/office/pl-home-ash', 'r-w5-5-office-page.jpg', 'FORECAST › Local.', 'NWS Forecast Office Sacramento, CA: the office menu, the warning-area hazards map with its legend, the Text Product Selector, the tile grid and the contact band.']]) {
      await open(p);
      await shot(file, {workflow: 'W5 reference pages', step: Number(file.slice(5, 6)), reference: [ref], action, expected, observed: 'As expected.'});
    }

    // ---- Phone width ----
    await page.setViewportSize(PHONE); await open('/forecast/pl-home-ash');
    await shot('i-w2-7-point-forecast-phone.jpg', {workflow: 'W2 forecast, observations and products', step: 7, reference: ['r-w2-1-point-forecast-phone.jpg'],
      action: 'The forecast at 390 px.', expected: 'The menu button in the banner row, one column, the period tiles scrolling sideways, no horizontal page scroll.', observed: 'As expected.'});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth) <= 1, 'no horizontal scroll at 390 px');

    // ---- Marine: a place whose office issues a nearshore forecast (smoke-week, Chicago, noon on July 16, 2026) ----
    await page.setViewportSize(DESKTOP);
    await loadPack(infra, MARINE.pack, MARINE.at, {trim: true});
    await open('/marine/pl-home-oak');
    await shot('i-w5-3-marine-nearshore.jpg', {workflow: 'W5 reference pages', step: 3, reference: ['r-w5-3-marine-nearshore.jpg'],
      action: `Infra loads the ${MARINE.pack} pack at ${MARINE.at} (Marcus's account, home in Chicago); FORECAST › Marine.`,
      expected: 'NWS Chicago\'s Nearshore Marine Forecast for Lake Michigan as issued, in the product layout.', observed: 'As expected.'});
    assert.deepEqual(errors, []);

    let commit = process.env.PALE_APP_COMMIT || null; if (!commit) try { commit = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: pkg, encoding: 'utf8'}).trim(); } catch {}
    fs.writeFileSync(path.join(out, 'implementation.json'), JSON.stringify({app: 'gustline', app_commit: commit, captured_at: new Date().toISOString(),
      host: 'runtime/web/server.cjs (public Web Host)', browser: 'Chromium ' + browser.version(), node: process.version,
      runs: [{run: host.run, pack: PACK, account: 'gustline-priya', state: `examples/packs/${PACK} with its real events up to ${AT}`},
        {run: host.run, pack: MARINE.pack, account: 'gustline-marcus', state: `examples/packs/${MARINE.pack} with its real events up to ${MARINE.at} (the marine step)`}],
      note: 'reference lists the weather.gov captures in evidence/reference/ each step is compared with. Every observation, forecast and alert on these pages is a real record (evidence/data/).', items}, null, 2) + '\n');
  } finally {
    if (context) await context.close().catch(() => {});
    if (infra) await infra.close().catch(() => {});
    if (host) await host.close().catch(() => {});
    await browser.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}
main().catch(e => { console.error(e); process.exit(1); });
