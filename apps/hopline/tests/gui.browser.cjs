'use strict';
// Browser acceptance for the Hopline web pages through the shared Web Host (needs the full checkout and Playwright:
// `npm ci && npx playwright install chromium` at the repository root):
//   node apps/hopline/tests/gui.browser.cjs
// It drives every page and control in Chromium, checks every effect in MCP state, and writes screenshots to
// .artifacts/web/. With `--evidence <dir>` it also writes the ordered review sequence (numbered screenshots and
// manifest.json):
//   node apps/hopline/tests/gui.browser.cjs --evidence apps/hopline/evidence/gui
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const pkg = path.resolve(__dirname, '..');
const {runtimeRoot, fail} = require('./runtime-root.cjs'), root = runtimeRoot('runtime/web/server.cjs');
let chromium;
try { ({chromium} = require(require.resolve('playwright', {paths: [root]}))); } catch { fail('Playwright is not installed (npm ci && npx playwright install chromium at the repository root).'); }
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.join(root, '.artifacts/web');
const VIEWPORT = {width: 1280, height: 900};

// Every page of the App. Each is visited directly and reloaded, and swept for links and buttons.
const PAGES = ['/', '/?tab=planner', '/?tab=alerts', '/trip-planner', '/trip-planner?from=pl-elm-3rd&to=pl-harbor-sq&when=leave&date=2026-11-16&time=07:20&access=1',
  '/schedules', '/schedules/rt-blue/line', '/schedules/rt-blue/line?dir=sb', '/schedules/rt-red/line', '/schedules/rt-12/line', '/schedules/rt-40/line', '/schedules/rt-blue/alerts',
  '/stops', '/stops/st-central', '/stops/st-elm-3rd', '/alerts', '/alerts/subway', '/alerts/bus', '/alerts/access', '/fares', '/search?q=harbor',
  '/account', '/account/cards/cd-dana', '/account/cards/cd-dana/add-value', '/account/cards/cd-dana/pass', '/account/cards/cd-dana/autoreload',
  '/account/cards/cd-dana/reduced-fare', '/account/cards/cd-dana/report-lost', '/account/cards/cd-dana/history', '/account/cards/cd-dana/history?days=90',
  '/account/trips', '/account/trips/new?kind=place', '/account/trips/new?kind=commute', '/account/alerts', '/account/alerts/new', '/account/alerts/new?kind=card',
  '/account/alerts/sub-1/edit', '/account/notices', '/credits'];

