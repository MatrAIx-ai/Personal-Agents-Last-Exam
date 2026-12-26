'use strict';
// Browser acceptance for the Homegrid web site through the shared Web Host (needs the full checkout and
// Playwright: `npm ci && npx playwright install chromium` at the repository root):
//   node apps/homegrid/tests/gui.browser.cjs [screenshot directory]
// It drives every page and control in Chromium, checks every write in MCP state through an Infra snapshot,
// follows every link on every page, checks reload, Back/Forward and direct links, and fails on any console error.
// It writes an ordered screenshot per step (default .artifacts/web/homegrid/; evidence/README.md indexes them).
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
  fs.cpSync(pkg, path.join(dir, 'pkg/homegrid'), {recursive: true, filter: src => !src.includes(`${path.sep}evidence${path.sep}`)});
  const registry = path.join(dir, 'pkg/registry.json');
  fs.writeFileSync(registry, JSON.stringify({schema_version: 1, apps: [{app_id: 'homegrid', version: '1.0.0', path: 'homegrid'}], initial_time: require('../fixtures/clock.json').initial_time}));
  fs.mkdirSync(out, {recursive: true});
  for (const f of fs.readdirSync(out)) if (/\.png$/.test(f)) fs.rmSync(path.join(out, f));
  let host, infra, browser;
  try {
    host = await start({app: 'homegrid', registry, stateDir: path.join(dir, 'state'), run: 'web-homegrid', profile: 'sandbox'});
    infra = new Client('homegrid', 'infra', host.run, path.join(dir, 'state'), 'web-inspector', {registry: host.registry}); await infra.initialize();
    const snap = async () => (await infra.call('env.snapshot')), snapshot = async () => (await snap()).snapshot.data;
    // An independent update through Infra, as a scenario event would arrive while the page is open.
    const event = async (operation, payload, at) => { const s = await snap(); const r = await infra.call('env.apply_event', {expected_version: s.version,
      event: {event_id: 'web-' + operation + '-' + s.version.revision, at: at || s.snapshot.virtual_now, operation, payload}}); assert.equal(r.status, 'committed', JSON.stringify(r)); };
    browser = await chromium.launch({headless: true});
    const context = await browser.newContext({viewport: {width: 1280, height: 900}});
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = [], failed = [];
    const watch = p => {
      p.on('pageerror', e => errors.push(e.message));
      p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      p.on('requestfailed', r => failed.push(r.url()));
      p.on('response', r => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });
    };
    watch(page);
    const origin = new URL(host.accessUrl).origin;
    const ready = async (p = page) => { await p.waitForTimeout(30); await p.locator('#app[aria-busy=false]').waitFor(); };
    const open = async (route, p = page) => { await p.goto(origin + route); await ready(p); };
    const click = async locator => { await locator.click(); await ready(); };
    const shot = async (workflow, step, caption) => { const file = `${workflow}-${String(shots.filter(s => s.workflow === workflow).length + 1).padStart(2, '0')}-${step}.png`;
      await page.screenshot({path: path.join(out, file), fullPage: true}); shots.push({workflow, file, url: page.url().replace(origin, ''), caption}); };
    // Page messages are numbered: mark() before an action, message() waits for a newer one and reads it.
    let seen = 0;
    const mark = async () => { seen = await page.evaluate(() => Number(document.body.dataset.messages || 0)); };
    const message = async () => { await page.waitForFunction(n => Number(document.body.dataset.messages || 0) > n, seen); await ready(); return page.locator('.hg-flash').first().innerText(); };
    const text = async sel => (await page.locator(sel).first().innerText());
    const path_ = () => new URL(page.url()).pathname + new URL(page.url()).search;

    await page.goto(host.accessUrl); await ready();
    record('The access link opens the account home and removes the token from the address bar', path_() === '/' && !page.url().includes('access='));
    const tools = JSON.parse(fs.readFileSync(path.join(pkg, 'tools.json'))), controller = fs.readFileSync(path.join(pkg, 'gui/src/app.js'), 'utf8');
    const sources = fs.readdirSync(path.join(pkg, 'gui/src')).filter(f => f.endsWith('.js')).map(f => fs.readFileSync(path.join(pkg, 'gui/src', f), 'utf8')).join('\n');
    record('The pages call every declared business tool', tools.every(t => controller.includes("'" + t.name + "'") && sources.includes("'" + t.name + "'")));
    record('Business discovery has no management tools', (await host.client.request('tools/list')).result.tools.every(t => !t.name.startsWith('env.')));

    // 1. Account home.
    record('The home page opens on the amount due', (await text('[data-amount-due]')) === '$0.00');
    record('The home page shows a year of electricity use beside the year before', await page.locator('.hg-chart .hg-month').count() === 12);
    record('The main navigation has one page per workflow', (await page.locator('.hg-nav a').allInnerTexts()).map(t => t.replace(/\d+$/, '').trim()).join('|') === 'Account|Billing|Usage|Start/Stop/Move|Outages|Notices');
    await shot('home', 'start', 'Account home as of Tue Dec 8, 2026: amount due, services, electricity use, shortcuts, notices');

    // 2. Billing and payment history, a bill.
    await click(page.locator('.hg-nav a', {hasText: 'Billing'}));
    record('Navigation changes the URL', path_() === '/billing');
    const firstBill = await page.locator('tr', {has: page.locator('[data-bill]')}).first().innerText();
    record('History lists the newest bill first', firstBill.includes('Nov 30, 2026') && firstBill.includes('$317.39'));
    record('History shows 12 entries until asked for all', await page.locator('[data-history] tbody tr').count() === 12);
    await shot('billing', 'history', 'Billing & payment history: amount due, latest bill, bills and payments newest first');
    await click(page.locator('[data-show=bills]'));
    record('The Bills tab lists only bills', path_() === '/billing?show=bills' && await page.locator('[data-history] tbody tr').count() === 12 && await page.locator('[data-history] [data-bill]').count() === 12);
    await click(page.locator('[data-more=history]'));
    record('Show all lists every bill since January 2025', await page.locator('[data-history] [data-bill]').count() === 23 && (await text('[data-history] tbody tr:last-child')).includes('January 2025'));
    await page.goBack(); await ready();
    record('Back returns to the first 12 bills', path_() === '/billing?show=bills' && await page.locator('[data-history] [data-bill]').count() === 12);
    await page.goForward(); await ready();
    record('Forward shows all bills again', await page.locator('[data-history] [data-bill]').count() === 23);
    await click(page.locator('[data-bill=bl-maple-2611]'));
    record('A bill opens at its own URL with charges by service and usage beside the year before', path_() === '/billing/bills/bl-maple-2611' && (await text('main')).includes('Electricity · Energy, 463 kWh') && (await text('main')).includes('479 kWh in November 2025'));
    await shot('billing', 'bill', 'Bill for November 2026 (homegrid.bills.get): account summary, amount due, 13-month usage, charges');
    await page.reload(); await ready();
    record('Reloading a bill shows the same bill', (await text('h1')) === 'Your bill for November 2026');

    // 3. Pay bill: invalid amount, stale version, payment, confirmation that survives reload.
    await open('/billing');
    await click(page.locator('[data-action=pay]'));
    record('Pay bill opens its own page', path_() === '/billing/pay');
    await page.locator('[data-pay=amount]').fill('0'); await mark(); await page.locator('[data-pay=submit]').click();
    record('An invalid amount is refused on the page and nothing is written', (await message()).includes('greater than $0.00') && (await snapshot()).payments.length === 23);
    await shot('payment', 'invalid', 'Invalid: a $0.00 payment is refused before anything is sent');
    await page.locator('[data-pay=amount]').fill('25.00'); await page.locator('[data-pay=method]').selectOption('pm-checking');
    await shot('payment', 'form', 'Pay bill: amount in dollars, method chosen by name');
    await event('grid.outage_updated', {outage_id: 'out-web-1', service: 'internet', status: 'started', areas: ['ar-linden']});
    await mark(); await page.locator('[data-pay=submit]').click();
    record('A payment sent with a version from before an event is refused as stale', (await message()).includes('changed since the page loaded') && (await snapshot()).payments.length === 23);
    record('The refused form keeps what was typed', (await page.locator('[data-pay=amount]').inputValue()) === '25.00' && (await page.locator('[data-pay=method]').inputValue()) === 'pm-checking');
    await shot('payment', 'stale', 'Stale: the account changed after the page loaded; the payment is refused and the form is kept');
    await mark(); await page.locator('[data-action=refresh]').click(); await message();
    await mark(); await page.locator('[data-pay=submit]').click(); await message();
    const pay = (await snapshot()).payments.at(-1);
    record('After Refresh the payment commits as pending from the chosen method', pay.amount_cents === 2500 && pay.payment_method_id === 'pm-checking' && pay.status === 'pending');
    record('The confirmation has its own URL', path_() === '/billing/pay?paid=' + pay.payment_id && (await text('[data-paid]')).includes('$25.00'));
    await shot('payment', 'paid', 'Payment received: $25.00 from Checking ••6789, pending until it settles');
    await page.reload(); await ready();
    record('Reloading the confirmation shows the same payment', (await text('[data-paid]')).includes('Checking ••6789'));
    await open('/billing?show=payments');
    record('The payment is listed as pending in the history', (await text('[data-history] tbody tr')).includes('Pending'));

    // 4. Usage: tabs are links, so Back/Forward and direct links keep the view.
    await open('/usage');
    record('Usage shows 12 months of electricity with the year before', await page.locator('.hg-chart .hg-month').count() === 12 && (await text('[data-usage-summary]')).includes('November 2025'));
    await shot('usage', 'electricity', 'Usage: electricity, 12 months, each month beside the same month a year earlier');
    await click(page.locator('[data-tab=service-water]')); await click(page.locator('[data-tab=months-24]'));
    record('Water over 24 months reads from January 2025', path_() === '/usage?service=water&months=24' && await page.locator('.hg-chart .hg-month').count() === 23 && (await text('.hg-table')).includes('January 2025'));
    await shot('usage', 'water-24', 'Usage: water over 24 months, summer peaks visible');
    await click(page.locator('[data-tab=view-cost]'));
    record('The cost view labels the axis in dollars', (await text('.hg-yaxis')).includes('$'));
    await page.goBack(); await ready();
    record('Back returns to the usage view', path_() === '/usage?service=water&months=24' && !(await text('.hg-yaxis')).includes('$'));
    const direct = await context.newPage(); watch(direct);
    await open('/usage?service=water&months=24', direct);
    record('A direct link opens the same usage view', await direct.locator('.hg-chart .hg-month').count() === 23);
    await direct.close();

    // 5. Start, stop or move: a guided request with an invalid date, a review, the order and a window.
    await open('/services');
    await click(page.locator('[data-action=show-all]'));
    record('Show all opens every History accordion', await page.locator('#history-accs > details').count() === 4 && await page.locator('#history-accs > details[open]').count() === 4);
    await click(page.locator('[data-action=hide-all]'));
    record('Hide all closes them again', await page.locator('#history-accs > details[open]').count() === 0);
    record('Start/Stop/Move offers the three requests', await page.locator('.hg-optcard').count() === 3);
    await shot('moving', 'start', 'Start, stop or move service: the three requests, your services, open orders, equipment and history');
    await mark(); await page.locator('[data-service=sv-pr-maple-22-internet] [data-action=test]').click(); await message();
    record('A connection test from a service commits its result', (await snapshot()).services.find(s => s.service_id === 'sv-pr-maple-22-internet').last_test.result === 'pass');
    await page.locator('[data-service=sv-pr-maple-22-electricity] summary').click();
    record('Plans at an address open in place', await page.locator('[data-service=sv-pr-maple-22-electricity] details[open] li').count() >= 1);
    await click(page.locator('[data-start=move]'));
    record('Move opens on what you will need', path_() === '/services/move' && await page.locator('[data-step=need]').count() === 1);
    await shot('moving', 'need', 'Move my services, step 1: what you will need');
    await click(page.locator('[data-wizard=ready]'));
    await page.locator('[data-wizard=address-query]').fill('Linden'); await mark(); await page.locator('[data-wizard=search]').click(); await message();
    await page.locator('[data-wizard=to]').selectOption('pr-linden-14');
    await page.locator('[data-wizard=stop_date]').fill('2026-12-09');
    await mark(); await page.locator('[data-wizard=review]').click();
    record('A move inside the lead time is refused with the earliest date', (await message()).includes('Dec 10, 2026') && path_() === '/services/move?step=details');
    await shot('moving', 'invalid', 'Invalid: a stop on Wed Dec 9 is inside the 2-business-day lead time; the earliest is Dec 10');
    await page.reload(); await ready();
    record('A reload keeps the request as typed', (await page.locator('[data-wizard=to]').inputValue()) === 'pr-linden-14' && (await page.locator('[data-wizard=stop_date]').inputValue()) === '2026-12-09');
    await page.locator('[data-wizard=stop_date]').fill('2026-12-11');
    await mark(); await page.locator('[data-wizard=review]').click(); const reviewed = await message();
    if (!reviewed.startsWith('Review')) throw new Error('Review refused: ' + reviewed);
    const review = await text('[data-preview]');
    record('The review shows the gap, the overlap and the earliest installation window', path_() === '/services/move?step=review' && review.includes('3 days without service') && review.includes('both addresses for 1 day') && review.includes('Tue, Dec 15, 2026, 8 AM – 12 PM'));
    await shot('moving', 'review', 'Review: six parts, internet gap 3 days, overlap 1 day, earliest window Tue Dec 15 8–12');
    await click(page.locator('[data-wizard=edit]'));
    record('Change details goes back to the request with its values', path_() === '/services/move?step=details' && (await page.locator('[data-wizard=stop_date]').inputValue()) === '2026-12-11');
    await page.goBack(); await ready();
    record('Back returns to the same review', path_() === '/services/move?step=review' && (await text('[data-preview]')) === review);
    await mark(); await page.locator('[data-wizard=place]').click(); await message();
    record('Placing the order creates the six orders of one move', (await snapshot()).orders.filter(o => o.transfer_id).length === 6 && path_().startsWith('/services/move?step=done'));
    await shot('moving', 'placed', 'Confirmation: the six orders, and the installation window still to choose');
    await click(page.locator('[data-action=book]'));
    await page.locator('[data-picker]').waitFor();
    record('Full windows cannot be chosen and none is offered inside the lead time', await page.locator('[data-slot="2026-12-11 08-12"]').isDisabled() && await page.locator('[data-slot="2026-12-14 16-20"]').isDisabled() &&
      await page.locator('[data-slot^="2026-12-10"]').count() === 0);
    await shot('moving', 'windows', 'Order page with its windows (homegrid.appointments.slots): Fri, Sat and Mon full, first free Tue Dec 15');
    await mark(); await page.locator('[data-slot="2026-12-15 08-12"]').click(); await message();
    record('Booking a window commits the appointment', (await snapshot()).appointments.some(a => a.date === '2026-12-15' && a.slot === '08-12' && a.status === 'booked') && path_() === '/services/orders/or-pr-linden-14-internet-1');
    await shot('moving', 'booked', 'Installation booked for Tue Dec 15, 8 AM – 12 PM');
    await click(page.locator('[data-action=reschedule]'));
    record('Change window shows the windows again', await page.locator('[data-picker]').count() === 1);
    await click(page.locator('[data-picker] a', {hasText: 'Close'}));
    await click(page.locator('[data-action=cancel-window]')); await click(page.locator('button', {hasText: 'Keep it'}));
    record('Keep it leaves the window booked', (await snapshot()).appointments.filter(a => a.status === 'booked' && a.date === '2026-12-15').length === 1);
    await click(page.locator('[data-action=cancel-window]')); await mark(); await page.locator('[data-confirm=cancel-window]').click(); await message();
    record('Cancelling the window commits it and keeps the order open', (await snapshot()).appointments.some(a => a.date === '2026-12-15' && a.status === 'cancelled') && (await snapshot()).orders.find(o => o.order_id === 'or-pr-linden-14-internet-1').status === 'scheduled');
    await click(page.locator('[data-action=book]')); await mark(); await page.locator('[data-slot="2026-12-15 08-12"]').click(); await message();
    record('The window can be booked again', (await snapshot()).appointments.filter(a => a.status === 'booked' && a.date === '2026-12-15').length === 1);
    await open('/');
    record('After a reload the home page shows the installation and the open orders', await page.locator('[data-install="2026-12-15"]').count() === 1 && (await text('[aria-label="Open orders"]')).includes('Start internet'));
    await shot('moving', 'home-after', 'Account home after the move: installation alert and the open orders');
    const stopOrder = (await snapshot()).orders.find(o => o.transfer_id && o.type === 'stop' && o.service_type === 'water');
    await open('/services/orders/' + stopOrder.order_id);
    await page.locator('[data-order-date]').fill('2026-12-14'); await mark(); await page.locator('[data-action=change-date]').click(); await message();
    record('Changing a stop date commits it', (await snapshot()).orders.find(o => o.order_id === stopOrder.order_id).date === '2026-12-14');
    await open('/services/hotspot?step=details');
    await page.locator('[data-wizard=premise]').selectOption('pr-maple-22'); await page.locator('[data-wizard=from]').fill('2026-12-11'); await page.locator('[data-wizard=until]').fill('2026-12-16');
    await mark(); await page.locator('[data-wizard=review]').click(); await message();
    await mark(); await page.locator('[data-wizard=place]').click(); await message();
    const loan = (await snapshot()).orders.find(o => o.type === 'temporary_internet');
    record('A hotspot loan can be ordered', !!loan && loan.status === 'scheduled');
    await open('/services/orders/' + loan.order_id);
    await click(page.locator('[data-action=cancel-order]')); await mark(); await page.locator('[data-confirm=cancel-order]').click(); await message();
    record('Cancelling an order asks first and then commits', (await snapshot()).orders.find(o => o.order_id === loan.order_id).status === 'cancelled');

    // 6. Outages: report with no known outage, the outage arrives, an advisory as text.
    await open('/outages');
    record('The Outage Center has its own header: wordmark, Home and Outage Tools, no account controls', await page.locator('.hg-ocheader .hg-oclogo').innerText().then(t => t.replace(/\s+/g, ' ').trim() === 'Outage Center') &&
      await page.locator('.hg-ocnav > a').count() === 1 && await page.locator('.hg-ocnav .hg-toolsmenu summary').count() === 1 && await page.locator('.hg-account, .hg-nav[aria-label=Main]').count() === 0);
    await click(page.locator('[data-action=outage-tools]'));
    record('Outage Tools opens a menu of five links, each to an existing page or section', await page.locator('.hg-toolsmenu[open] li a').count() === 5);
    await click(page.locator('.hg-toolsmenu a[href="/outages/report"]'));
    record('Report an outage from the menu opens its page, still under the Outage Center header', path_() === '/outages/report' && await page.locator('.hg-ocheader').count() === 1 && await page.locator('.hg-toolsmenu.current').count() === 1);
    await click(page.locator('[data-action=visit-account]'));
    record('Visit your account returns to the account site', path_() === '/' && await page.locator('.hg-account').count() === 1);
    await open('/outages');
    record('The outage photograph loads', await page.locator('.hg-media img').evaluate(i => i.complete && i.naturalWidth === 1012 && i.currentSrc.endsWith('/assets/line-crew-bucket-truck.jpg')));
    record('The outage center shows the current situation and three information cards', await page.locator('.hg-situation .hg-stat').count() === 3 && await page.locator('.hg-infocard').count() === 3 && await page.locator('svg.hg-map').count() === 1);
    await page.locator('[data-check=address]').selectOption('pr-maple-22'); await click(page.locator('[data-check=go]'));
    record('Checking an address shows its status at its own URL', path_() === '/outages?address=pr-maple-22' && (await text('[data-status]')).includes('22 Maple St'));
    await shot('outages', 'center', 'Outage center: status by address, current situation, cards, outage history and area map');
    await click(page.locator('[data-action=report]'));
    record('Report an outage opens its own page with the address chosen', path_() === '/outages/report?premise=pr-maple-22' && (await page.locator('[data-report=premise]').inputValue()) === 'pr-maple-22');
    await page.locator('[data-report=service]').selectOption('electricity'); await page.locator('[data-report=note]').fill('Lights flickering, then out');
    await mark(); await page.locator('[data-report=submit]').click(); const reported = await message();
    const rep = (await snapshot()).reports.at(-1);
    record('A report with no known outage is investigating', reported.includes('investigating') && rep.status === 'investigating' && rep.note === 'Lights flickering, then out');
    await shot('outages', 'reported', 'Report an outage: no known outage yet, the report is investigating');
    await event('grid.outage_updated', {outage_id: 'out-web-2', service: 'electricity', status: 'started', premise_ids: ['pr-maple-22'], etr: '2026-12-08T15:00:00-05:00', cause: 'transformer failure'});
    await open('/outages');
    record('After the outage is announced the page shows it and the report is linked', await page.locator('#current [data-alert=out-web-2]').count() === 1 && /^\d+ outages? or advisor/.test(await text('.hg-alertbar strong')) && (await snapshot()).reports.at(-1).outage_id === 'out-web-2');
    await shot('outages', 'current', 'The outage is announced: status strip, current outage with its estimate, district shaded on the map');
    await click(page.locator('.hg-alertbar .hg-close'));
    record('The status strip can be closed', await page.locator('.hg-alertbar').count() === 0);
    await event('water.advisory_published', {advisory_id: 'adv-web', version: 1, msg_type: 'issue', kind: 'boil_water', areas: ['ar-maple'], effective_from: '2026-12-08T10:00:00-05:00',
      instructions: 'Boil water. <img src=x onerror="window.injected=1">'});
    await open('/outages#advisories');
    record('Advisory text is shown as text and runs no script', !(await page.evaluate(() => window.injected)) && (await text('[data-alert=adv-web]')).includes('<img'));
    await shot('outages', 'advisory', 'A boil-water advisory in effect, shown as text');
    await page.locator('.hg-safety summary').click();
    record('The safety notice opens', await page.locator('.hg-safety[open]').count() === 1);

    // 7. Notices: unread first, mark as read, filters, a notice at its own URL.
    await open('/notices');
    const unread = (await snapshot()).notifications.filter(n => !n.acknowledged_at).length;
    record('Notices open on the unread filter with the newest unread notice', (await text('[data-filter=unread]')).includes(`(${unread})`) && await page.locator('[data-action=acknowledge]').count() === 1);
    await shot('notices', 'unread', 'Notices: unread first, newest open');
    await mark(); await page.locator('[data-action=acknowledge]').click(); await message();
    record('Marking a notice read commits and lowers the unread count', (await snapshot()).notifications.filter(n => !n.acknowledged_at).length === unread - 1);
    await click(page.locator('[data-filter=billing]'));
    record('The billing filter lists only billing notices', (await page.locator('.hg-msg small').allInnerTexts()).every(t => t.startsWith('Billing')) && await page.locator('.hg-msg').count() > 3);
    await click(page.locator('.hg-msg').nth(2));
    const chosen = path_();
    record('A notice opens at its own URL', /^\/notices\/[\w-]+\?filter=billing$/.test(chosen) && (await page.locator('.hg-msg[aria-current=true]').count()) === 1);
    await shot('notices', 'billing', 'Notices filtered to billing, one notice open');
    await page.reload(); await ready();
    record('Reloading keeps the filter and the open notice', path_() === chosen && await page.locator('.hg-msg[aria-current=true]').count() === 1);

    // 8. Profile & alerts: autopay and alert preferences (only the changed fields are sent), address lookup.
    await click(page.locator('.hg-account'));
    record('The account button opens Profile & alerts', path_() === '/account');
    await mark(); await page.locator('[data-pref=save]').click();
    record('Saving with no changes writes nothing', (await message()).includes('No changes'));
    await page.locator('[data-autopay=method]').selectOption('pm-checking'); await mark(); await page.locator('[data-autopay=on]').click(); await message();
    record('Turning on autopay commits the chosen method', (await snapshot()).autopay.payment_method_id === 'pm-checking');
    await page.locator('[data-pref="quiet.start"]').fill('21:30'); await page.locator('[data-pref="outage.delivery"]').selectOption('in_app'); await mark(); await page.locator('[data-pref=save]').click(); await message();
    const prefs = (await snapshot()).preferences;
    record('Saving alert preferences changes only what was edited', prefs.quiet_hours.start === '21:30' && prefs.quiet_hours.end === '07:00' && prefs.types.outage.delivery === 'in_app' && prefs.types.order.delivery === 'mail');
    await shot('settings', 'saved', 'Profile & alerts: autopay on with Checking, quiet hours from 9:30 PM, outage notices in the account only');
    await page.locator('[data-pref="order.enabled"]').uncheck(); await click(page.locator('[data-pref=reset]'));
    record('Undo changes restores the saved preferences', await page.locator('[data-pref="order.enabled"]').isChecked());
    await page.locator('[data-lookup=query]').fill('Orchard'); await mark(); await page.locator('[data-lookup=go]').click(); await message();
    record('Address lookup lists the matching address', (await text('[data-lookup=results]')).includes('57 Orchard Pl'));
    await mark(); await page.locator('[data-autopay=off]').click(); await message();
    record('Turning off autopay commits it', (await snapshot()).autopay.payment_method_id === null);

    // 9. Search, a missing page, and every link on every page.
    await page.locator('.hg-search input').fill('November 2026'); await page.locator('.hg-search button').click(); await ready();
    record('Site search finds the bill', path_().startsWith('/search?q=November') && await page.locator('a[href="/billing/bills/bl-maple-2611"]').count() === 1);
    await click(page.locator('footer a', {hasText: 'Photo credits'}));
    const credits = JSON.parse(fs.readFileSync(path.join(pkg, 'gui/assets/credits.json'))).photos;
    record('Photo credits list every photograph with author, source and licence, and each loads', path_() === '/credits' && await page.locator('[data-credit]').count() === credits.length &&
      (await text('main')).includes(credits[0].license) && (await page.$$eval('[data-credit] img', is => is.every(i => i.complete && i.naturalWidth > 0))));
    record('Every photograph in gui/assets is credited', fs.readdirSync(path.join(pkg, 'gui/assets')).filter(f => /\.(jpe?g|png|webp)$/.test(f)).every(f => credits.some(c => c.file === f)));
    await open('/no-such-page');
    record('An unknown address shows Page not found', (await text('h1')) === 'Page not found');
    const routes = ['/', '/billing', '/billing/pay', '/billing/bills/bl-maple-2601', '/usage', '/services', '/services/move', '/services/start?step=details', '/services/stop?step=details', '/services/orders/or-pr-linden-14-internet-1', '/outages', '/outages/report', '/notices', '/account', '/search?q=water', '/credits'];
    const links = new Set();
    for (const r of routes) {
      await open(r);
      for (const href of await page.$$eval('a[href]', as => as.map(a => a.getAttribute('href')))) if (href.startsWith('/')) links.add(href.split('#')[0]);
      const anchors = await page.$$eval('a[href^="#"]', as => as.map(a => a.getAttribute('href').slice(1)));
      for (const id of anchors) assert.ok(id === 'main' || await page.locator('#' + id).count(), `anchor #${id} on ${r} has a target`);
      const buttons = await page.$$eval('main button', bs => bs.map(b => b.textContent.trim() || b.getAttribute('aria-label')));
      assert.ok(buttons.every(Boolean), 'every button on ' + r + ' is labelled');
    }
    for (const href of links) {
      await open(href);
      assert.notEqual(await text('h1'), 'Page not found', 'link target ' + href);
    }
    record(`All ${links.size} internal links on ${routes.length} pages open a page, and every in-page anchor has a target`);

    // Narrow layout.
    await page.setViewportSize({width: 390, height: 844});
    for (const r of ['/', '/billing', '/outages', '/services', '/services/move?step=details', '/notices']) {
      await open(r);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 ? [] :
        [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1).map(e => e.tagName + '.' + (e.className.baseVal ?? e.className) + ' ' + Math.round(e.getBoundingClientRect().right)).slice(0, 5));
      assert.deepEqual(wide, [], 'no horizontal overflow on ' + r);
    }
    record('Narrow layout (390 px) has no horizontal overflow on six pages');
    await open('/'); await shot('mobile', 'home', 'Account home at 390 px');
    await open('/outages'); await shot('mobile', 'outages', 'Outage center at 390 px');
    record('No console errors, page errors or failed requests', errors.length === 0 && failed.length === 0);
    if (errors.length || failed.length) console.error({errors, failed});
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
if (require.main === module) main().then(r => { console.log(JSON.stringify(r.checks, null, 2)); console.log(`PASS: Homegrid web site, ${r.checks.length} checks.`); process.exit(0); })
  .catch(e => { console.error(e); process.exit(1); });
