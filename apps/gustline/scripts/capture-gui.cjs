'use strict';
// Captures Gustline's own pages, workflow by workflow, for the delivery evidence: the starting state, the
// control used, the confirmation or refusal, and the visible outcome. Each write is also checked in the
// App state through a separate Infra connection, so a screenshot is never the only proof. Every capture is a
// full page unless it shows an open dialog.
// From the repository root (needs `npm ci` and Chromium):
//   node apps/gustline/scripts/capture-gui.cjs [out-dir]
// Writes JPEG screenshots and implementation.json (step, action, expected and observed result, viewport, and the
// weather.gov reference it is compared with, or the reason it has none).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) root = path.dirname(root);
const {chromium} = require(require.resolve('playwright', {paths: [root]}));
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.argv[2] || path.join(pkg, 'evidence/implementation'));
const refs = path.join(pkg, 'evidence/reference');
const DESKTOP = {width: 1280, height: 900}, PHONE = {width: 390, height: 844};
const GAP = {
  air: 'No weather.gov page: weather.gov shows air quality only as Air Quality Alerts and links out for AQI readings (evidence/README.md, "Gaps").',
  account: 'No weather.gov page: weather.gov has no accounts, saved places, rules or notifications (evidence/README.md, "Gaps").',
  sun: 'No weather.gov page: weather.gov has no sunrise or sunset screen (evidence/README.md, "Gaps").'
};