async function main({evidence = null} = {}) {
  if (evidence) { fs.rmSync(evidence, {recursive: true, force: true}); fs.mkdirSync(evidence, {recursive: true}); }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hopline-web-')), checks = [];
  const record = (name, ok = true) => { assert.ok(ok, name); checks.push(name); };
  fs.cpSync(pkg, path.join(dir, 'pkg/hopline'), {recursive: true, filter: src => !src.startsWith(path.join(pkg, 'evidence'))});
  const registry = path.join(dir, 'pkg/registry.json');
  fs.writeFileSync(registry, JSON.stringify({schema_version: 1, apps: [{app_id: 'hopline', version: '1.0.0', path: 'hopline'}], initial_time: require('../fixtures/clock.json').initial_time}));
  fs.mkdirSync(out, {recursive: true});
  let host, infra, browser;
  try {
    host = await start({app: 'hopline', registry, stateDir: path.join(dir, 'state'), run: 'web-hopline', profile: 'sandbox'});
    infra = new Client('hopline', 'infra', host.run, path.join(dir, 'state'), 'web-inspector', {registry: host.registry}); await infra.initialize();
    const snapshot = async () => (await infra.call('env.snapshot')).snapshot.data;
    const applyEvent = async event => { const s = await infra.call('env.snapshot'); return infra.call('env.apply_event', {expected_version: s.version, event}); };
    browser = await chromium.launch({headless: true});
    const context = await browser.newContext({viewport: VIEWPORT, timezoneId: 'America/New_York'});
    const problems = []; // console errors and warnings, uncaught errors, failed requests and HTTP errors, from every tab
    const watch = p => {
      p.setDefaultTimeout(10000);
      p.on('pageerror', e => problems.push('page error: ' + e.message));
      p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`console ${m.type()}: ${m.text()}`); });
      p.on('requestfailed', r => problems.push(`request failed: ${r.url()} ${r.failure()?.errorText}`));
      p.on('response', r => { if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`); });
      return p;
    };
    const page = watch(await context.newPage()), origin = host.url;
    // Runs an action and waits for the page to finish its next render (data-rendered is unique per document and render).
    const settled = async (fn, target = page) => {
      const before = await target.getAttribute('#app', 'data-rendered').catch(() => null);
      await fn();
      await target.waitForFunction(b => { const a = document.querySelector('#app'); return a && a.dataset.rendered && a.dataset.rendered !== b && a.getAttribute('aria-busy') === 'false'; }, before);
    };
    const open = async (p, target = page) => { await target.goto(origin + p); await target.waitForSelector('#app[aria-busy=false][data-rendered]'); };
    const click = (locator, target = page) => settled(() => locator.click(), target);
    const text = async (sel, target = page) => (await target.locator(sel).first().textContent()).replace(/\s+/g, ' '); // textContent: not upper-cased by CSS
    const h1 = () => page.locator('h1').first().textContent();

    // Evidence (docs/submission-evidence.md §1): with --evidence <dir>, each step below also writes a numbered screenshot
    // and a manifest entry (workflow, page, action, expected and observed result, the MCP state checked). The observed
    // result is the check that passed just before the screenshot, so a screenshot exists only for a passing step.
    const steps = [];
    const step = async (id, workflow, action, expected, {observed = checks.at(-1), mcp = null, full = true, target = page} = {}) => {
      const u = new URL(target.url());
      steps.push({id, workflow, page: u.pathname + u.search + u.hash, action, expected, observed, mcp, file: evidence ? id + '.png' : null});
      if (evidence) await target.screenshot({path: path.join(evidence, id + '.png'), fullPage: full});
    };

    await page.goto(host.accessUrl); await page.waitForSelector('#app[aria-busy=false][data-rendered]');
    record('The Host serves the App-owned home page', (await page.title()) === 'Ashford transit | Hopline' && !page.url().includes('access='));
    const tools = JSON.parse(fs.readFileSync(path.join(pkg, 'tools.json'))).map(t => t.name);
    const source = fs.readdirSync(path.join(pkg, 'gui/src')).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(pkg, 'gui/src', f), 'utf8')).join('\n');
    record('The pages use every declared business tool', tools.every(t => source.includes("'" + t + "'")));
    record('Business discovery has no management tools', (await host.client.request('tools/list')).result.tools.every(t => !t.name.startsWith('env.')));
    await step('H1-home', 'Home', 'Open the access link', 'Header, Routes / Trip Planner / Alerts panel with line status, quick links and pictures', {observed: 'The Host serves the App-owned home page'});

    // E. Empty states: before any disruption there are no outages and no notices.
    await open('/alerts/access');
    record('Access alerts say there are no outages', (await text('.col-main')).includes('No elevator, escalator or ramp outages'));
    await step('E1-access-alerts-empty', 'Empty state', 'Alerts › Access before any outage', '"No elevator, escalator or ramp outages"; nothing invented', {mcp: 'hopline.stops.get: every facility in_service'});
    await open('/account/notices');
    record('Notices start empty', (await text('.account-main')).includes('No notices'));
    await step('E2-notices-empty', 'Empty state', 'My Hopline › Notices', '"No notices"', {mcp: 'hopline.notifications.list → []'});

    // G1. Plan a trip: from the saved commute, then a refused origin, then the form itself.
    await click(page.locator('.site-header nav a', {hasText: 'My Hopline'}));
    await click(page.locator('.side-link', {hasText: 'Saved trips'}));
    record('Saved trips list the commutes and places', (await text('.trip-cards')).includes('Work commute') && (await text('.place-list')).includes('Home'));
    await step('G1-1-saved-trips', 'G1 Plan a trip', 'My Hopline › Saved trips', 'Regular trips with their days, window and step-free flag; saved places');
    await click(page.locator('[data-saved=sv-4] a', {hasText: 'Plan this trip'}));
    const planned = new URL(page.url());
    record('Planning the commute opens the Trip Planner with its trip in the address', planned.pathname === '/trip-planner' && planned.searchParams.get('from') === 'pl-elm-3rd' && planned.searchParams.get('access') === '1'
      && await page.inputValue('[data-field=from]') === 'Elm & 3rd' && await page.inputValue('[data-field=to]') === 'Harbor Square');
    await page.locator('.itinerary .details').first().click();
    const legs = await text('.itinerary .legs');
    record('An itinerary card shows its legs: Bus 12, Blue Line and elevator EL-12 at Central', legs.includes('Bus 12') && legs.includes('Blue Line') && legs.includes('elevator EL-12'));
    await step('G1-2-itineraries', 'G1 Plan a trip', '"Plan this trip" on Work commute; open "Details"', 'Trip Planner filled from the commute; a card per itinerary (times, duration, routes, step-free, walking, fare, legs) beside the map', {mcp: 'hopline.trips.plan (a read; state unchanged)'});
    await page.screenshot({path: path.join(out, 'hopline-trips.png'), fullPage: true});
    const plannedCount = await page.locator('.itinerary').count();
    await settled(() => page.reload());
    record('Reloading the results shows the same trip', await page.locator('.itinerary').count() === plannedCount && await page.inputValue('[data-field=from]') === 'Elm & 3rd');
    const beforeRefused = JSON.stringify(await snapshot());
    await page.fill('[data-field=from]', 'Nowhere Plaza');
    await page.locator('.planner-form button[type=submit]').click();
    record('A typed origin that matches no place is refused under the form before planning', (await text('.planner-form .form-error')).includes('We could not find a place or stop called "Nowhere Plaza"')
      && new URL(page.url()).searchParams.get('from') === 'pl-elm-3rd');
    await click(page.locator('a', {hasText: 'Schedules & Maps'}).first());
    await page.goto(origin + '/trip-planner?from=pl-nowhere&to=pl-harbor-sq'); await page.waitForSelector('#app[aria-busy=false][data-rendered]');
    record('A link with an unknown place ID is refused by the planner (place_not_found) and nothing is planned',
      (await text('.planner-form .form-error')).includes('We could not find a place or stop called "pl-nowhere"') && await page.locator('.itinerary').count() === 0 && JSON.stringify(await snapshot()) === beforeRefused);
    await step('G1-3-refused-unknown-place', 'G1 Plan a trip', 'Open a planner link whose origin is pl-nowhere', 'Refused under the form; no itineraries; state unchanged', {mcp: 'hopline.trips.plan → place_not_found'});
    await settled(() => page.goBack());
    record('Back returns to the previous page (Schedules & Maps)', (await h1()) === 'Schedules & Maps');
    await settled(() => page.goBack());
    record('Back again returns to the planned trip', await page.locator('.itinerary').count() === plannedCount);
    await settled(() => page.goForward()); await settled(() => page.goForward());
    record('Forward twice returns to the refused link', (await text('.planner-form .form-error')).includes('pl-nowhere'));
    await open('/trip-planner');
    await page.fill('[data-field=from]', 'Central Library'); await page.fill('[data-field=to]', 'Seaport Aquarium');
    await page.locator('.seg', {hasText: 'Arrive by'}).click(); await page.fill('[data-field=time]', '09:00'); await page.selectOption('[data-field=modes]', 'bus');
    await page.locator('.swap').click();
    record('The swap button exchanges origin and destination', await page.inputValue('[data-field=from]') === 'Seaport Aquarium');
    await page.locator('.swap').click();
    await click(page.locator('.planner-form button[type=submit]'));
    const q = new URL(page.url()).searchParams;
    record('The planner form plans by name, arrive-by 9:00 AM and bus only', q.get('from') === 'pl-library' && q.get('to') === 'pl-seaport' && q.get('when') === 'arrive' && q.get('modes') === 'bus'
      && (await text('.results')).includes('Arriving by 9:00 AM') && await page.locator('.itinerary').count() >= 1 && !(await text('.itineraries')).includes('BL'));

    // G2. Elevator outage: Infra applies EL-12 out; the station, the access alerts and a new plan show it.
    await open('/stops/st-central');
    record('Before the outage Central shows 2 of 2 elevators working', (await text('.info-grid')).includes('2 of 2 working'));
    await step('G2-1-station-before', 'G2 Elevator outage', 'Stations › Central', 'Departures by line beside the map; "Elevators 2 of 2 working"; each facility working');
    const applied = await applyEvent(JSON.parse(fs.readFileSync(path.join(pkg, 'examples/scenario.json'))));
    record('The outage event commits', applied.status === 'committed');
    record('Before Refresh the station page still shows its last read', (await text('.info-grid')).includes('2 of 2 working'));
    await click(page.locator('#refresh'));
    record('After Refresh Central shows EL-12 out of service with its estimated return', (await text('.info-grid')).includes('1 of 2 working')
      && (await text('[data-facility=fac-el12]')).includes('Expected back Tue, Nov 17, 6:00 PM (estimate)') && (await text('.station-alerts')).includes('Central Elevator Closure'));
    await step('G2-2-station-outage', 'G2 Elevator outage', 'Infra applies facility.status_changed (examples/scenario.json); click Refresh', 'Closure alert at the top; "Elevators 1 of 2 working"; EL-12 out, expected back Tue, Nov 17, 6:00 PM (estimate)', {mcp: 'env.apply_event → committed; hopline.stops.get'});
    await page.screenshot({path: path.join(out, 'hopline-stations.png'), fullPage: true});
    await click(page.locator('.site-header nav a', {hasText: 'Alerts'}));
    await click(page.locator('.mode-tab', {hasText: 'Access'}));
    record('Alerts › Access lists the outage under Central', (await text('.col-main')).includes('Central Elevator Closure') && new URL(page.url()).pathname === '/alerts/access');
    await step('G2-3-access-alerts', 'G2 Elevator outage', 'Alerts › Access', 'Outages grouped by station, each with its status label and expected return');
    await open('/account/trips');
    await click(page.locator('[data-saved=sv-4] a', {hasText: 'Plan this trip'}));
    const avoided = await text('.blockers');
    record('A step-free plan during the outage avoids EL-12 and says the return is an estimate', avoided.includes('EL-12 at Central is out of service') && avoided.includes('(estimate)') && !(await text('.itineraries')).includes('BL'));
    await step('G2-4-plan-avoids-outage', 'G2 Elevator outage', 'Saved trips › Work commute › "Plan this trip" again', 'Only Bus 40; "Avoided because of: EL-12 at Central is out of service, expected back … (estimate)"', {mcp: 'hopline.trips.plan → blockers [fac-el12]'});
    await click(page.locator('.site-header nav a', {hasText: 'My Hopline'}));
    record('The account menu counts one unread notice', (await text('.side-link[href="/account/notices"]')).includes('1'));
    await click(page.locator('.side-link', {hasText: 'Notices'}));
    record('The commute notice is listed', (await text('.notice-list')).includes('Elevator out at Central'));
    await step('G2-5-notice', 'G2 Elevator outage', 'My Hopline › Notices', 'One notice for the affected step-free commute, unread');
    await click(page.locator('.notice-item button', {hasText: 'Mark as read'}));
    record('Mark as read commits and the page says so', !!(await snapshot()).notifications[0].acknowledged_at && (await text('#status')).includes('Marked as read') && await page.locator('.notice-item.read').count() === 1);
    await step('G2-6-notice-read', 'G2 Elevator outage', 'Click "Mark as read"', 'The notice is read; the unread count is gone', {mcp: 'notifications[0].acknowledged_at set'});

    // G3. Add value to Lee's card: a pending load and its receipt page.
    await open('/account');
    record('My cards shows both cards with their balances', (await text('.card-tiles')).includes("Dad's card (Lee)") && (await text('.card-tiles')).includes('$24.15'));
    await step('G3-1-cards', 'G3 Add value', 'My Hopline › My cards', 'A tile per card with its picture, holder, balance, status and tags');
    await click(page.locator('.card-tile', {hasText: "Dad's card"}).locator('a', {hasText: 'Manage card'}));
    record("Lee's card page shows its balance and actions", (await h1()) === "Dad's card (Lee)" && (await text('.card-actions')).includes('Add value'));
    await step('G3-2-card', 'G3 Add value', "Manage card on Dad's card (Lee)", 'Balance, pending, fares, actions, weekly cap, reduced fare, autoreload, passes and recent activity');
    await click(page.locator('.action-tile', {hasText: 'Add value'}));
    await page.locator('.amount', {hasText: '$20.00'}).click();
    record('The add-value form offers the account payment methods', await page.locator('[data-field=payment_method_id] option').count() >= 1);
    await step('G3-3-add-value-form', 'G3 Add value', '"Add value", choose $20.00', 'Amount choices, other amount and payment method; nothing saved yet');
    await click(page.locator('.task-form button[type=submit]'));
    const load = (await snapshot()).ledger.find(e => e.card_id === 'cd-lee' && e.kind === 'load_pending' && e.amount_cents === 2000);
    record('Adding value commits a pending load and opens its receipt', !!load && page.url().endsWith('/account/cards/cd-lee/add-value/' + load.entry_id) && (await text('.receipt')).includes('Pending'));
    await step('G3-4-pending-receipt', 'G3 Add value', 'Click "Add value"', `Receipt: $20.00 added, pending until the payment settles (${load.entry_id})`, {mcp: `ledger ${load.entry_id} kind load_pending`});
    await settled(() => page.reload());
    record('The receipt is the same after a reload', (await text('.receipt')).includes('$20.00 added'));

    // G4. A pass Dana cannot afford is refused.
    await open('/account/cards/cd-dana/pass');
    await page.locator('.task-form button[type=submit]').click();
    await page.locator('.task-form .form-error:not([hidden])').waitFor();
    record('A pass the balance cannot cover is refused and changes nothing', (await text('.task-form .form-error')).includes('settled balance') && (await snapshot()).passes.length === 0);
    await step('G4-1-pass-refused', 'G4 Monthly pass', "Dana's card › Buy a monthly pass › Buy pass", 'Refused in the form: the pass costs $90.00 and the settled balance is $24.15', {mcp: 'hopline.passes.purchase → insufficient_balance; passes: []'});

    // G5. Lost card: the confirmation page, cancel with no change, then the report and the replacement card.
    await open('/account/cards/cd-lee');
    await click(page.locator('.action-tile', {hasText: 'Report lost'}));
    record('Report lost explains what will happen before anything changes', (await text('.confirm-panel')).includes('will be blocked') && !(await snapshot()).cards.some(c => c.card_id === 'cd-lee~r1'));
    await step('G5-1-report-lost-confirm', 'G5 Lost card', "Dad's card › Report lost or stolen", 'What happens (blocked, balance and pending load move, $5.00 fee); Cancel or confirm');
    const beforeCancel = JSON.stringify(await snapshot());
    await click(page.locator('.confirm-panel a', {hasText: 'Cancel'}));
    record('Cancel returns to the card with byte-identical state', new URL(page.url()).pathname === '/account/cards/cd-lee' && JSON.stringify(await snapshot()) === beforeCancel);
    await click(page.locator('.action-tile', {hasText: 'Report lost'}));
    await click(page.locator('[data-action=report-lost]'));
    const data = await snapshot();
    record('Reporting the card lost issues cd-lee~r1, moves the pending load and opens the replacement', data.cards.some(c => c.card_id === 'cd-lee~r1') && data.ledger.find(e => e.entry_id === load.entry_id).card_id === 'cd-lee~r1'
      && new URL(page.url()).pathname === '/account/cards/cd-lee~r1' && (await text('.notice')).includes('Replacement for'));
    await step('G5-2-replacement', 'G5 Lost card', 'Click "Report lost and get a replacement"', 'The replacement card: "Replacement for Dad\'s card (Lee)", its balance and the $20.00 pending load', {mcp: `cards cd-lee~r1; ledger ${load.entry_id} → cd-lee~r1`});
    await page.screenshot({path: path.join(out, 'hopline-cards.png'), fullPage: true});
    await open('/account/cards/cd-lee');
    record('The lost card shows it is blocked and links to its replacement', (await text('.notice.warn')).includes('Reported lost') && await page.locator('.card-actions a').count() === 1);
    await open('/account/cards/cd-lee/add-value');
    record('A blocked card offers no changes', (await text('.account-main')).includes('can no longer be changed'));

    // G6. Autoreload on Dana's card.
    await open('/account/cards/cd-dana/autoreload');
    await step('G6-1-autoreload-form', 'G6 Autoreload', "Dana's card › Autoreload", 'Autoreload off; the rule fields are disabled until "On" is chosen');
    await page.locator('.seg', {hasText: 'On'}).click();
    await page.selectOption('[data-field=threshold_cents]', '500'); await page.selectOption('[data-field=amount_cents]', '2000');
    await click(page.locator('.task-form button[type=submit]'));
    const rule = (await snapshot()).cards.find(c => c.card_id === 'cd-dana').autoreload;
    record('Turning autoreload on saves the rule and the card says so', rule && rule.threshold_cents === 500 && rule.amount_cents === 2000 && (await text('.card-grid')).includes('When the balance falls below $5.00, add $20.00'));
    await step('G6-2-autoreload-on', 'G6 Autoreload', 'Choose On, below $5.00 add $20.00, save', 'Back on the card: "When the balance falls below $5.00, add $20.00 with …"', {mcp: 'cards cd-dana autoreload {threshold_cents: 500, amount_cents: 2000}'});

    // A reduced-fare application on the replacement card, and the activity filter.
    await open('/account/cards/cd-lee~r1/reduced-fare');
    await page.selectOption('[data-field=program]', 'senior');
    await click(page.locator('.task-form button[type=submit]'));
    record('A reduced-fare application is submitted and shown on the card', (await snapshot()).applications.some(a => a.card_id === 'cd-lee~r1' && a.program === 'senior' && a.status === 'submitted')
      && (await text('.card-grid')).includes('awaiting a decision'));
    await open('/account/cards/cd-dana/history');
    await page.selectOption('[data-field=days]', '90');
    await click(page.locator('.inline-form button[type=submit]'));
    record('Card activity filters by period through the address', page.url().endsWith('/history?days=90') && await page.locator('.activity tbody tr').count() > 10);

    // G7. Save a place and a regular trip; Escape in the remove dialog changes nothing; confirming removes.
    await open('/account/trips');
    await click(page.locator('a', {hasText: 'Add a place'}));
    await page.fill('[data-field=label]', 'Library'); await page.selectOption('[data-field=place_ref]', 'pl-library');
    record('Nothing is saved before the form is submitted', !(await snapshot()).saved.some(x => x.label === 'Library'));
    await step('G7-1-save-place-form', 'G7 Save a place', 'Saved trips › Add a place: name Library, place Central Library', 'The form; nothing saved yet');
    await click(page.locator('.task-form button[type=submit]'));
    const lib = (await snapshot()).saved.find(x => x.label === 'Library');
    record('Saving a place commits and it is listed', lib && lib.place_ref === 'pl-library' && (await text('.place-list')).includes('Library'));
    await step('G7-2-saved', 'G7 Save a place', 'Save', '"Library" listed under Saved places', {mcp: `saved ${lib.saved_id}: Library / pl-library`});
    await open('/account/trips/new?kind=commute');
    await page.fill('[data-field=label]', 'Library mornings'); await page.selectOption('[data-field=from]', 'sv-1'); await page.selectOption('[data-field=to]', lib.saved_id);
    await page.locator('.day', {hasText: 'Mon'}).click(); // weekdays are preselected; this leaves Tue–Fri
    await click(page.locator('.task-form button[type=submit]'));
    const commute = (await snapshot()).saved.find(x => x.label === 'Library mornings');
    record('A regular trip is saved with its days and window', commute && commute.window.days.join() === '2,3,4,5' && commute.window.start === '08:00');
    await page.locator(`[data-saved=${lib.saved_id}] button`, {hasText: 'Remove'}).click();
    await page.locator('dialog.confirm[open]').waitFor(); await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('dialog.confirm').open);
    record('Escape in the remove dialog changes nothing', (await snapshot()).saved.some(x => x.saved_id === lib.saved_id));
    await page.locator(`[data-saved=${commute.saved_id}] button`, {hasText: 'Remove'}).click();
    await click(page.locator('dialog.confirm [data-confirm=yes]'));
    record('Confirming Remove deletes the regular trip', !(await snapshot()).saved.some(x => x.saved_id === commute.saved_id) && (await text('#status')).includes('removed'));

    // G8. Alert subscriptions: pause, a stale second tab, edit, create from a station page and the form, delete.
    const second = watch(await context.newPage());
    await open('/account/alerts', second);
    await click(page.locator('.site-header nav a', {hasText: 'My Hopline'}));
    await click(page.locator('.side-link', {hasText: 'Alert subscriptions'}));
    record('The route subscription starts active', (await snapshot()).subscriptions.find(x => x.subscription_id === 'sub-1').status === 'active');
    await step('G8-1-subscriptions', 'G8 Subscriptions', 'My Hopline › Alert subscriptions', 'One card per alert with how and when it is sent; Edit, Pause and Delete on each');
    await click(page.locator('[data-subscription=sub-1] button', {hasText: 'Pause'}));
    record('Pausing commits a revision and the card offers Resume', (await snapshot()).subscriptions.find(x => x.subscription_id === 'sub-1').status === 'paused'
      && await page.locator('[data-subscription=sub-1] button', {hasText: 'Resume'}).count() === 1);
    await step('G8-2-paused', 'G8 Subscriptions', 'Click "Pause" on Bus 40', 'Paused badge; the button becomes "Resume"; "Alerts paused" in the status line', {mcp: 'subscriptions sub-1 status paused'});
    const revisions = JSON.stringify((await snapshot()).subscriptions.find(x => x.subscription_id === 'sub-1'));
    await second.locator('[data-subscription=sub-1] button', {hasText: 'Pause'}).click();
    await second.locator('[data-subscription=sub-1] .form-error:not([hidden])').waitFor();
    record('A stale second tab is refused with "This record changed" and has no effect',
      (await second.locator('#status[data-error=true]').innerText()).includes('This record changed') && JSON.stringify((await snapshot()).subscriptions.find(x => x.subscription_id === 'sub-1')) === revisions);
    await step('G8-3-stale-tab', 'G8 Subscriptions', 'A second tab opened before the pause clicks its stale "Pause"', 'Refused: "This record changed since this page was loaded…"; no second revision', {target: second, full: false, mcp: 'stale_version; sub-1 unchanged'});
    await second.close();
    await click(page.locator('[data-subscription=sub-1] a', {hasText: 'Edit'}));
    await page.selectOption('[data-field=delay_threshold_min]', '15');
    await click(page.locator('.task-form button[type=submit]'));
    record('Editing a subscription saves its new threshold', (await snapshot()).subscriptions.find(x => x.subscription_id === 'sub-1').delay_threshold_min === 15 && (await text('[data-subscription=sub-1]')).includes('Delays of 15 min'));
    await open('/stops/st-westgate');
    await click(page.locator('.station-sub button', {hasText: 'Get alerts for this station'}));
    const created = (await snapshot()).subscriptions.find(x => x.target.kind === 'stop' && x.target.id === 'st-westgate');
    record('"Get alerts for this station" creates a subscription and the page links to it', created && (await text('.station-sub')).includes('You get alerts for this'));
    await open('/account/alerts/new?kind=card');
    await page.selectOption('[data-field=low_balance_cents]', '1000');
    await click(page.locator('.task-form button[type=submit]'));
    record('Creating a card-balance alert from the form commits', (await snapshot()).subscriptions.some(x => x.target.kind === 'card' && x.low_balance_cents === 1000 && x.status === 'active'));
    await open('/account/alerts');
    await page.locator(`[data-subscription=${created.subscription_id}] button`, {hasText: 'Delete'}).click();
    await click(page.locator('dialog.confirm [data-confirm=yes]'));
    record('Deleting a subscription after confirming removes it from the list', (await snapshot()).subscriptions.find(x => x.subscription_id === created.subscription_id).status === 'deleted'
      && await page.locator(`[data-subscription=${created.subscription_id}]`).count() === 0);

    // The line page and the line alerts.
    await open('/schedules');
    await click(page.locator('.line-tile', {hasText: 'Blue Line'}));
    record('The Blue Line page lists its stations toward Airport', (await text('.direction-box')).includes('Airport') && await page.locator('.diagram-stop').count() === 4);
    await page.locator('.diagram-stop', {hasText: 'Harbor Square'}).locator('button', {hasText: 'View departures'}).click();
    await page.locator('.departures-box .times li').first().waitFor();
    record('"View departures" lists the next trains at a station', await page.locator('.departures-box .times li').count() >= 1);
    await page.fill('[data-field=station-search]', 'mill');
    record('The station search filters the line diagram', await page.locator('.diagram-stop:visible').count() === 1);
    await click(page.locator('.direction-box a', {hasText: 'Change direction'}));
    record('Change direction shows the stations toward Central', (await text('.direction-box')).includes('Central') && page.url().endsWith('?dir=sb'));
    await page.locator('summary', {hasText: 'Fares'}).click();
    record('The Fares section opens', await page.locator('details', {has: page.locator('summary', {hasText: 'Fares'})}).getAttribute('open') !== null);
    await click(page.locator('.band-tab', {hasText: 'Alerts'}));
    record('The line alerts tab lists the EL-12 outage under Elevator & Escalator', (await text('#access')).includes('Central Elevator Closure'));
    await page.locator('.jump-link', {hasText: 'Elevator'}).click();
    record('"Jump to" moves to its section without leaving the page', page.url().endsWith('/schedules/rt-blue/alerts#access') && (await h1()) === 'Blue Line');
    await applyEvent({event_id: 'ev-gui-alert', at: '2026-11-16T06:45:00-05:00', operation: 'service.alert_published', payload: {alert_id: 'al-gui-1', version: 1, msg_type: 'alert', cause: 'construction', effect: 'no_service',
      informed: {route_ids: ['rt-blue'], stop_ids: ['st-airport']}, active_periods: [{start: '2026-11-21T05:00:00-05:00', end: '2026-11-22T23:59:00-05:00'}],
      header: 'Blue Line: no trains between Harbor Square and Ashford Airport, Sat Nov 21 – Sun Nov 22', description: 'Accessible shuttle buses replace trains.'}});
    await click(page.locator('#refresh'));
    await page.locator('[data-alert=al-gui-1] .alert-toggle').click();
    await page.locator('[data-alert=al-gui-1] .versions li').waitFor();
    const alertText = (await text('[data-alert=al-gui-1]')).toLowerCase();
    record('A published alert appears after Refresh and its details come from hopline.alerts.get', alertText.includes('accessible shuttle buses') && alertText.includes('upcoming'));
    await step('L1-line-alerts', 'Line alerts', 'Infra publishes a Blue Line alert; Blue Line › Alerts › Refresh; open its details', 'Service: the upcoming alert with its versions; Elevator & Escalator: EL-12', {mcp: 'env.apply_event service.alert_published; hopline.alerts.get'});

    // Home tabs, the home trip planner and the header search.
    await open('/');
    await click(page.locator('.hero-tab', {hasText: 'Alerts'}));
    record('The home Alerts tab counts alerts by mode', page.url().endsWith('/?tab=alerts') && (await text('.hero-body')).includes('Subway (1)'));
    await click(page.locator('.hero-tab', {hasText: 'Trip Planner'}));
    await page.fill('.mini-planner [data-field=from]', 'Harbor Square'); await page.fill('.mini-planner [data-field=to]', 'Westgate Clinic');
    await click(page.locator('.mini-planner button[type=submit]'));
    record('The home trip planner opens the Trip Planner with that trip', new URL(page.url()).pathname === '/trip-planner' && (await text('.results-title')).includes('Westgate Clinic'));
    await page.fill('.header-search input', 'Elm');
    await click(page.locator('.header-search button'));
    record('The header search lists matching stops and places', (await text('.page')).includes('Elm & 3rd') && page.url().endsWith('/search?q=Elm'));
    await click(page.locator('.route-row', {hasText: 'Elm & 4th'}));
    record('A search result opens its stop page', (await h1()) === 'Elm & 4th');

    // R. An independent Agent write appears after Refresh; a reload keeps every write.
    await open('/account/trips');
    const agent = new Client('hopline', 'agent', host.run, path.join(dir, 'state'), 'web-agent', {registry: host.registry}); await agent.initialize();
    try {
      const v = (await infra.call('env.snapshot')).version;
      const added = await agent.call('hopline.saved.add', {kind: 'place', label: 'Seaport (added by the Agent)', place_ref: 'pl-seaport', request_id: 'agent-save-1', expected_version: v});
      record('The Agent MCP write commits', added.status === 'committed');
    } finally { await agent.close(); }
    record('Before Refresh the page still shows its last read', !(await text('.place-list')).includes('added by the Agent'));
    await click(page.locator('#refresh'));
    record('After Refresh the Agent write is listed', (await text('.place-list')).includes('added by the Agent'));
    await step('R1-agent-write-refresh', 'Reload and independent update', 'The Agent calls hopline.saved.add over MCP; click Refresh', 'The Agent\'s place appears next to "Library"', {mcp: 'agent hopline.saved.add → committed'});
    await open('/account/alerts');
    await settled(() => page.reload());
    const sub1 = (await text('[data-subscription=sub-1]')).toLowerCase();
    record('After a reload the pause and the edit persist', sub1.includes('paused') && sub1.includes('15 min'));
    await step('R2-reload', 'Reload and independent update', 'Reload My alerts', 'Bus 40 still paused, delays of 15 min', {mcp: 'subscriptions sub-1 paused, delay_threshold_min 15'});

    // Every page: a direct visit and a reload return the same page; every link opens a page; every button has a
    // click handler or submits a form that has one; back and forward return the same pages.
    const cdp = await context.newCDPSession(page);
    const deadButtons = async () => {
      const {result} = await cdp.send('Runtime.evaluate', {expression: '[...document.querySelectorAll("button")]', objectGroup: 'sweep'});
      const {result: props} = await cdp.send('Runtime.getProperties', {objectId: result.objectId, ownProperties: true});
      const dead = [];
      for (const p of props.filter(x => /^\d+$/.test(x.name))) {
        const id = p.value.objectId;
        if ((await cdp.send('DOMDebugger.getEventListeners', {objectId: id})).listeners.some(l => l.type === 'click')) continue;
        const b = (await cdp.send('Runtime.callFunctionOn', {objectId: id, returnByValue: true,
          functionDeclaration: 'function(){return {type: this.type, text: this.textContent.trim(), disabled: this.disabled, form: !!this.form, get: !!(this.form && this.form.dataset.get)}}'})).result.value;
        if (b.disabled || (b.type === 'submit' && b.get)) continue; // a disabled control, or a GET form the document's submit listener handles
        if (b.type === 'submit' && b.form) {
          const f = (await cdp.send('Runtime.callFunctionOn', {objectId: id, functionDeclaration: 'function(){return this.form}', objectGroup: 'sweep'})).result;
          if ((await cdp.send('DOMDebugger.getEventListeners', {objectId: f.objectId})).listeners.some(l => l.type === 'submit')) continue;
        }
        dead.push(b.text || '(no text)');
      }
      await cdp.send('Runtime.releaseObjectGroup', {objectGroup: 'sweep'});
      return dead;
    };
    const links = new Set(), dead = [], unstable = [];
    let buttons = 0, images = 0; const badImages = [];
    for (const p of PAGES) {
      await open(p);
      const title = await page.title(), heading = await h1();
      if (/Page not found|Not available/.test(title)) unstable.push(p + ' did not open');
      await settled(() => page.reload());
      if (await page.title() !== title || await h1() !== heading) unstable.push(p + ' changed on reload');
      for (const href of await page.locator('a[href^="/"]').evaluateAll(as => as.map(a => a.getAttribute('href')))) links.add(href.split('#')[0] || '/');
      buttons += await page.locator('button').count();
      // every picture on the page loads (the photographs and drawings are App files)
      for (const src of await page.evaluate(async () => { await Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
        return [...document.images].filter(i => !i.naturalWidth).map(i => i.getAttribute('src')); })) badImages.push(`${p}: ${src}`);
      images += await page.locator('img').count();
      for (const b of await deadButtons()) dead.push(`${p}: ${b}`);
    }
    record(`Every page (${PAGES.length}) opens directly and is the same after a reload`, unstable.length === 0 || console.error(unstable));
    record(`No button on those pages (${buttons}) lacks a handler`, dead.length === 0 || console.error(dead));
    record(`Every picture on those pages (${images}) loads`, badImages.length === 0 || console.error(badImages));
    const broken = [];
    for (const href of links) { await open(href); if (/Page not found|Not available/.test(await page.title())) broken.push(href); }
    record(`Every link on those pages (${links.size}) opens a page`, broken.length === 0 || console.error(broken));
    await open('/stops/st-central');
    await click(page.locator('.site-header nav a', {hasText: 'Fares'}));
    await click(page.locator('.side-link, .site-header nav a', {hasText: 'My Hopline'}));
    await settled(() => page.goBack()); const b1 = await h1();
    await settled(() => page.goBack()); const b2 = await h1();
    await settled(() => page.goForward()); const f1 = await h1();
    record('Back and forward return the same pages', b1 === 'Fares' && b2 === 'Central' && f1 === 'Fares');
    await open('/');
    await click(page.locator('.site-footer a', {hasText: 'Photo credits'}));
    record('The footer links to the photo credits, which name each photo\'s author, licence and source', (await h1()) === 'Photo credits' && await page.locator('.credit').count() === 6
      && await page.locator('.credit a[href*="creativecommons.org"]').count() === 6 && await page.locator('.credit a[href^="https://commons.wikimedia.org/"]').count() === 6);
    record('The footer has no note about the service being synthetic', !(await text('.site-footer')).includes('synthetic'));
    await open('/no-such-page');
    record('An unknown address shows "Page not found" with a way home', (await h1()) === 'Page not found' && await page.locator('main a[href="/"]').count() === 1);

    record('No script ran from App text', !(await page.evaluate(() => window.injected)));
    await page.setViewportSize({width: 390, height: 844});
    for (const p of ['/', '/trip-planner?from=pl-elm-3rd&to=pl-harbor-sq&when=leave&date=2026-11-16&time=07:20&access=1', '/stops/st-central', '/schedules/rt-blue/line', '/alerts/access', '/account/cards/cd-dana', '/account/alerts']) {
      await open(p);
      record(`Narrow layout has no horizontal overflow: ${p}`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    }
    await open('/');
    await page.screenshot({path: path.join(out, 'hopline-mobile.png'), fullPage: true});
    await step('M1-mobile', 'Narrow layout', 'Resize to 390 × 844; open Home', 'Header, tabs and tiles stack; no horizontal scroll');
    await page.setViewportSize(VIEWPORT);
    record('No console errors or warnings, uncaught errors or failed requests in any tab', problems.length === 0 || console.error(problems));
    if (evidence) {
      const {execSync} = require('node:child_process');
      const rev = (() => { try { return execSync('git rev-parse HEAD', {cwd: pkg, encoding: 'utf8'}).trim(); } catch { return null; } })();
      const dirty = (() => { try { return execSync("git status --porcelain -- . ':(exclude)evidence'", {cwd: pkg, encoding: 'utf8'}).trim() !== ''; } catch { return null; } })();
      fs.writeFileSync(path.join(evidence, 'manifest.json'), JSON.stringify({
        test: 'apps/hopline/tests/gui.browser.cjs', commit: rev, worktree_modified: dirty, browser: 'Chromium ' + browser.version() + ' (Playwright, headless)',
        viewport: VIEWPORT, narrow_viewport: {width: 390, height: 844}, time_zone: 'America/New_York', host: 'runtime/web/server.cjs', run: host.run, profile: 'sandbox',
        account: 'hopline-dana (fixtures/minimal.json, synthetic)', virtual_time: require('../fixtures/clock.json').initial_time,
        generated_at: new Date().toISOString(), checks: checks.length, pages_swept: PAGES.length, buttons_checked: buttons, images_checked: images, links_checked: links.size, steps}, null, 2) + '\n');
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
  main({evidence}).then(r => { console.log(JSON.stringify(r, null, 2)); console.log(`PASS: Hopline web pages, ${r.checks.length} checks.`); process.exit(0); })
  .catch(e => { console.error(e); process.exit(1); });
}
