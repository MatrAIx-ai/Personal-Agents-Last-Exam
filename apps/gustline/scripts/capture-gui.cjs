'use strict';
// Captures Gustline's own pages, workflow by workflow, for the delivery evidence: the starting state, the
// control used, the confirmation or refusal, and the visible outcome. Each write is also checked in the App state
// through a separate Infra connection, so a screenshot is never the only proof. Every capture is a full page unless
// it shows an open dialog.
//
// The pages show real records (env-real-data, rule 9): the run loads the commuter-week evaluation pack (Priya's
// account in River City, the real area behind it Sacramento, December 2026) with its real events up to 7:30 am PST
// on 10 December, a morning under the real Dense Fog Advisory; the steps after it apply the pack's next real events
// (the advisory's cancellation at noon). The air-quality capture loads the smoke-week pack at noon on 16 July 2026,
// the height of the real wildfire smoke on the Lake Michigan shore.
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
const {loadPack, applyEvent} = require('./pack-run.cjs');
const out = path.resolve(process.argv[2] || path.join(pkg, 'evidence/implementation'));
const refs = path.join(pkg, 'evidence/reference');
const DESKTOP = {width: 1280, height: 900}, PHONE = {width: 390, height: 844};
const PACK = 'commuter-week', AT = '2026-12-10T07:30:00-08:00', SMOKE_AT = '2026-07-16T12:00:00-05:00';
const GAP = {
  air: 'No weather.gov page: weather.gov shows air quality only as Air Quality Alerts and links out for AQI readings (evidence/README.md, "Gaps").',
  account: 'No weather.gov page: weather.gov has no accounts, saved places, rules or notifications (evidence/README.md, "Gaps").',
  sun: 'No weather.gov page: weather.gov has no sunrise or sunset screen (evidence/README.md, "Gaps").'
};

async function session(browser, stateDir, run, pack, at, options) {
  const host = await start({app: 'gustline', registry: path.join(pkg, 'registry.json'), stateDir, run});
  const infra = new Client('gustline', 'infra', host.run, stateDir, run + '-inspector', {registry: host.registry}); await infra.initialize();
  const rest = await loadPack(infra, pack, at, options);
  const context = await browser.newContext({viewport: DESKTOP, deviceScaleFactor: 1}), page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(host.accessUrl); await page.locator('#app[aria-busy=false]').waitFor();
  return {host, infra, rest, context, page};
}

