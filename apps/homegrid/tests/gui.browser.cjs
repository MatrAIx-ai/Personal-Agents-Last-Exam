'use strict';
// Browser acceptance for the Homegrid account portal through the shared Web Host (needs the full checkout
// and Playwright: `npm ci && npx playwright install chromium` at the repository root):
//   node apps/homegrid/tests/gui.browser.cjs [screenshot directory]
// It drives the real page workflow by workflow, checks every effect in MCP state through an Infra snapshot,
// and writes an ordered screenshot per step (default .artifacts/web/homegrid/; evidence/README.md indexes them).
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE runtime checkout'); process.exit(0); } root = up; }
let chromium;
try { ({chromium} = require(require.resolve('playwright', {paths: [root]}))); } catch { console.log('SKIP: Playwright is not installed (npm ci && npx playwright install chromium)'); process.exit(0); }
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.argv[2] || path.join(root, '.artifacts/web/homegrid'));

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'homegrid-web-')), checks = [], shots = [];
  const record = (name, ok = true) => { assert.ok(ok, name); checks.push(name); };
  fs.cpSync(pkg, path.join(dir, 'pkg/homegrid'), {recursive: true});
  const registry = path.join(dir, 'pkg/registry.json');
  fs.writeFileSync(registry, JSON.stringify({schema_version: 1, apps: [{app_id: 'homegrid', version: '1.0.0', path: 'homegrid'}], initial_time: require('../fixtures/clock.json').initial_time}));
  fs.mkdirSync(out, {recursive: true});
  let host, infra, browser;
  try {
    host = await start({app: 'homegrid', registry, stateDir: path.join(dir, 'state'), run: 'web-homegrid', profile: 'sandbox'});
    infra = new Client('homegrid', 'infra', host.run, path.join(dir, 'state'), 'web-inspector', {registry: host.registry}); await infra.initialize();
    const snap = async () => (await infra.call('env.snapshot')), snapshot = async () => (await snap()).snapshot.data;
    // An independent update through Infra, as a scenario event would arrive while the page is open.
    const event = async (operation, payload, at) => { const s = await snap(); const r = await infra.call('env.apply_event', {expected_version: s.version,
      event: {event_id: 'web-' + operation + '-' + s.version.revision, at: at || s.snapshot.virtual_now, operation, payload}}); assert.equal(r.status, 'committed', JSON.stringify(r)); };
    browser = await chromium.launch({headless: true});
    const page = await (await browser.newContext({viewport: {width: 1280, height: 900}})).newPage();
    page.setDefaultTimeout(10000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const busy = () => page.locator('#app[aria-busy=false]').waitFor();
    const nav = async text => { await page.locator('nav button', {hasText: text}).click(); await busy(); };
    const shot = async (workflow, step, caption) => { const file = `${workflow}-${String(shots.filter(s => s.workflow === workflow).length + 1).padStart(2, '0')}-${step}.png`;
      await page.screenshot({path: path.join(out, file), fullPage: true}); shots.push({workflow, file, caption}); };
    // Page messages are numbered: mark() before an action, flash() waits for a newer message and reads it.
    let seen = 0;
    const mark = async () => { seen = await page.evaluate(() => Number(document.body.dataset.messages || 0)); };
    const flash = async () => { await page.waitForFunction(n => Number(document.body.dataset.messages || 0) > n, seen); await busy(); return page.locator('.hg-flash').first().innerText(); };
    const reload = async () => { await page.reload(); await busy(); await page.locator('.hg-page').first().waitFor(); };
    await page.goto(host.accessUrl); await busy(); await page.locator('.hg-page').first().waitFor();
    record('The Host serves the App-owned page');
    const tools = JSON.parse(fs.readFileSync(path.join(pkg, 'tools.json'))), controller = fs.readFileSync(path.join(pkg, 'gui/src/app.js'), 'utf8');
    record('The controller covers every declared business tool', tools.every(t => controller.includes("'" + t.name + "'")));
    record('Business discovery has no management tools', (await host.client.request('tools/list')).result.tools.every(t => !t.name.startsWith('env.')));

    // 1. Overview: opens on the amount due, alerts and services.
    record('The overview opens on the amount due', (await page.locator('[data-amount-due]').innerText()) === '$0.00');
    record('The overview shows a year of electricity use beside the year before', await page.locator('.hg-mini .hg-month').count() === 12);
    await shot('overview', 'start', 'Overview as of Tue Dec 8, 2026: nothing due, last payment, usage snapshot, services');

    // 2. Bills and payments: history newest first, a statement, a payment, an invalid amount, a stale write.
    await nav('Billing');
    const firstRow = await page.locator('.hg-table tbody tr').first().innerText();
    record('Billing history lists the newest statement first', firstRow.includes('Nov 30, 2026') && firstRow.includes('$191.30'));
    record('Billing history shows 12 statements until asked for all', await page.locator('[data-bill]').count() === 12);
    await shot('billing', 'history', 'Billing & payments: amount due, latest bill, history newest first, payment activity');
    await page.locator('[data-more=bills]').click(); await busy();
    record('Show all lists every statement since January 2025', await page.locator('[data-bill]').count() === 23);
    await page.locator('[data-bill=bl-maple-2611]').click(); await busy(); await page.locator('[data-statement-due]').waitFor();
    record('A statement shows its charges by service and usage beside the year before', await page.locator('.hg-page', {hasText: 'Electricity · 463 kWh'}).count() === 1 && await page.locator('.hg-page', {hasText: 'a year earlier'}).count() === 1);
    await shot('billing', 'statement', 'Statement for Nov 1 – Nov 30, 2026 (homegrid.bills.get): account summary, usage, charges');
    await page.locator('button', {hasText: '← Billing history'}).click(); await busy();
    await page.locator('button', {hasText: 'Pay bill'}).first().click(); await busy();
    await mark(); await page.locator('[data-pay=amount]').fill('0'); await page.locator('[data-pay=submit]').click(); await busy();
    record('An invalid amount is refused on the page and nothing is written', (await flash()).includes('greater than $0.00') && (await snapshot()).payments.length === 23);
    await shot('billing', 'invalid', 'Invalid: a $0.00 payment is refused before anything is sent');
    await page.locator('button', {hasText: 'Pay bill'}).first().click(); await busy();
    await page.locator('[data-pay=amount]').fill('25.00'); await page.locator('[data-pay=method]').selectOption('pm-checking');
    await shot('billing', 'pay-form', 'Make a payment: amount in dollars, method chosen by name');
    // Stale: an Infra event lands after the page loaded, so the page's version is old.
    await event('grid.outage_updated', {outage_id: 'out-web-1', service: 'internet', status: 'started', areas: ['ar-linden']});
    await mark(); await page.locator('[data-pay=submit]').click(); await busy();
    record('A payment sent with a version from before an event is refused as stale', (await flash()).includes('changed since the page loaded') && (await snapshot()).payments.length === 23);
    await shot('billing', 'stale', 'Stale: the account changed after the page loaded; the payment is refused, nothing is written');
    await page.locator('.toolbar button', {hasText: 'Refresh'}).click(); await busy();
    await page.locator('button', {hasText: 'Pay bill'}).first().click(); await busy();
    await page.locator('[data-pay=amount]').fill('25.00'); await mark(); await page.locator('[data-pay=method]').selectOption('pm-checking'); await page.locator('[data-pay=submit]').click(); await busy();
    const pay = (await snapshot()).payments.at(-1);
    record('After a refresh the payment commits as pending from the chosen method', pay.amount_cents === 2500 && pay.payment_method_id === 'pm-checking' && pay.status === 'pending' && (await flash()).includes('$25.00'));
    await shot('billing', 'paid', 'Payment received: $25.00 from Checking ••6789, pending until it settles');
    await reload(); await nav('Billing');
    record('After a reload the payment is listed as pending', (await page.locator('.hg-table').last().locator('tbody tr').first().innerText()).includes('Pending'));

    // 3. Usage: a year or two of months beside the same month a year earlier, usage or cost.
    await nav('Usage');
    record('Usage shows 12 months of electricity with the year before', await page.locator('.hg-chart .hg-month').count() === 12 && (await page.locator('[data-usage-summary]').innerText()).includes('November 2025'));
    await shot('usage', 'electricity', 'Usage: electricity, 12 months, each month beside the same month a year earlier');
    await page.locator('.hg-tabs button', {hasText: 'Water'}).click(); await busy();
    await page.locator('.hg-tabs button', {hasText: '24 months'}).click(); await busy();
    record('Water over 24 months reads from January 2025', await page.locator('.hg-chart .hg-month').count() === 23 && await page.locator('.hg-table', {hasText: 'January 2025'}).count() === 1);
    await shot('usage', 'water-24', 'Usage: water over 24 months, summer peaks visible');

    // 4. Moving: preview with lead times, gap and overlap; an invalid date; place; book a window.
    await nav('Services');
    await shot('moving', 'start', 'Services & moving: services at 22 Maple St with their actions');
    await page.locator('[data-action=wizard]').click(); await busy();
    await page.locator('[data-wizard=address-query]').fill('Linden'); await page.locator('[data-wizard=search]').click(); await busy();
    await page.locator('[data-wizard=to]').selectOption('pr-linden-14');
    await page.locator('[data-wizard=stop_date]').fill('2026-12-09'); await page.locator('[data-wizard=start_date]').fill('2026-12-09');
    await mark(); await page.locator('[data-wizard=review]').click(); await busy();
    record('A move inside the lead time is refused with the earliest date', (await flash()).includes('2026-12-10') && !(await page.locator('[data-preview]').count()));
    await shot('moving', 'invalid', 'Invalid: a stop on Wed Dec 9 is inside the 2-business-day lead time; the earliest is Dec 10');
    await page.locator('[data-wizard=stop_date]').fill('2026-12-11'); await page.locator('[data-wizard=start_date]').fill('2026-12-11');
    await page.locator('[data-wizard=review]').click(); await busy(); await page.locator('[data-preview]').waitFor();
    const review = await page.locator('[data-preview]').innerText();
    record('The review shows the gap, the overlap and the earliest installation window', review.includes('3 days without service') && review.includes('both addresses for 1 day') && review.includes('Tue, Dec 15, 2026, 8 AM – 12 PM'));
    await shot('moving', 'review', 'Review your order: six parts, internet gap 3 days, overlap 1 day, earliest window Tue Dec 15 8–12');
    await mark(); await page.locator('[data-wizard=place]').click(); await flash();
    record('Placing the order creates the six orders of one move', (await snapshot()).orders.filter(o => o.transfer_id).length === 6);
    await shot('moving', 'placed', 'Order placed: open orders listed, internet needs a window');
    await page.locator('[data-order=or-pr-linden-14-internet-1] [data-action=book]').click(); await busy(); await page.locator('[data-picker]').waitFor();
    record('Full windows cannot be chosen and none is offered inside the lead time', await page.locator('[data-slot="2026-12-11 08-12"]').isDisabled() && await page.locator('[data-slot="2026-12-14 16-20"]').isDisabled() &&
      await page.locator('[data-slot^="2026-12-10"]').count() === 0);
    await shot('moving', 'windows', 'Choose a window (homegrid.appointments.slots): Fri, Sat and Mon full, first free Tue Dec 15');
    await mark(); await page.locator('[data-slot="2026-12-15 08-12"]').click(); await flash();
    record('Booking a window commits the appointment', (await snapshot()).appointments.some(a => a.date === '2026-12-15' && a.slot === '08-12' && a.status === 'booked'));
    await shot('moving', 'booked', 'Installation booked for Tue Dec 15, 8 AM – 12 PM');
    await reload(); await nav('Overview');
    record('After a reload the overview shows the booked installation', await page.locator('.hg-alert', {hasText: 'Internet installation Tue, Dec 15, 2026'}).count() === 1);
    await shot('moving', 'overview-after', 'Overview after the move is placed: installation alert and open orders');
    await nav('Services');
    await mark(); await page.locator('[data-service=sv-pr-maple-22-internet] [data-action=test]').click(); await flash();
    record('A connection test from a service card commits its result', (await snapshot()).services.find(s => s.service_id === 'sv-pr-maple-22-internet').last_test.result === 'pass');

    // 5. Outages: report with no known outage, then the outage arrives and the report links to it.
    await nav('Outages');
    await page.locator('[data-report=premise]').selectOption('pr-maple-22'); await page.locator('[data-report=service]').selectOption('electricity');
    await page.locator('[data-report=note]').fill('Lights flickering, then out'); await mark(); await page.locator('[data-report=submit]').click(); await busy();
    const rep = (await snapshot()).reports.at(-1);
    record('A report with no known outage is investigating', rep.status === 'investigating' && (await flash()).includes('investigating'));
    await shot('outages', 'reported', 'Report an outage: no known outage yet, the report is investigating');
    await event('grid.outage_updated', {outage_id: 'out-web-2', service: 'electricity', status: 'started', premise_ids: ['pr-maple-22'], etr: '2026-12-08T15:00:00-05:00', cause: 'transformer failure'});
    await page.locator('.toolbar button', {hasText: 'Refresh'}).click(); await busy();
    record('After the outage is announced the page shows it and the report is linked', await page.locator('[data-alert=out-web-2]').count() === 1 && (await snapshot()).reports.at(-1).outage_id === 'out-web-2');
    await shot('outages', 'current', 'The outage is announced: current outage with its estimate; the report is linked');
    // App text is rendered as text, never as HTML.
    await event('water.advisory_published', {advisory_id: 'adv-web', version: 1, msg_type: 'issue', kind: 'boil_water', areas: ['ar-maple'], effective_from: '2026-12-08T10:00:00-05:00',
      instructions: 'Boil water. <img src=x onerror="window.injected=1">'});
    await page.locator('.toolbar button', {hasText: 'Refresh'}).click(); await busy();
    record('Advisory text is shown as text and runs no script', !(await page.evaluate(() => window.injected)) && (await page.locator('[data-alert=adv-web]').innerText()).includes('<img'));
    await shot('outages', 'advisory', 'A boil-water advisory in effect, shown on Outages & alerts');

    // 6. Notices: unread first, mark as read.
    await nav('Notices');
    const unread = (await snapshot()).notifications.filter(n => !n.acknowledged_at).length;
    record('Notices open on the unread filter with the newest unread notice', (await page.locator('[data-filter=unread]').innerText()).includes(`(${unread})`) && await page.locator('[data-action=acknowledge]').count() === 1);
    await shot('notices', 'unread', 'Notices: unread first, newest open');
    await mark(); await page.locator('[data-action=acknowledge]').click(); await flash();
    record('Marking a notice read commits and lowers the unread count', (await snapshot()).notifications.filter(n => !n.acknowledged_at).length === unread - 1);
    await page.locator('[data-filter=billing]').click(); await busy();
    record('The billing filter lists only billing notices', (await page.locator('#records .record').allInnerTexts()).every(t => t.includes('Billing')));
    await shot('notices', 'billing', 'Notices filtered to billing');

    // 7. Settings: autopay and notification settings (only the changed fields are sent).
    await nav('Account');
    await page.locator('[data-autopay=method]').selectOption('pm-checking'); await mark(); await page.locator('[data-autopay=on]').click(); await flash();
    record('Turning on autopay commits the chosen method', (await snapshot()).autopay.payment_method_id === 'pm-checking');
    await page.locator('[data-pref="quiet.start"]').fill('21:30'); await page.locator('[data-pref="outage.delivery"]').selectOption('in_app'); await mark(); await page.locator('[data-pref=save]').click(); await flash();
    const prefs = (await snapshot()).preferences;
    record('Saving notification settings changes only what was edited', prefs.quiet_hours.start === '21:30' && prefs.quiet_hours.end === '07:00' && prefs.types.outage.delivery === 'in_app' && prefs.types.order.delivery === 'mail');
    await shot('settings', 'saved', 'Account & settings: autopay on with Checking, quiet hours from 9:30 PM, outage notices in the account only');

    // Narrow layout.
    await page.setViewportSize({width: 390, height: 844}); await reload();
    record('Narrow layout has no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('mobile', 'overview', 'Overview at 390 px');
    await nav('Billing');
    record('Narrow billing page has no horizontal overflow', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('mobile', 'billing', 'Billing at 390 px');
    record('No JavaScript errors', errors.length === 0);
    // The ordered sequence beside the screenshots, for the evidence index.
    const sequence = {app: 'homegrid', host: 'runtime/web/server.cjs', browser: 'Chromium ' + browser.version(), viewport: '1280x900 (mobile steps 390x844), full page',
      account: 'homegrid-sam (fixtures/minimal.json), sandbox profile', virtual_now: require('../fixtures/clock.json').initial_time, checks, steps: shots};
    fs.writeFileSync(path.join(out, 'sequence.json'), JSON.stringify(sequence, null, 2) + '\n');
    return {checks, screenshots: shots.map(s => ({...s, file: path.relative(root, path.join(out, s.file))}))};
  } finally {
    await browser?.close(); await infra?.close(); await host?.close?.();
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

module.exports = {main};
if (require.main === module) main().then(r => { console.log(JSON.stringify(r, null, 2)); console.log(`PASS: Homegrid web page, ${r.checks.length} checks.`); process.exit(0); })
  .catch(e => { console.error(e); process.exit(1); });