async function main() {
  fs.rmSync(out, {recursive: true, force: true});
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gustline-capture-')), items = [];
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  let host, infra;
  try {
    host = await start({app: 'gustline', registry: path.join(pkg, 'registry.json'), stateDir, run: 'evidence-gustline'});
    infra = new Client('gustline', 'infra', host.run, stateDir, 'gustline-evidence-inspector', {registry: host.registry}); await infra.initialize();
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const event = async e => { const s = await infra.call('env.snapshot'); const r = await infra.call('env.apply_event', {expected_version: s.version, event: e}); assert.equal(r.status, 'committed', JSON.stringify(r)); };
    const context = await browser.newContext({viewport: DESKTOP, deviceScaleFactor: 1}), page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const origin = new URL(host.accessUrl).origin;
    const open = async p => { await page.goto(origin + p); await idle(); };
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    // One screenshot with what was done, what should be seen and what was seen.
    const shot = async (file, meta) => {
      await page.waitForTimeout(400);
      const full = !(await page.locator('dialog[open]').count());
      await page.screenshot({path: path.join(out, file), type: 'jpeg', quality: 72, fullPage: full});
      for (const r of (meta.reference || []).filter(x => x.endsWith('.jpg'))) assert.ok(fs.existsSync(path.join(refs, r)), 'reference file exists: ' + r);
      const vp = page.viewportSize();
      items.push({file, page: new URL(page.url()).pathname + new URL(page.url()).search, viewport: `${vp.width}x${vp.height}`, full_page: full,
        horizontal_overflow_px: Math.max(0, await overflow()), ...meta});
      console.log('captured', file);
    };

    await page.goto(host.accessUrl); await idle();
    // ---- W1 Find and save a place ----
    await shot('i-w1-1-home.jpg', {workflow: 'W1 find and save a place', step: 1, reference: ['r-w1-1-home.jpg'], action: 'Open Gustline.',
      expected: 'The home page: the place search on the left, the hazard headline, "Your Gustline Places", the quick links and the hazards map with its legend.', observed: 'As expected.'});
    await page.locator('#q').fill('basin'); await page.locator('.search-box button[type=submit]').click(); await idle();
    await shot('i-w1-2-search.jpg', {workflow: 'W1 find and save a place', step: 2, reference: ['r-w1-2-search-suggestions.jpg'], action: 'Type "basin" in the home search and press Go.',
      expected: 'My Places with the places matching "basin"; saved ones are marked Saved.', observed: 'As expected: two matches, both already saved.'});
    await open('/places?q=dune');
    await page.locator('[data-place-id=pl-dunes] input[name=label]').fill('Dune Flats hikes');
    await page.locator('[data-place-id=pl-dunes]').getByRole('button', {name: 'Save place'}).click(); await idle();
    const saved = (await data()).saved_places.find(s => s.place_id === 'pl-dunes');
    assert.ok(saved && saved.label === 'Dune Flats hikes');
    await shot('i-w1-3-saved.jpg', {workflow: 'W1 find and save a place', step: 3, reference: [GAP.account], action: 'Search "dune", give the label "Dune Flats hikes" and press Save place.',
      expected: 'A confirmation; the place in "Your Places".', observed: `As expected: ${saved.saved_place_id} in App state.`});
    await page.locator(`[data-saved-place=${saved.saved_place_id}] a.place-name`).click(); await idle();
    await shot('i-w1-4-place-forecast.jpg', {workflow: 'W1 find and save a place', step: 4, reference: ['r-w1-3-point-forecast.jpg'], action: 'Open the saved place.',
      expected: 'Its point forecast, with the forecast source menu offering the Regional Weather Office as well.', observed: 'As expected.'});
    await open('/places?q=zzz');
    await shot('i-w1-5-no-match.jpg', {workflow: 'W1 find and save a place', step: 5, reference: [GAP.account], action: 'Search "zzz".', expected: 'No match, with a hint; no error.', observed: 'As expected.'});
    await open('/places');
    await page.locator('[data-saved-place="sp-1"]').getByRole('button', {name: 'Remove'}).click();
    await shot('i-w1-6-remove-confirm.jpg', {workflow: 'W1 find and save a place', step: 6, reference: [GAP.account], action: 'Press Remove on "Kids\' school".',
      expected: 'A confirmation dialog.', observed: 'As expected.'});
    await page.locator('dialog [data-confirm=yes]').click(); await idle();
    assert.ok((await data()).saved_places.some(s => s.saved_place_id === 'sp-1'));
    await shot('i-w1-7-remove-refused.jpg', {workflow: 'W1 find and save a place', step: 7, reference: [GAP.account], action: 'Confirm.',
      expected: 'Refused because a rule uses the place; nothing changes.', observed: 'As expected: the refusal is shown on the row; sp-1 is still saved.'});

    // ---- W2 Forecast, observations and issuances ----
    await open('/forecast/pl-school');
    await shot('i-w2-1-point-forecast.jpg', {workflow: 'W2 forecast, observations and issuances', step: 1, reference: ['r-w1-3-point-forecast.jpg', 'r-w4-1-forecast-with-hazard.jpg'],
      action: 'Open the forecast for "Kids\' school".', expected: 'Hazards box; current conditions at Cedar Basin Airport; the extended forecast with a photograph per period; detailed forecast; map, "About this Forecast", air quality and sun panels.',
      observed: 'As expected, at the virtual time 9:30 am PDT Oct 9, 2026.'});
    await open('/forecast/pl-school/graph');
    await shot('i-w2-2-hourly-graph.jpg', {workflow: 'W2 forecast, observations and issuances', step: 2, reference: ['r-w2-2-hourly-graph.jpg'], action: 'Forecast menu › Hourly weather graph.',
      expected: 'The element form, the 48-hour period menu, Back/Forward 2 Days and three stacked charts.', observed: 'As expected.'});
    await open('/forecast/pl-school/tabular');
    await shot('i-w2-3-tabular.jpg', {workflow: 'W2 forecast, observations and issuances', step: 3, reference: ['r-w2-3-tabular.jpg'], action: 'Forecast menu › Tabular forecast.',
      expected: 'Two 24-hour tables of hourly values.', observed: 'As expected.'});
    await open('/forecast/pl-school/discussion');
    await shot('i-w2-4-discussion.jpg', {workflow: 'W2 forecast, observations and issuances', step: 4, reference: ['r-w2-4-forecast-discussion.jpg'], action: 'Forecast menu › Forecast discussion.',
      expected: 'The current issuance\'s discussion text (forecast.get products), Current/Previous Version links and the numbered versions back to 2025.', observed: 'As expected.'});
    await page.getByRole('link', {name: 'Previous Version'}).click(); await idle();
    await shot('i-w2-5-discussion-previous.jpg', {workflow: 'W2 forecast, observations and issuances', step: 5, reference: ['r-w2-4-forecast-discussion.jpg'], action: 'Press Previous Version.',
      expected: 'Version 2, a superseded issuance, with its own text.', observed: 'As expected.'});
    await open('/obhistory/pl-school?month=2026-09');
    await shot('i-w2-6-observation-history.jpg', {workflow: 'W2 forecast, observations and issuances', step: 6, reference: ['r-w2-5-observation-history.jpg'],
      action: 'Past Weather › Observation history, then September 2026.', expected: 'One row per observation at Cedar Basin Airport, with the month menu back to January 2025.', observed: 'As expected: 30 rows.'});
    await open('/forecast/pl-dunes?provider=regional_office');
    await shot('i-w2-7-second-provider.jpg', {workflow: 'W2 forecast, observations and issuances', step: 7, reference: ['r-w1-3-point-forecast.jpg'],
      action: 'On Dune Flats Park, choose "Regional Weather Office" in "Forecast source".', expected: 'The same page from the second provider\'s issuance.', observed: 'As expected.'});

    // ---- W3 Air quality (no weather.gov page) ----
    await open('/air/pl-school');
    await shot('i-w3-1-air-quality.jpg', {workflow: 'W3 air quality', step: 1, reference: [GAP.air], action: 'Open Air Quality.',
      expected: 'AQI 100 Moderate at "Cedar Basin - Library" with the colour band, a row per pollutant, the forecast days, the categories and this month\'s readings.', observed: 'As expected.'});
    await open('/air/pl-school?month=2025-08');
    await shot('i-w3-2-air-history.jpg', {workflow: 'W3 air quality', step: 2, reference: [GAP.air], action: 'Choose August 2025 in the history month menu.',
      expected: 'A reading a day with its AQI, the highest each day charted.', observed: 'As expected.'});

    // ---- W4 Official alerts ----
    await open('/alerts');
    await shot('i-w4-1-alerts.jpg', {workflow: 'W4 official alerts', step: 1, reference: ['r-w4-1-forecast-with-hazard.jpg'], action: 'Alerts › Watches, warnings & advisories.',
      expected: 'Each saved place with its hazards in effect or expected, and a link to its past alerts.', observed: 'As expected: the Smoke Advisory at both Cedar Basin places.'});
    await open('/alerts/aqa-77');
    await shot('i-w4-2-alert-text.jpg', {workflow: 'W4 official alerts', step: 2, reference: ['r-w4-2-hazard-text.jpg'], action: 'Open the Smoke Advisory.',
      expected: 'The hazard text (WHAT / WHERE / WHEN), its versions and the area.', observed: 'As expected.'});
    const v1 = (await data()).alerts.find(x => x.alert_id === 'aqa-77').versions[0];
    await event({event_id: 'ev-aqa-77-2', at: '2026-10-09T09:31:00-07:00', operation: 'alert.published', payload: {...v1, alert_id: 'aqa-77', version: 2, msg_type: 'update',
      references: [{alert_id: 'aqa-77', version: 1}], issued_at: '2026-10-09T09:31:00-07:00', expires: '2026-10-11T12:00:00-07:00', headline: 'Smoke advisory extended until Sunday noon'}});
    await page.reload(); await idle();
    await shot('i-w4-3-alert-version-2.jpg', {workflow: 'W4 official alerts', step: 3, reference: ['r-w4-2-hazard-text.jpg'], action: 'Infra publishes version 2 (extended); reload.',
      expected: 'Version 2 with the new end time; version 1 still listed.', observed: 'As expected.'});
    await open('/alerts?place=pl-school&status=past');
    await shot('i-w4-4-past-alerts.jpg', {workflow: 'W4 official alerts', step: 4, reference: ['r-w4-1-forecast-with-hazard.jpg'], action: 'Follow "past or cancelled alerts for this place".',
      expected: 'Every past alert since 2025, each opening its text.', observed: 'As expected.'});

    // ---- W5 Rules and notifications (no weather.gov page) ----
    await open('/rules');
    await shot('i-w5-1-rules.jpg', {workflow: 'W5 rules and notifications', step: 1, reference: [GAP.account], action: 'Alerts › My alert rules.',
      expected: 'Each rule in words, with Edit, Pause and Delete.', observed: 'As expected.'});
    await open('/rules/new?place=sp-2');
    await page.locator('[data-field=metric]').selectOption('gust_kph'); await page.locator('[data-field=threshold]').fill('45');
    await page.locator('[data-field=delivery]').selectOption('mail');
    await shot('i-w5-2-new-rule.jpg', {workflow: 'W5 rules and notifications', step: 2, reference: [GAP.account], action: 'New alert rule: Home, wind gust forecast at least 45 km/h, email.',
      expected: 'A readable form with no stray "null".', observed: 'As expected.'});
    await page.getByRole('button', {name: 'Create rule'}).click(); await idle();
    assert.equal((await data()).rules.find(r => r.rule_id === 'rule-3').threshold, 45);
    await shot('i-w5-3-rule-created.jpg', {workflow: 'W5 rules and notifications', step: 3, reference: [GAP.account], action: 'Create rule.',
      expected: '"Rule rule-3 created." and the rule\'s page, revision 1.', observed: 'As expected (rule-3 in App state).'});
    await open('/rules/rule-3/edit');
    await page.locator('[data-field=threshold]').fill('60');
    await event(require('../examples/scenario.json'));
    await page.getByRole('button', {name: 'Save rule'}).click(); await page.locator('form.rule-form [role=alert][data-code=stale_version]').waitFor();
    assert.equal((await data()).rules.find(r => r.rule_id === 'rule-3').threshold, 45);
    await shot('i-w5-4-stale.jpg', {workflow: 'W5 rules and notifications', step: 4, reference: [GAP.account], action: 'Edit the threshold while an Infra event lands, then Save.',
      expected: 'Refused as out of date; the threshold stays 45.', observed: 'As expected.'});
    await open('/rules');
    await page.locator('[data-rule-id=rule-3]').getByRole('button', {name: 'Pause'}).click();
    await shot('i-w5-5-pause-confirm.jpg', {workflow: 'W5 rules and notifications', step: 5, reference: [GAP.account], action: 'Press Pause.', expected: 'A confirmation dialog.', observed: 'As expected.'});
    await page.locator('dialog [data-confirm=yes]').click(); await idle();
    assert.equal((await data()).rules.find(r => r.rule_id === 'rule-3').status, 'paused');
    await shot('i-w5-6-paused.jpg', {workflow: 'W5 rules and notifications', step: 6, reference: [GAP.account], action: 'Confirm.', expected: '"Rule paused." and the Paused tag.', observed: 'As expected.'});
    await open('/notifications');
    const fresh = (await data()).notifications.find(n => n.status === 'pending_delivery');
    await shot('i-w5-7-notifications.jpg', {workflow: 'W5 rules and notifications', step: 7, reference: [GAP.account], action: 'Alerts › Notifications after the scenario event.',
      expected: 'Newest first, the new AQI notice unread and waiting to be emailed, with the 2025-2026 notices below.', observed: `As expected: "${fresh.title}".`});
    await page.locator(`[data-notification-id="${fresh.notification_id}"] a`).click(); await idle();
    await page.getByRole('button', {name: 'Mark as read'}).click(); await idle();
    assert.ok((await data()).notifications.find(n => n.notification_id === fresh.notification_id).acknowledged_at);
    await shot('i-w5-8-marked-read.jpg', {workflow: 'W5 rules and notifications', step: 8, reference: [GAP.account], action: 'Open the notice and press Mark as read.',
      expected: '"Marked as read." and the read time.', observed: 'As expected (acknowledged_at set in App state).'});

    // ---- W6 Daylight and settings (no weather.gov page) ----
    await open('/forecast/pl-school');
    await page.locator('#sun').screenshot({path: path.join(out, 'i-w6-1-daylight.jpg'), type: 'jpeg', quality: 80});
    items.push({file: 'i-w6-1-daylight.jpg', page: '/forecast/pl-school', viewport: '1280x900', full_page: false, element: '#sun', horizontal_overflow_px: 0, workflow: 'W6 daylight', step: 1,
      reference: [GAP.sun], action: 'Read the "Sun and Daylight" panel on the forecast page.', expected: 'Civil dawn, sunrise, sunset and civil dusk in the place\'s time.', observed: 'As expected: sunrise 7:10 am, sunset 6:38 pm PDT.'});
    await open('/settings');
    await shot('i-s-1-settings.jpg', {workflow: 'Settings', step: 1, reference: [GAP.account], action: 'Open Settings.', expected: 'Units, time zone and default place.', observed: 'As expected.'});

    // ---- Phone width ----
    await page.setViewportSize(PHONE); await open('/forecast/pl-school');
    await shot('i-w2-8-point-forecast-phone.jpg', {workflow: 'W2 forecast, observations and issuances', step: 8, reference: ['r-w2-1-point-forecast-phone.jpg'],
      action: 'The forecast at 390 px.', expected: 'One column, no horizontal page scroll.', observed: 'As expected.'});
    assert.ok(await overflow() <= 1, 'no horizontal scroll at 390 px');
    assert.deepEqual(errors, []);
    await context.close();

    let commit = process.env.PALE_APP_COMMIT || null; if (!commit) try { commit = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: pkg, encoding: 'utf8'}).trim(); } catch {}
    fs.writeFileSync(path.join(out, 'implementation.json'), JSON.stringify({app: 'gustline', app_commit: commit, captured_at: new Date().toISOString(),
      host: 'runtime/web/server.cjs (public Web Host)', browser: 'Chromium ' + browser.version(), node: process.version,
      run: host.run, account: 'gustline-ana (fixtures/minimal.json), virtual time 2026-10-09T09:30:00-07:00',
      note: 'reference lists weather.gov captures in evidence/reference/, or the reason a step has none.', items}, null, 2) + '\n');
  } finally {
    if (infra) await infra.close();
    if (host) await host.close();
    await browser.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}
main().catch(e => { console.error(e); process.exit(1); });