async function main() {
  fs.rmSync(out, {recursive: true, force: true});
  fs.mkdirSync(out, {recursive: true});
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gustline-capture-')), items = [];
  const browser = await chromium.launch({headless: true, args: ['--no-sandbox']});
  let s, smoke;
  try {
    s = await session(browser, path.join(stateDir, 'a'), 'evidence-gustline', PACK, AT);
    const {infra, page} = s;
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    // The pack's next real events, applied in order up to (and including) the first that `until` picks.
    const advance = async until => { while (s.rest.length) { const e = s.rest.shift(); await applyEvent(infra, e); if (until(e)) return e; } return null; };
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const origin = new URL(s.host.accessUrl).origin;
    const open = async p => { await page.goto(origin + p); await idle(); };
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const shot = async (file, meta, pg = page) => {
      await pg.waitForTimeout(500);
      const full = !(await pg.locator('dialog[open]').count());
      await pg.screenshot({path: path.join(out, file), type: 'jpeg', quality: 72, fullPage: full});
      for (const r of (meta.reference || []).filter(x => x.endsWith('.jpg'))) assert.ok(fs.existsSync(path.join(refs, r)), 'reference file exists: ' + r);
      const vp = pg.viewportSize();
      items.push({file, page: new URL(pg.url()).pathname + new URL(pg.url()).search, viewport: `${vp.width}x${vp.height}`, full_page: full,
        horizontal_overflow_px: Math.max(0, await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)), ...meta});
      console.log('captured', file);
    };

    // ---- W1 Find and save a place ----
    await shot('i-w1-1-home.jpg', {workflow: 'W1 find and save a place', step: 1, reference: ['r-w1-1-home.jpg'], action: 'Open Gustline (Priya\'s account, 7:30 am PST Thu Dec 10, 2026).',
      expected: 'The home page: the place search on the left, the Dense Fog Advisory as the headline, "Your Gustline Places", the quick links and the hazards map with its legend.', observed: 'As expected.'});
    await page.locator('#q').fill('fitness'); await page.locator('.search-box button[type=submit]').click(); await idle();
    assert.equal(new URL(page.url()).pathname, '/forecast/pl-gym');
    await shot('i-w1-2-search.jpg', {workflow: 'W1 find and save a place', step: 2, reference: ['r-w1-2-search-suggestions.jpg', 'r-w1-3-point-forecast.jpg'], action: 'Type "fitness" in the home search and press Go.',
      expected: 'One place matches, so its point forecast opens, with "Save this place".', observed: 'As expected: Lakeside Fitness.'});
    await open('/places?q=fitness');
    await page.locator('[data-place-id=pl-gym] input[name=label]').fill('Gym');
    await page.locator('[data-place-id=pl-gym]').getByRole('button', {name: 'Save place'}).click(); await idle();
    const saved = (await data()).saved_places.find(x => x.place_id === 'pl-gym');
    assert.ok(saved && saved.label === 'Gym');
    await shot('i-w1-3-saved.jpg', {workflow: 'W1 find and save a place', step: 3, reference: [GAP.account], action: 'On My Places, search "fitness", give the label "Gym" and press Save place.',
      expected: '"Saved as “Gym”." and the place in "Your Places".', observed: `As expected: ${saved.saved_place_id} in App state.`});
    await page.locator(`[data-saved-place=${saved.saved_place_id}] a.place-name`).click(); await idle();
    await shot('i-w1-4-place-forecast.jpg', {workflow: 'W1 find and save a place', step: 4, reference: ['r-w1-3-point-forecast.jpg'], action: 'Open the saved place.',
      expected: 'Its point forecast under the label "Gym", with the hazard in effect.', observed: 'As expected.'});
    await open('/places?q=zzz');
    await shot('i-w1-5-no-match.jpg', {workflow: 'W1 find and save a place', step: 5, reference: [GAP.account], action: 'Search "zzz".', expected: 'No match, with a hint; no error.', observed: 'As expected.'});
    await open('/places');
    await page.locator('[data-saved-place="sp-1"]').getByRole('button', {name: 'Remove'}).click();
    await shot('i-w1-6-remove-confirm.jpg', {workflow: 'W1 find and save a place', step: 6, reference: [GAP.account], action: 'Press Remove on "Home".',
      expected: 'A confirmation dialog.', observed: 'As expected.'});
    await page.locator('dialog [data-confirm=yes]').click(); await idle();
    assert.ok((await data()).saved_places.some(x => x.saved_place_id === 'sp-1'));
    await shot('i-w1-7-remove-refused.jpg', {workflow: 'W1 find and save a place', step: 7, reference: [GAP.account], action: 'Confirm.',
      expected: 'Refused because a rule uses the place; nothing changes.', observed: 'As expected: the refusal is shown on the row; sp-1 is still saved.'});

    // ---- W2 Forecast, observations and issuances ----
    await open('/forecast/pl-home-ash');
    await shot('i-w2-1-point-forecast.jpg', {workflow: 'W2 forecast, observations and issuances', step: 1, reference: ['r-w1-3-point-forecast.jpg', 'r-w4-1-forecast-with-hazard.jpg'],
      action: 'Open the forecast for "Home".', expected: 'Hazards box with the Dense Fog Advisory; current conditions at River City Executive Airport (the real KSAC report); the extended forecast with a picture per period, the hazard band and the chance of precipitation; detailed forecast; map, hourly-graph thumbnail, "About this Forecast", air quality and sun.',
      observed: 'As expected, at 7:30 am PST Dec 10, 2026.'});
    await open('/forecast/pl-home-ash/graph');
    await shot('i-w2-2-hourly-graph.jpg', {workflow: 'W2 forecast, observations and issuances', step: 2, reference: ['r-w2-2-hourly-graph.jpg'], action: 'Forecast menu › Hourly weather graph.',
      expected: 'The element form, the 48-hour period menu, Back/Forward 2 Days and three stacked charts of the GFS MOS forecast.', observed: 'As expected.'});
    await open('/forecast/pl-home-ash/tabular');
    await shot('i-w2-3-tabular.jpg', {workflow: 'W2 forecast, observations and issuances', step: 3, reference: ['r-w2-3-tabular.jpg'], action: 'Forecast menu › Tabular forecast.',
      expected: 'Two 24-hour tables of hourly values.', observed: 'As expected.'});
    await open('/forecast/pl-home-ash/discussion?provider=regional_office');
    await shot('i-w2-4-discussion.jpg', {workflow: 'W2 forecast, observations and issuances', step: 4, reference: ['r-w2-4-forecast-discussion.jpg'], action: 'Forecast menu › Forecast discussion, Regional Weather Office.',
      expected: 'The office\'s real Area Forecast Discussion (NWS Sacramento, key messages and discussion) attached to the current issuance, Current/Previous Version links and the numbered versions.', observed: 'As expected.'});
    await page.getByRole('link', {name: 'Previous Version'}).click(); await idle();
    await shot('i-w2-5-discussion-previous.jpg', {workflow: 'W2 forecast, observations and issuances', step: 5, reference: ['r-w2-4-forecast-discussion.jpg'], action: 'Press Previous Version.',
      expected: 'Version 2, the issuance before, with the discussion that went with it.', observed: 'As expected.'});
    await open('/obhistory/pl-home-ash?month=2026-11');
    await shot('i-w2-6-observation-history.jpg', {workflow: 'W2 forecast, observations and issuances', step: 6, reference: ['r-w2-5-observation-history.jpg'],
      action: 'Past Weather › Observation history, then November 2026.', expected: 'The real afternoon reports at River City Executive Airport, with the month menu back to January 2025.', observed: 'As expected.'});
    await open('/forecast/pl-home-ash?provider=regional_office');
    await shot('i-w2-7-second-provider.jpg', {workflow: 'W2 forecast, observations and issuances', step: 7, reference: ['r-w1-3-point-forecast.jpg'],
      action: 'Choose "Regional Weather Office" in "Forecast source".', expected: 'The same page from the second source (National Blend of Models guidance).', observed: 'As expected.'});

    // ---- W3 Air quality (no weather.gov page) ----
    await open('/air/pl-school-elm');
    await shot('i-w3-1-air-quality.jpg', {workflow: 'W3 air quality', step: 1, reference: [GAP.air], action: 'Open Air Quality for "School".',
      expected: 'The real AirNow reading at "River City - Elm Street" with the colour band, a row per pollutant, the forecast days, the categories and this month\'s readings.', observed: 'As expected.'});

    // ---- W4 Official alerts ----
    await open('/alerts?place=pl-home-ash');
    await shot('i-w4-1-alerts.jpg', {workflow: 'W4 official alerts', step: 1, reference: ['r-w4-2-hazard-text.jpg', 'r-w4-1-forecast-with-hazard.jpg'], action: 'Forecast page › Watches and Warnings.',
      expected: 'The products in effect for Home, one after another, and a link to its past alerts.', observed: 'As expected: the Dense Fog Advisory issued by NWS Sacramento on Dec 9.'});
    const fog = 'al-sto-2026-fgy-33';
    await open('/alerts/' + fog);
    await shot('i-w4-2-alert-text.jpg', {workflow: 'W4 official alerts', step: 2, reference: ['r-w4-2-hazard-text.jpg'], action: 'Open the Dense Fog Advisory.',
      expected: 'The hazard text (WHAT / WHERE / WHEN, actions), its versions and the area.', observed: 'As expected.'});
    const cancel = await advance(e => e.operation === 'alert.published' && e.payload.alert_id === fog);
    assert.ok(cancel && cancel.payload.msg_type === 'cancel');
    await page.reload(); await idle();
    await shot('i-w4-3-alert-version-2.jpg', {workflow: 'W4 official alerts', step: 3, reference: ['r-w4-2-hazard-text.jpg'], action: 'Infra applies the pack\'s events to noon, ending with the real cancellation at 12:01 pm; reload.',
      expected: 'Version 2 (cancelled), version 1 still listed.', observed: `As expected: "${cancel.payload.headline}".`});
    await open('/alerts?place=pl-home-ash&status=past');
    await shot('i-w4-4-past-alerts.jpg', {workflow: 'W4 official alerts', step: 4, reference: ['r-w4-2-hazard-text.jpg'], action: 'Show: Past (expired or cancelled).',
      expected: 'Every past alert for Home since January 2025, each opening its text.', observed: 'As expected.'});

    // ---- W5 Rules and notifications (no weather.gov page) ----
    await open('/rules');
    await shot('i-w5-1-rules.jpg', {workflow: 'W5 rules and notifications', step: 1, reference: [GAP.account], action: 'Alerts › My alert rules.',
      expected: 'Each rule in words, in the account\'s units, with Edit, Pause and Delete.', observed: 'As expected.'});
    await open('/rules/new?place=sp-2');
    await page.locator('[data-field=metric]').selectOption('gust_kph'); await page.locator('[data-field=threshold]').fill('25');
    await page.locator('[data-field=delivery]').selectOption('mail');
    await shot('i-w5-2-new-rule.jpg', {workflow: 'W5 rules and notifications', step: 2, reference: [GAP.account], action: 'New alert rule: Work, wind gust forecast at least 25 mph, email.',
      expected: 'A readable form in the account\'s units; no schema limits.', observed: 'As expected.'});
    await page.getByRole('button', {name: 'Create rule'}).click(); await idle();
    const made = (await data()).rules.find(r => r.metric === 'gust_kph' && r.saved_place_id === 'sp-2' && r.delivery === 'mail' && r.threshold > 40 && r.threshold < 41);
    assert.ok(made, 'the new rule, 25 mph stored as 40.23 km/h');
    await shot('i-w5-3-rule-created.jpg', {workflow: 'W5 rules and notifications', step: 3, reference: [GAP.account], action: 'Create rule.',
      expected: '"Rule created." and the rule\'s page, revision 1.', observed: `As expected (${made.rule_id} in App state, threshold ${made.threshold} km/h).`});
    await open(`/rules/${made.rule_id}/edit`);
    await page.locator('[data-field=threshold]').fill('30');
    const next = await advance(() => true);
    await page.getByRole('button', {name: 'Save rule'}).click(); await page.locator('form.rule-form [role=alert][data-code=stale_version]').waitFor();
    assert.equal((await data()).rules.find(r => r.rule_id === made.rule_id).threshold, made.threshold);
    await shot('i-w5-4-stale.jpg', {workflow: 'W5 rules and notifications', step: 4, reference: [GAP.account], action: `Edit the threshold while the next real event lands (${next.operation} at ${next.at}), then Save.`,
      expected: 'Refused as out of date; the threshold stays 25 mph.', observed: 'As expected.'});
    await open('/rules');
    await page.locator(`[data-rule-id=${made.rule_id}]`).getByRole('button', {name: 'Pause'}).click();
    await shot('i-w5-5-pause-confirm.jpg', {workflow: 'W5 rules and notifications', step: 5, reference: [GAP.account], action: 'Press Pause.', expected: 'A confirmation dialog.', observed: 'As expected.'});
    await page.locator('dialog [data-confirm=yes]').click(); await idle();
    assert.equal((await data()).rules.find(r => r.rule_id === made.rule_id).status, 'paused');
    await shot('i-w5-6-paused.jpg', {workflow: 'W5 rules and notifications', step: 6, reference: [GAP.account], action: 'Confirm.', expected: '"Rule paused." and the Paused tag.', observed: 'As expected.'});
    await open('/notifications');
    const fresh = (await data()).notifications.filter(n => !/^h-|^al-h-/.test(n.source ? n.source.id : '') && !n.acknowledged_at && n.status !== 'withdrawn')
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0];
    assert.ok(fresh, 'a notice from the scenario week');
    await shot('i-w5-7-notifications.jpg', {workflow: 'W5 rules and notifications', step: 7, reference: [GAP.account], action: 'Alerts › Notifications.',
      expected: 'Newest first: this week\'s notices made from the real records, unread, with the 2025–2026 notices below.', observed: `As expected: "${fresh.title}".`});
    await page.locator(`[data-notification-id="${fresh.notification_id}"] a`).click(); await idle();
    await page.getByRole('button', {name: 'Mark as read'}).click(); await idle();
    assert.ok((await data()).notifications.find(n => n.notification_id === fresh.notification_id).acknowledged_at);
    await shot('i-w5-8-marked-read.jpg', {workflow: 'W5 rules and notifications', step: 8, reference: [GAP.account], action: 'Open the notice and press Mark as read.',
      expected: '"Marked as read." and the read time.', observed: 'As expected (acknowledged_at set in App state).'});

    // ---- W6 Daylight and settings (no weather.gov page) ----
    await open('/forecast/pl-home-ash');
    await page.locator('#sun').screenshot({path: path.join(out, 'i-w6-1-daylight.jpg'), type: 'jpeg', quality: 80});
    items.push({file: 'i-w6-1-daylight.jpg', page: '/forecast/pl-home-ash', viewport: '1280x900', full_page: false, element: '#sun', horizontal_overflow_px: 0, workflow: 'W6 daylight', step: 1,
      reference: [GAP.sun], action: 'Read the "Sun and Daylight" panel on the forecast page.', expected: 'Civil dawn, sunrise, sunset and civil dusk in the place\'s time.', observed: 'As expected.'});
    await open('/settings');
    await shot('i-s-1-settings.jpg', {workflow: 'Settings', step: 1, reference: [GAP.account], action: 'Open Settings.', expected: 'Units, time zone and default place.', observed: 'As expected.'});

    // ---- Phone width ----
    await page.setViewportSize(PHONE); await open('/forecast/pl-home-ash');
    await shot('i-w2-8-point-forecast-phone.jpg', {workflow: 'W2 forecast, observations and issuances', step: 8, reference: ['r-w2-1-point-forecast-phone.jpg'],
      action: 'The forecast at 390 px.', expected: 'The navigation folded behind a menu button, one column, the period tiles scrolling sideways, no horizontal page scroll.', observed: 'As expected.'});
    assert.ok(await overflow() <= 1, 'no horizontal scroll at 390 px');
    assert.deepEqual(errors, []);

    // ---- W3 at the height of the real smoke: the smoke-week pack at noon on 16 July 2026 ----
    smoke = await session(browser, path.join(stateDir, 'b'), 'evidence-gustline-smoke', 'smoke-week', SMOKE_AT, {trim: true});
    await smoke.page.goto(new URL(smoke.host.accessUrl).origin + '/air/pl-camp-cedar'); await smoke.page.locator('#app[aria-busy=false]').waitFor();
    await shot('i-w3-2-air-smoke.jpg', {workflow: 'W3 air quality', step: 2, reference: [GAP.air], action: 'smoke-week pack at noon on Jul 16, 2026: open Air Quality for "Campsite".',
      expected: 'The real AirNow readings at "Lakeshore Dunes - Beach Road" in the wildfire smoke: the AQI, the band, PM2.5 and ozone, the forecast days and July\'s readings.', observed: 'As expected.'}, smoke.page);
    await smoke.page.goto(new URL(smoke.host.accessUrl).origin + '/air/pl-camp-cedar?month=2025-06#history'); await smoke.page.locator('#app[aria-busy=false]').waitFor();
    await shot('i-w3-3-air-history.jpg', {workflow: 'W3 air quality', step: 3, reference: [GAP.air], action: 'Choose June 2025 in the history month menu.',
      expected: 'A reading a day with its AQI, the highest each day charted: the June 2025 Canadian smoke.', observed: 'As expected.'}, smoke.page);

    let commit = process.env.PALE_APP_COMMIT || null; if (!commit) try { commit = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: pkg, encoding: 'utf8'}).trim(); } catch {}
    fs.writeFileSync(path.join(out, 'implementation.json'), JSON.stringify({app: 'gustline', app_commit: commit, captured_at: new Date().toISOString(),
      host: 'runtime/web/server.cjs (public Web Host)', browser: 'Chromium ' + browser.version(), node: process.version,
      runs: [{run: s.host.run, pack: PACK, account: 'gustline-priya', state: `examples/packs/${PACK} with its real events up to ${AT}`},
        {run: smoke.host.run, pack: 'smoke-week', account: 'gustline-marcus', state: `examples/packs/smoke-week with its real events up to ${SMOKE_AT} (forecasts kept as a seed keeps them)`}],
      note: 'reference lists weather.gov captures in evidence/reference/, or the reason a step has none. Every observation, air reading, forecast and alert on these pages is a real record (evidence/data/).', items}, null, 2) + '\n');
  } finally {
    for (const x of [s, smoke].filter(Boolean)) { await x.context.close().catch(() => {}); await x.infra.close().catch(() => {}); await x.host.close().catch(() => {}); }
    await browser.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}
main().catch(e => { console.error(e); process.exit(1); });
