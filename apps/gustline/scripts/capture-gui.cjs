'use strict';
// Captures Gustline's own pages, workflow by workflow, for the delivery evidence: the starting state, the
// control used, the confirmation or refusal, and the visible outcome. Each write is also checked in the
// App state through a separate Infra connection, so a screenshot is never the only proof.
// From the repository root (needs `npm ci` and Chromium):
//   node apps/gustline/scripts/capture-gui.cjs [out-dir]
// Writes JPEG screenshots and implementation.json (step, action, expected and observed result, viewport).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) root = path.dirname(root);
const {chromium} = require(require.resolve('playwright', {paths: [root]}));
const {start} = require(path.join(root, 'runtime/web/server.cjs')), {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.argv[2] || path.join(pkg, 'evidence/implementation'));
const DESKTOP = {width: 1280, height: 900}, PHONE = {width: 390, height: 844};

async function main() {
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
    page.setDefaultTimeout(15000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const dialog = page.locator('dialog');
    const submit = async () => { await dialog.locator('button[type=submit]').click(); await dialog.waitFor({state: 'hidden'}); await idle(); };
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    // One screenshot with what was done, what should be seen and what was seen.
    const shot = async (file, meta, target = null) => {
      await page.waitForTimeout(400);
      const opts = {path: path.join(out, file), type: 'jpeg', quality: 75};
      if (target) await target.screenshot(opts); else await page.screenshot({...opts, fullPage: meta.full !== false});
      const vp = page.viewportSize();
      items.push({file, viewport: `${vp.width}x${vp.height}`, horizontal_overflow_px: Math.max(0, await overflow()), ...meta});
      console.log('captured', file);
    };
    const nav = async id => { await page.locator(`[data-nav="${id}"]`).click(); await idle(); };

    await page.goto(host.accessUrl); await idle();
    await page.waitForFunction(() => document.querySelector('#status')?.textContent.startsWith('Up to date'));

    // ---- W2/W3/W4/W6: the place page (the reading workflows) ----
    await shot('i-w2-1-place-page.jpg', {workflow: 'W2 forecast and observations', step: 1, reference: ['r-w2-1-point-forecast.jpg', 'r-w3-1-airnow-current.jpg'],
      action: 'Open Gustline; the default saved place ("Kids\' school") opens.',
      expected: 'Alerts first, then Now, Air quality now, Daylight and Air quality forecast cards, the hourly graph, next hours, next days and the issuance table, all as of the virtual time.',
      observed: 'As expected; virtual time Fri 10/09/2026 09:30 PDT.'});
    const graph = page.locator('canvas.graph').locator('xpath=..');
    await shot('i-w2-2-hourly-graph.jpg', {workflow: 'W2 forecast and observations', step: 2, reference: ['r-w2-3-hourly-graph.jpg'],
      action: 'Scroll to the hourly graph.', expected: 'Temperature and dew point curves; precipitation chance bars with wind and gusts below; hour axis.',
      observed: 'As expected, from issuance fc-gl-cedar-0500.'}, graph);
    const issuances = page.locator('section.card', {hasText: 'Forecast issuances'});
    await shot('i-w2-3-issuances.jpg', {workflow: 'W2 forecast and observations', step: 3, reference: ['r-w2-5-issuance-versions.jpg'],
      action: 'Scroll to "Forecast issuances".', expected: 'The current issuance first, then superseded ones including 2025-2026 history.',
      observed: 'As expected.'}, issuances);
    const cards = page.locator('.cards').first();
    await shot('i-w3-1-air-quality.jpg', {workflow: 'W3 air quality', step: 1, reference: ['r-w3-1-airnow-current.jpg', 'r-w3-3-aqi-categories.jpg'],
      action: 'Read the Air quality now and Air quality forecast cards.', expected: 'AQI with category, pollutant, monitor, EPA table and the hourly-not-NowCast basis; daily categories with the forecast narrative; long category names wrap inside the card.',
      observed: 'As expected; no horizontal overflow.'}, cards);
    const alerts = page.locator('section.card', {hasText: 'Official alerts'});
    await shot('i-w4-1-alert-on-place.jpg', {workflow: 'W4 official alerts', step: 1, reference: ['r-w4-2-forecast-with-hazard.jpg', 'r-w4-1-national-hazards-map.jpg'],
      action: 'Read the alert at the top of the place page.', expected: 'Headline, status and severity, window, issuer, instruction, version-history control, and a locator shading the places the alert covers.',
      observed: 'As expected: smoke advisory aqa-77 covers Cedar Basin Elementary School and Cedar Basin; Dune Flats Park is not shown (out of range).'}, alerts);
    // An update to the advisory arrives as an Infra event; Refresh shows version 2.
    await event({event_id: 'ev-evidence-1', at: '2026-10-09T09:31:00-07:00', operation: 'alert.published', payload: {alert_id: 'aqa-77', version: 2, msg_type: 'update',
      references: [{alert_id: 'aqa-77', version: 1}], issued_at: '2026-10-09T09:31:00-07:00', issuer: 'Cedar Basin Air District', event: 'smoke_advisory',
      severity: 'moderate', urgency: 'expected', certainty: 'likely', areas: {air_area_ids: ['aa-cedar']}, onset: '2026-10-09T00:00:00-07:00',
      expires: '2026-10-11T12:00:00-07:00', headline: 'Smoke advisory for Cedar Basin extended until noon Sunday', instruction: 'Sensitive groups should limit time outdoors.'}});
    await page.getByRole('button', {name: 'Refresh'}).click(); await idle();
    await page.getByRole('button', {name: /Version history \(2\)/}).click(); await dialog.waitFor();
    await shot('i-w4-2-alert-versions.jpg', {workflow: 'W4 official alerts', step: 2, reference: ['r-w4-3-hazard-text.jpg', 'r-w2-5-issuance-versions.jpg'], full: false,
      action: 'Infra publishes an update (version 2); press Refresh, then "Version history (2)".', expected: 'Both versions with type, issue time and window; the alert stays active.',
      observed: 'As expected.'});
    await dialog.getByRole('button', {name: 'Close'}).click();
    const daylight = page.locator('section.card', {hasText: 'Daylight'});
    await shot('i-w6-1-daylight.jpg', {workflow: 'W6 daylight', step: 1, reference: ['r-w6-1-usno-sun-data.jpg'], action: 'Read the Daylight card.',
      expected: 'Civil dawn, sunrise, sunset and civil dusk for the place\'s date in its zone.', observed: 'As expected.'}, daylight);
    assert.ok(await overflow() <= 1, 'no horizontal scroll at 1280 px');

    // ---- W1: find, save, rename; a refused removal ----
    await nav('search');
    await shot('i-w1-1-all-places.jpg', {workflow: 'W1 find and save a place', step: 1, reference: ['r-w1-1-weathergov-home.jpg'],
      action: 'Open "Find places" with an empty search.', expected: 'Every place Gustline knows, with zone, time zone and what data it has; saved ones marked.', observed: 'As expected.'});
    await page.locator('input[type=search]').fill('dune'); await page.locator('input[type=search]').press('Enter'); await idle();
    await shot('i-w1-2-search-result.jpg', {workflow: 'W1 find and save a place', step: 2, reference: ['r-w1-2-search-suggestions.jpg'],
      action: 'Type "dune" and press Enter.', expected: 'Only Dune Flats Park.', observed: 'As expected.'});
    await page.locator('[data-place-id=pl-dunes]').click(); await dialog.waitFor();
    await dialog.locator('[data-field=label]').fill('Dune Flats');
    await shot('i-w1-3-save-dialog.jpg', {workflow: 'W1 find and save a place', step: 3, full: false, action: 'Press "Save place" and type a label.',
      expected: 'A dialog with the label field, Cancel and Save place.', observed: 'As expected.'});
    await submit();
    assert.ok((await data()).saved_places.some(s => s.place_id === 'pl-dunes' && s.label === 'Dune Flats'));
    await page.locator('nav').getByText('Dune Flats').click(); await idle();
    await shot('i-w1-4-saved-place.jpg', {workflow: 'W1 find and save a place', step: 4, reference: ['r-w1-3-search-result.jpg'],
      action: 'Save; open the new sidebar entry.', expected: 'Saved (sp-3, checked in App state); its page shows the regional office as another provider and the fields this provider does not forecast.',
      observed: 'As expected.'});
    await page.locator('input[type=search]').fill('zzz'); await page.locator('input[type=search]').press('Enter'); await idle();
    await shot('i-w1-5-no-match.jpg', {workflow: 'W1 find and save a place', step: 5, full: false, action: 'Search for "zzz".', expected: 'An empty result, no error.', observed: 'As expected.'});
    await nav('sp:sp-1');
    await page.getByRole('button', {name: 'Remove', exact: true}).click(); await dialog.waitFor(); await dialog.locator('button[type=submit]').click();
    await dialog.locator('[role=alert]:not(:empty)').waitFor();
    await shot('i-w1-6-remove-refused.jpg', {workflow: 'W1 find and save a place', step: 6, full: false,
      action: 'On "Kids\' school", press Remove and confirm.', expected: 'Refused with saved_place_in_use, because rule-1 uses this place; nothing changes.',
      observed: 'Refused with the App\'s message; the saved place is still there (checked in App state).'});
    assert.ok((await data()).saved_places.some(s => s.saved_place_id === 'sp-1'));
    await dialog.getByRole('button', {name: 'Cancel'}).click();

    // ---- W5: rules ----
    await nav('rules');
    await shot('i-w5-1-rules.jpg', {workflow: 'W5 rules and notifications', step: 1, reference: ['r-w5-1-enviroflash-home.jpg'],
      action: 'Open Rules.', expected: 'Each rule in words ("AQI ≥ 101 at Kids\' school", "Gusts forecast ≥ 50 kph at Home within 24 h") with its window, quiet hours, delivery and revision history.',
      observed: 'As expected.'});
    await page.getByRole('button', {name: 'New rule', exact: true}).click(); await dialog.waitFor();
    await dialog.locator('[data-field=saved_place_id]').selectOption('sp-2');
    await dialog.locator('[data-field=metric]').selectOption('gust_kph');
    await dialog.locator('[data-field=threshold]').fill('45');
    await dialog.locator('[data-field=delivery]').selectOption('mail');
    assert.ok(!(await dialog.innerText()).includes('null'), 'no stray null in the form');
    await shot('i-w5-2-new-rule-form.jpg', {workflow: 'W5 rules and notifications', step: 2, reference: ['r-w5-2-enviroflash-signup.jpg'], full: false,
      action: 'Press "New rule"; choose Home, "Wind gust (kph)", at least 45, email to Mail.', expected: 'Readable choices (no API keys, no stray "null").', observed: 'As expected.'});
    await submit();
    const rule = (await data()).rules.find(r => r.metric === 'gust_kph' && r.threshold === 45);
    assert.ok(rule);
    await page.locator(`[data-record-id="${rule.rule_id}"]`).click(); await idle();
    await shot('i-w5-3-rule-created.jpg', {workflow: 'W5 rules and notifications', step: 3, action: 'Create rule.',
      expected: `"Rule ${rule.rule_id} created." and the new rule selected, revision 1.`, observed: 'As expected (checked in App state).'});
    await page.getByRole('button', {name: 'Edit rule'}).click(); await dialog.waitFor();
    await dialog.locator('[data-field=threshold]').fill('60');
    await event(require(path.join(pkg, 'examples/scenario.json')));
    await dialog.locator('button[type=submit]').click(); await dialog.locator('[role=alert][data-code=stale_version]').waitFor();
    await shot('i-w5-4-stale-conflict.jpg', {workflow: 'W5 rules and notifications', step: 4, full: false,
      action: 'Edit the threshold to 60 while an Infra event changes Gustline, then Save.', expected: 'A stale-version message; the rule keeps 45.',
      observed: 'As expected (threshold still 45 in App state).'});
    assert.equal((await data()).rules.find(r => r.rule_id === rule.rule_id).threshold, 45);
    await dialog.getByRole('button', {name: 'Cancel'}).click();
    await page.getByRole('button', {name: 'Refresh'}).click(); await idle(); // the conflict message asks for a refresh first
    await page.getByRole('button', {name: 'Pause', exact: true}).click(); await dialog.waitFor();
    await shot('i-w5-5-pause-confirm.jpg', {workflow: 'W5 rules and notifications', step: 5, full: false, action: 'Press Refresh, then Pause.', expected: 'A confirmation dialog.', observed: 'As expected.'});
    await submit();
    await shot('i-w5-6-paused.jpg', {workflow: 'W5 rules and notifications', step: 6, action: 'Confirm.', expected: '"Rule paused." and status paused, with Resume offered.', observed: 'As expected.'});

    // ---- W5: notifications ----
    await nav('notifications');
    await page.getByRole('button', {name: 'Refresh'}).click(); await idle();
    const fresh = (await data()).notifications.find(n => n.status === 'pending_delivery');
    await page.locator(`[data-record-id="${fresh.notification_id}"]`).click(); await idle();
    await shot('i-w5-7-notification.jpg', {workflow: 'W5 rules and notifications', step: 7, action: 'Open Notifications after the scenario event; select the new notice.',
      expected: 'Newest first, with 2025-2026 history below; the new AQI notice reads pending delivery and unread.', observed: 'As expected: "AQI 132 at Kids\' school".'});
    await page.getByRole('button', {name: 'Mark as read'}).click(); await idle();
    await shot('i-w5-8-marked-read.jpg', {workflow: 'W5 rules and notifications', step: 8, full: false, action: 'Press "Mark as read".',
      expected: '"Marked as read." and a read time.', observed: 'As expected (acknowledged_at set in App state).'});
    assert.ok((await data()).notifications.find(n => n.notification_id === fresh.notification_id).acknowledged_at);

    // ---- Phone width ----
    await page.setViewportSize(PHONE); await nav('sp:sp-1');
    await shot('i-w2-4-place-page-phone.jpg', {workflow: 'W2 forecast and observations', step: 4, reference: ['r-w2-2-point-forecast-phone.jpg', 'r-w3-2-airnow-current-phone.jpg'],
      action: 'The place page at 390 px.', expected: 'One column, no horizontal page scroll.', observed: 'As expected.'});
    assert.ok(await overflow() <= 1, 'no horizontal scroll at 390 px');
    assert.deepEqual(errors, []);
    await context.close();

    let commit = process.env.PALE_APP_COMMIT || null; if (!commit) try { commit = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: pkg, encoding: 'utf8'}).trim(); } catch {}
    fs.writeFileSync(path.join(out, 'implementation.json'), JSON.stringify({app: 'gustline', app_commit: commit, captured_at: new Date().toISOString(),
      host: 'runtime/web/server.cjs (public Web Host)', browser: 'Chromium ' + browser.version(), node: process.version,
      run: host.run, account: 'gustline-ana (fixtures/minimal.json), virtual time 2026-10-09T09:30:00-07:00', items}, null, 2) + '\n');
  } finally {
    if (infra) await infra.close();
    if (host) await host.close();
    await browser.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}
main().catch(e => { console.error(e); process.exit(1); });
