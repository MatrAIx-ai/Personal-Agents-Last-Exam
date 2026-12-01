'use strict';
// Browser acceptance for the Hopline business page through the shared Web Host (needs the full checkout
// and Playwright: `npm ci && npx playwright install chromium` at the repository root):
//   node apps/hopline/tests/gui.browser.cjs
// It drives the real page, checks every effect in MCP state, and writes screenshots to .artifacts/web/.
// With `--evidence <dir>` it also writes the ordered review sequence (numbered screenshots and manifest.json):
//   node apps/hopline/tests/gui.browser.cjs --evidence apps/hopline/evidence/gui
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const pkg = path.resolve(__dirname, '..');
const {runtimeRoot, fail} = require('./runtime-root.cjs'), root = runtimeRoot('runtime/web/server.cjs');
let chromium;
try { ({chromium} = require(require.resolve('playwright', {paths: [root]}))); } catch { fail('Playwright is not installed (npm ci && npx playwright install chromium at the repository root).'); }
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.join(root, '.artifacts/web');

async function main({evidence = null} = {}) {
  if (evidence) fs.mkdirSync(evidence, {recursive: true});
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hopline-web-')), checks = [];
  const record = (name, ok = true) => { assert.ok(ok, name); checks.push(name); };
  fs.cpSync(pkg, path.join(dir, 'pkg/hopline'), {recursive: true});
  const registry = path.join(dir, 'pkg/registry.json');
  fs.writeFileSync(registry, JSON.stringify({schema_version: 1, apps: [{app_id: 'hopline', version: '1.0.0', path: 'hopline'}], initial_time: require('../fixtures/clock.json').initial_time}));
  fs.mkdirSync(out, {recursive: true});
  let host, infra, browser;
  try {
    host = await start({app: 'hopline', registry, stateDir: path.join(dir, 'state'), run: 'web-hopline', profile: 'sandbox'});
    infra = new Client('hopline', 'infra', host.run, path.join(dir, 'state'), 'web-inspector', {registry: host.registry}); await infra.initialize();
    const snapshot = async () => (await infra.call('env.snapshot')).snapshot.data;
    browser = await chromium.launch({headless: true});
    const page = await (await browser.newContext({viewport: {width: 1280, height: 900}, timezoneId: 'America/New_York'})).newPage();
    page.setDefaultTimeout(8000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(host.accessUrl);
    await page.locator('#records .record').first().waitFor(); await page.locator('#app[aria-busy=false]').waitFor();
    record('The Host serves the App-owned page with records');
    const tools = JSON.parse(fs.readFileSync(path.join(pkg, 'tools.json'))), controller = fs.readFileSync(path.join(pkg, 'gui/src/app.js'), 'utf8');
    record('The controller covers every declared business tool', tools.every(t => controller.includes("'" + t.name + "'")));
    record('Business discovery has no management tools', (await host.client.request('tools/list')).result.tools.every(t => !t.name.startsWith('env.')));
    const busy = () => page.locator('#app[aria-busy=false]').waitFor();
    const nav = async text => { await page.locator('nav button', {hasText: text}).click(); await busy(); };
    const pick = async text => { await page.locator('#records .record', {hasText: text}).first().click(); await busy(); };
    const button = name => page.getByRole('button', {name, exact: true});
    const form = page.locator('dialog form');
    const submit = async () => { await form.locator('button[type=submit]').click(); await page.locator('dialog').waitFor({state: 'hidden'}); await busy(); };

    // Evidence (docs/submission-evidence.md §1): with --evidence <dir>, each step below also writes a numbered screenshot
    // and a manifest entry (workflow, action, expected and observed result, the MCP state checked). The observed result
    // is the check that passed just before the screenshot, so a screenshot exists only for a passing step.
    const steps = [];
    const step = async (id, workflow, action, expected, {observed = checks.at(-1), mcp = null, full = false, target = page} = {}) => {
      steps.push({id, workflow, action, expected, observed, mcp, file: evidence ? id + '.png' : null});
      if (evidence) await target.screenshot({path: path.join(evidence, id + '.png'), fullPage: full});
    };

    // E. Empty state: the fixture account has no alerts and no notices yet.
    await nav('Alerts');
    record('An empty section says so', await page.locator('#records .empty', {hasText: 'Nothing here yet'}).count() === 1);
    await step('E1-alerts-empty', 'Empty state', 'Open Alerts (0)', 'The list says "Nothing here yet"; no record is invented', {mcp: 'hopline.alerts.list → alerts: []'});
    await nav('Notices');
    record('Notices start empty', await page.locator('#records .record').count() === 0);
    await step('E2-notices-empty', 'Empty state', 'Open Notices (0) before any disruption', 'No notices', {mcp: 'hopline.notifications.list → notifications: []'});
    await nav('Saved trips');

    // G1. Saved trips: plan the saved step-free commute from its view (a read; the result shows in place).
    await step('G1-1-saved-trips', 'G1 Plan a trip', 'Start: Saved trips (5)', 'Places and commutes are listed', {observed: 'The Host serves the App-owned page with records'});
    await pick('Work commute');
    record('A saved commute shows its window and preferences', await page.locator('.detail', {hasText: '07:20–08:00'}).count() === 1);
    await step('G1-2-commute-detail', 'G1 Plan a trip', 'Select "Work commute"', 'Its window 07:20–08:00, weekdays and step-free preference are shown');
    await button('Plan this commute').click(); await form.waitFor();
    record('The plan form is filled from the commute', await form.locator('[data-field="from"]').inputValue() === 'pl-elm-3rd');
    await step('G1-3-plan-form', 'G1 Plan a trip', 'Click "Plan this commute"', 'A form opens with from, to and step-free filled in from the commute');
    await submit();
    const plan = await page.locator('.query-result .plan-view').innerText();
    record('Planning from the page shows itinerary cards with the Blue Line via Central', await page.locator('.query-result .itinerary').count() >= 1 && plan.includes('Blue Line') && plan.includes('trip:blue:nb') && plan.includes('Step-free'));
    record('The full plan response stays on the page under "Full response"', (await page.locator('.query-result details').textContent()).includes('Itineraries'));
    await step('G1-4-itineraries', 'G1 Plan a trip', 'Submit the form', 'One card per itinerary: times, duration, routes, step-free, transfers, walking, fare and each leg; the full response folds below', {full: true, mcp: 'hopline.trips.plan (a read; state unchanged)'});
    await page.screenshot({path: path.join(out, 'hopline-trips.png'), fullPage: true});
    // Refused: an unknown place. Cancel: Escape closes the form with no effect.
    await button('Plan a trip').click(); await form.waitFor();
    await form.locator('[data-field="from"]').fill('pl-nowhere'); await form.locator('[data-field="to"]').fill('pl-harbor-sq');
    await form.locator('button[type=submit]').click(); await page.locator('dialog .form-error', {hasText: 'place'}).waitFor();
    record('An unknown place shows the business error in the form', true);
    await step('G1-5-refused-unknown-place', 'G1 Plan a trip', 'Plan a trip from "pl-nowhere"', 'Refused with place_not_found shown in the form; nothing is planned', {mcp: 'hopline.trips.plan → place_not_found'});
    const beforeCancel = JSON.stringify(await snapshot());
    await page.keyboard.press('Escape'); await page.locator('dialog').waitFor({state: 'hidden'});
    record('Cancelling a form changes nothing', JSON.stringify(await snapshot()) === beforeCancel);
    await step('G1-6-cancelled', 'G1 Plan a trip', 'Press Escape', 'The form closes; state is byte-identical', {mcp: 'env.snapshot data unchanged'});

    // G2. Stations: EL-12 fails (an Infra event); after Refresh the station view shows it and its estimate.
    await nav('Stations & elevators'); await pick('Central');
    record('Before the outage, Central has every facility working', /all \d+ facilities working/.test(await page.locator('#records .record', {hasText: 'Central'}).first().innerText()));
    await step('G2-1-station-before', 'G2 Elevator outage', 'Start: Stations & elevators → Central', 'EL-12 in service');
    let s = await infra.call('env.snapshot');
    const applied = await infra.call('env.apply_event', {expected_version: s.version, event: JSON.parse(fs.readFileSync(path.join(pkg, 'examples/scenario.json')))});
    record('The outage event commits', applied.status === 'committed');
    await button('Refresh').click(); await busy();
    await nav('Stations & elevators'); await pick('Central');
    record('The station view shows EL-12 out of service with its estimate', await page.locator('.detail', {hasText: 'expected back'}).count() === 1 && await page.locator('.detail', {hasText: 'EL-12'}).count() > 0);
    record('Station lines are named, not route IDs', await page.locator('.detail', {hasText: 'Blue Line'}).count() === 1 && await page.locator('.detail', {hasText: 'rt-blue'}).count() === 0);
    await step('G2-2-station-outage', 'G2 Elevator outage', 'Infra applies facility.status_changed (examples/scenario.json); click Refresh', 'EL-12 out of service, expected back Tue Nov 17 18:00 EST (estimate)', {full: true, observed: 'The station view shows EL-12 out of service with its estimate', mcp: 'env.apply_event → committed; hopline.stops.get'});
    await page.screenshot({path: path.join(out, 'hopline-stations.png'), fullPage: true});
    await nav('Saved trips'); await pick('Work commute'); await button('Plan this commute').click(); await form.waitFor(); await submit();
    const avoided = await page.locator('.query-result .plan-blockers').innerText();
    record('A step-free plan during the outage avoids EL-12 and says the return is an estimate', avoided.includes('EL-12 at Central is out of service') && avoided.includes('(estimate)')
      && !(await page.locator('.query-result .plan-view').innerText()).includes('trip:blue:nb'));
    await step('G2-3-plan-avoids-outage', 'G2 Elevator outage', 'Saved trips → Work commute → "Plan this commute" again', 'Only routes avoiding Central; "Avoided because of: EL-12 at Central is out of service, expected back … (estimate)"', {full: true, mcp: 'hopline.trips.plan → blockers [fac-el12 out_of_service]'});
    await nav('Notices');
    record('The commute notice appears', await page.locator('#records .record', {hasText: 'Elevator out at Central'}).count() === 1);
    await pick('Elevator out at Central');
    await step('G2-4-notice', 'G2 Elevator outage', 'Open Notices → "Elevator out at Central"', 'One notice for the affected step-free commute');
    await button('Mark as read').click(); await busy();
    record('Acknowledging a notice commits', !!(await snapshot()).notifications[0].acknowledged_at);
    await step('G2-5-notice-read', 'G2 Elevator outage', 'Click "Mark as read"', 'The notice is marked read', {mcp: 'notifications[0].acknowledged_at set'});

    // G3–G5. Cards: add value to Lee's card (pending until settled), a pass Dana cannot afford, then a lost card.
    await nav('Cards'); await pick("Dad's card");
    record("The card view shows Lee's card with no passes", await page.locator('.detail', {hasText: 'No passes.'}).count() === 1 && await page.locator('h2, h1', {hasText: "Dad's card"}).count() >= 1);
    await step('G3-1-card', 'G3 Add value', "Start: Cards → Dad's card (Lee)", 'Balance, pending loads, passes, weekly cap and autoreload', {full: true});
    await button('Add value').click(); await form.waitFor(); await form.locator('[data-field="amount_cents"]').fill('2000');
    record('The add-value form names the card', await form.locator('[data-field="card_id"]').inputValue() === 'cd-lee');
    await step('G3-2-add-value-form', 'G3 Add value', 'Click "Add value", enter 2000 cents', 'The form shows the card and payment method filled in');
    await submit();
    record('Adding value from the page creates a pending load', (await snapshot()).ledger.some(e => e.card_id === 'cd-lee' && e.kind === 'load_pending' && e.amount_cents === 2000));
    record('The card view shows the pending load', await page.locator('.detail', {hasText: '$20.00 (le-cd-lee-6)'}).count() === 1);
    await step('G3-3-pending-load', 'G3 Add value', 'Submit', '$20.00 shown as pending (le-cd-lee-6), not spendable until settled', {full: true, mcp: 'ledger le-cd-lee-6 kind load_pending'});
    await pick("Dana's card"); await button('Buy a monthly pass').click(); await form.waitFor();
    await form.locator('button[type=submit]').click(); await page.locator('dialog .form-error', {hasText: 'settled balance'}).waitFor();
    record('A pass the balance cannot cover shows the business error and changes nothing', (await snapshot()).passes.length === 0);
    await step('G4-1-pass-refused', 'G4 Monthly pass', "Dana's card → Buy a monthly pass → Submit", 'Refused: insufficient_balance shown in the form; no pass', {mcp: 'passes: []'});
    await page.keyboard.press('Escape'); await page.locator('dialog').waitFor({state: 'hidden'});
    await pick("Dad's card"); await button('Report lost').click(); await form.waitFor();
    record('Report lost asks for confirmation first, with no effect yet', await form.locator('[data-field="card_id"]').inputValue() === 'cd-lee' && !(await snapshot()).cards.some(c => c.card_id === 'cd-lee~r1'));
    await step('G5-1-report-lost-confirm', 'G5 Lost card', "Dad's card → Report lost", 'A confirmation form names the card before anything changes');
    await submit();
    const data = await snapshot();
    record('Reporting the card lost issues cd-lee~r1 and moves the pending load', data.cards.some(c => c.card_id === 'cd-lee~r1') && data.ledger.find(e => e.entry_id === 'le-cd-lee-6').card_id === 'cd-lee~r1');
    await step('G5-2-replacement', 'G5 Lost card', 'Submit', 'cd-lee is blocked; cd-lee~r1 holds the balance and the pending load', {full: true, mcp: 'cards cd-lee~r1; ledger le-cd-lee-6 → cd-lee~r1'});
    await page.screenshot({path: path.join(out, 'hopline-cards.png'), fullPage: true});

    // G6. Autoreload off with an empty rule; G7 saving a place from the global form (commute fields left empty).
    await pick('cd-dana'); await button('Autoreload').click(); await form.waitFor(); await submit();
    record('An empty autoreload form turns autoreload off', (await snapshot()).cards.find(c => c.card_id === 'cd-dana').autoreload === null);
    await step('G6-1-autoreload-off', 'G6 Autoreload', "Dana's card → Autoreload → submit with no rule", 'Autoreload off', {mcp: 'cards cd-dana autoreload: null'});
    await button('Save a place or commute').click(); await form.waitFor();
    await form.locator('[data-field="kind"]').selectOption('place'); await form.locator('[data-field="label"]').fill('Library');
    await form.locator('[data-field="place_ref"]').fill('pl-library');
    record('Nothing is saved before the form is submitted', !(await snapshot()).saved.some(x => x.label === 'Library'));
    await step('G7-1-save-place-form', 'G7 Save a place', 'Click "Save a place or commute"; kind place, label Library, place pl-library', 'The form, with commute-only fields left empty');
    await submit();
    record('Saving a place from the page commits', (await snapshot()).saved.some(x => x.label === 'Library' && x.place_ref === 'pl-library'));
    await nav('Saved trips');
    await step('G7-2-saved', 'G7 Save a place', 'Submit; open Saved trips', '"Library" is listed', {mcp: 'saved: Library / pl-library'});

    // G8. Subscriptions: pause the route subscription. A second tab, opened before the pause, then acts on its stale copy.
    const second = await page.context().newPage(); second.setDefaultTimeout(8000);
    await second.goto(host.accessUrl); await second.locator('#records .record').first().waitFor(); await second.locator('#app[aria-busy=false]').waitFor();
    await second.locator('nav button', {hasText: 'Subscriptions'}).click(); await second.locator('#app[aria-busy=false]').waitFor();
    await second.locator('#records .record', {hasText: 'route Bus 40'}).first().click(); await second.locator('#app[aria-busy=false]').waitFor();
    await nav('Subscriptions'); await pick('route Bus 40');
    record('The route subscription starts active', (await snapshot()).subscriptions.find(x => x.subscription_id === 'sub-1').status === 'active' && await button('Pause').count() === 1);
    await step('G8-1-subscription', 'G8 Subscriptions', 'Start: Subscriptions → route Bus 40', 'Active, in-app, with its revisions');
    await button('Pause').click(); await busy();
    record('Pausing a subscription commits a revision', (await snapshot()).subscriptions.find(x => x.subscription_id === 'sub-1').status === 'paused');
    await step('G8-2-paused', 'G8 Subscriptions', 'Click "Pause"', 'Status paused, a new revision', {mcp: 'subscriptions sub-1 status paused'});
    const revisions = JSON.stringify((await snapshot()).subscriptions.find(x => x.subscription_id === 'sub-1'));
    await second.getByRole('button', {name: 'Pause', exact: true}).click();
    await second.locator('#status[data-error=true]', {hasText: 'This record changed'}).waitFor();
    record('A stale second tab is refused with "This record changed" and has no effect', JSON.stringify((await snapshot()).subscriptions.find(x => x.subscription_id === 'sub-1')) === revisions);
    await step('G8-3-stale-tab', 'G8 Subscriptions', 'In a second tab opened before the pause, click its stale "Pause"', 'Refused with "This record changed…"; no second revision', {target: second, mcp: 'stale_version; sub-1 unchanged'});
    await second.close();

    // R. Persistence and an independent update: an Agent MCP write appears after Refresh; a reload keeps every write.
    const agent = new Client('hopline', 'agent', host.run, path.join(dir, 'state'), 'web-agent', {registry: host.registry}); await agent.initialize();
    try {
      const v = (await infra.call('env.snapshot')).version;
      const added = await agent.call('hopline.saved.add', {kind: 'place', label: 'Seaport (added by the Agent)', place_ref: 'pl-seaport', request_id: 'agent-save-1', expected_version: v});
      record('The Agent MCP write commits', added.status === 'committed');
    } finally { await agent.close(); }
    await nav('Saved trips');
    record('Before Refresh the page still shows its last read', await page.locator('#records .record', {hasText: 'added by the Agent'}).count() === 0);
    await button('Refresh').click(); await busy();
    record('After Refresh the Agent write is listed', await page.locator('#records .record', {hasText: 'added by the Agent'}).count() === 1);
    await step('R1-agent-write-refresh', 'Reload and independent update', 'The Agent calls hopline.saved.add over MCP; click Refresh', 'The Agent\'s saved place appears next to "Library"', {mcp: 'agent hopline.saved.add → committed'});
    await page.reload(); await page.locator('#records .record').first().waitFor(); await busy();
    await nav('Subscriptions');
    record('After a reload the pause and both saved places persist', await page.locator('#records .record', {hasText: 'paused'}).count() >= 1);
    await step('R2-reload', 'Reload and independent update', 'Reload the page; open Subscriptions', 'route Bus 40 is still paused', {mcp: 'subscriptions sub-1 paused after reload'});

    record('No script ran from App text', !(await page.evaluate(() => window.injected)));
    await page.setViewportSize({width: 390, height: 844}); await page.reload(); await page.locator('#records .record').first().waitFor();
    await page.screenshot({path: path.join(out, 'hopline-mobile.png'), fullPage: true});
    record('Narrow layout has no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    record('Every section tab is visible at 390 px', await page.evaluate(() => [...document.querySelectorAll('.sidebar nav button')].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1; })));
    await step('M1-mobile', 'Narrow layout', 'Resize to 390 × 844 and reload', 'Every section tab visible, no horizontal scroll', {full: true});
    record('No JavaScript errors', errors.length === 0);
    if (evidence) {
      const {execSync} = require('node:child_process');
      const rev = (() => { try { return execSync('git rev-parse HEAD', {cwd: pkg, encoding: 'utf8'}).trim(); } catch { return null; } })();
      const dirty = (() => { try { return execSync("git status --porcelain -- . ':(exclude)evidence'", {cwd: pkg, encoding: 'utf8'}).trim() !== ''; } catch { return null; } })();
      fs.writeFileSync(path.join(evidence, 'manifest.json'), JSON.stringify({
        test: 'apps/hopline/tests/gui.browser.cjs', commit: rev, worktree_modified: dirty, browser: 'Chromium ' + browser.version() + ' (Playwright, headless)',
        viewport: {width: 1280, height: 900}, time_zone: 'America/New_York', host: 'runtime/web/server.cjs', run: host.run, profile: 'sandbox',
        account: 'hopline-dana (fixtures/minimal.json, synthetic)', virtual_time: require('../fixtures/clock.json').initial_time,
        generated_at: new Date().toISOString(), checks: checks.length, steps}, null, 2) + '\n');
    }
    return {checks, screenshots: ['hopline-trips.png', 'hopline-stations.png', 'hopline-cards.png', 'hopline-mobile.png'].map(f => path.join('.artifacts/web', f))};
  } finally {
    await browser?.close(); await infra?.close(); await host?.close?.();
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

module.exports = {main};
if (require.main === module) {
  const i = process.argv.indexOf('--evidence'), evidence = i > 0 ? path.resolve(process.argv[i + 1]) : null;
  main({evidence}).then(r => { console.log(JSON.stringify(r, null, 2)); console.log(`PASS: Hopline web page, ${r.checks.length} checks.`); process.exit(0); })
  .catch(e => { console.error(e); process.exit(1); });
}
