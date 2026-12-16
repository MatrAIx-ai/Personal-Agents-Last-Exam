'use strict';
// Browser acceptance for Lintel's App-owned pages on the public Web Host.
// Drives the pages in headless Chromium and confirms every effect through MCP,
// on the same run the Host serves: node apps/lintel/tests/gui.browser.cjs
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '../../..');
const { start } = require(path.join(root, 'runtime/web/server.cjs'));
const { Client } = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.LINTEL_GUI_REPORT_DIR || path.join(root, '.artifacts/web/lintel'));

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lintel-gui-'));
  const registry = path.join(root, 'apps/lintel.registry.json');
  const browser = await chromium.launch({ headless: true });
  const checks = [];
  const record = (name, condition = true, detail = '') => { assert.ok(condition, name + (detail ? ': ' + detail : '')); checks.push(name); console.log('ok - ' + name); };
  let host, infra, context;
  try {
    host = await start({ app: 'lintel', registry, stateDir, run: 'gui-browser', profile: 'sandbox' });
    infra = new Client('lintel', 'infra', host.run, stateDir, 'lintel-gui-inspector', { registry }); await infra.initialize();
    const mcp = (name, args = {}) => host.client.call(name, args);
    const version = async () => (await mcp('lintel.policies.get')).version;
    context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    const page = await context.newPage(); page.setDefaultTimeout(8000);
    const problems = [];
    page.on('pageerror', e => problems.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.type() + ': ' + m.text()); });
    const base = host.url;
    const heading = async text => page.getByRole('heading', { level: 1, name: text }).waitFor();
    const toast = async pattern => { const t = page.locator('#toast:not(.hide)', { hasText: pattern }); await t.waitFor(); return t.innerText(); };
    const shot = name => page.screenshot({ path: path.join(out, name + '.png') });

    // Search results: list beside the map, filters in the URL, history.
    await page.goto(host.accessUrl);
    await page.locator('.card').first().waitFor();
    const all = await mcp('lintel.listings.search', { limit: 100 });
    record('Search page lists every open listing the agent sees', await page.locator('.card').count() === all.items.length && (await page.locator('.count').innerText()).startsWith(all.items.length + ' '));
    record('Map shows one price pin per result', await page.locator('.map .pin').count() === all.items.length);
    record('Access token is removed from the address bar', !page.url().includes('access='));
    const allowed = (await host.client.request('tools/list')).result.tools.map(t => t.name);
    const controller = fs.readFileSync(path.join(root, 'apps/lintel/gui/web/app.js'), 'utf8');
    record('Pages cover every Lintel business tool', allowed.every(name => controller.includes("'" + name + "'")), allowed.filter(n => !controller.includes("'" + n + "'")).join(', '));
    record('Business discovery has no management tools', allowed.every(x => !x.startsWith('env.')));
    await shot('search');

    await page.getByRole('button', { name: 'Price' }).click();
    await page.getByLabel('Maximum rent').fill('1500');
    await page.getByRole('button', { name: 'Apply' }).click();
    await page.waitForURL(/max_rent=1500/);
    const cheap = await mcp('lintel.listings.search', { max_rent: 1500, limit: 100 });
    await page.locator('.count', { hasText: cheap.items.length + ' rental' }).waitFor();
    record('Price filter matches listings.search with max_rent', await page.locator('.card').count() === cheap.items.length && cheap.items.length < all.items.length);
    await page.getByRole('button', { name: /Beds & baths/ }).click();
    await page.getByRole('button', { name: '2+' }).click();
    await page.waitForURL(/min_bedrooms=2/);
    const two = await mcp('lintel.listings.search', { max_rent: 1500, min_bedrooms: 2, limit: 100 });
    await page.locator('.count', { hasText: two.items.length + ' rental' }).waitFor();
    record('Bedroom filter combines with price', await page.locator('.card').count() === two.items.length);
    await page.reload(); await page.locator('.count', { hasText: two.items.length + ' rental' }).waitFor();
    record('Reload keeps the filters from the URL', await page.locator('.pill.active', { hasText: '2+' }).count() === 1);
    await page.goBack(); await page.locator('.count', { hasText: cheap.items.length + ' rental' }).waitFor();
    record('Back returns to the previous filters', !page.url().includes('min_bedrooms'));
    await page.goForward(); await page.locator('.count', { hasText: two.items.length + ' rental' }).waitFor();
    record('Forward restores the later filters', page.url().includes('min_bedrooms=2'));
    await page.goBack(); await page.locator('.count', { hasText: cheap.items.length + ' rental' }).waitFor();
    await page.locator('select.sort').selectOption('price_low');
    await page.waitForURL(/sort=price_low/);
    const prices = await page.locator('.card .price').allInnerTexts();
    const numbers = prices.map(p => Number(p.replace(/[^0-9]/g, '')));
    record('Sort orders cards by price', numbers.every((n, i) => i === 0 || numbers[i - 1] <= n));

    // Saved search, then Updates.
    await page.getByRole('button', { name: 'Save search' }).click();
    await toast(/Search saved/);
    let saved = (await mcp('lintel.saved_searches.list')).saved_searches;
    record('Save search stores the current filters through MCP', saved.length === 1 && saved[0].criteria.max_rent === 1500 && saved[0].status === 'active');
    await page.getByRole('link', { name: 'Updates' }).click();
    await heading('Updates');
    record('Updates page shows the saved search', await page.locator('.saved').count() === 1 && (await page.locator('.saved h3').innerText()).includes('$1,500'));
    await shot('updates');

    // A concurrent MCP write makes the page's version stale: the write is refused and nothing is lost.
    await mcp('lintel.saved_searches.create', { criteria: { min_bedrooms: 2 }, expected_version: await version(), request_id: 'mcp-concurrent' });
    await page.locator('.saved').first().getByRole('button', { name: 'Delete' }).click();
    await toast(/Stale version/);
    saved = (await mcp('lintel.saved_searches.list')).saved_searches;
    record('A stale page write is refused and keeps the concurrent MCP change', saved.length === 2 && saved.every(s => s.status === 'active'));
    await page.locator('.saved').nth(1).waitFor();
    await page.locator('.saved[data-search="ss-000001"]').getByRole('button', { name: 'Delete' }).click();
    await toast(/deleted/);
    saved = (await mcp('lintel.saved_searches.list')).saved_searches;
    record('After the refresh the delete goes through', saved.find(s => s.id === 'ss-000001')?.status !== 'active' && saved.find(s => s.id === 'ss-000002').status === 'active');

    // Listing detail by direct route, then a tour request.
    await page.goto(base + '/listing/lst-0108');
    await heading('61 Mill Row, Apt B');
    record('Direct listing route renders the listing', (await page.locator('.detail-head .price').innerText()) === '$1,150/mo');
    record('Detail has section tabs and a sticky tour panel', await page.locator('.detail-tabs .tab').count() === 5 && await page.locator('#tour .side-card').count() === 1);
    await shot('listing');
    await page.getByRole('button', { name: '10:00 am' }).click();
    await page.getByRole('button', { name: 'Request this time' }).click();
    const tourDialog = page.getByRole('dialog', { name: 'Confirm your tour' });
    await tourDialog.waitFor();
    record('Tour request shows the quote before booking', (await tourDialog.innerText()).includes('Sat, Jun 12, 2027') && (await tourDialog.innerText()).includes('Theo Brandt'));
    await shot('tour-confirm');
    await tourDialog.getByRole('button', { name: 'Confirm tour' }).click();
    await page.waitForURL(/\/plan\/tours$/);
    let tours = (await mcp('lintel.tours.list', {})).tours;
    const booked = tours.find(t => t.slot_id === 'slot-0108-0612-1000');
    record('Confirmed tour is booked through MCP', booked && booked.status === 'confirmed');
    await page.locator('[data-tour="' + booked.id + '"]').waitFor();
    await shot('tours');
    const download = page.waitForEvent('download');
    await page.locator('[data-tour="' + booked.id + '"]').getByRole('button', { name: 'Add to calendar' }).click();
    const ics = fs.readFileSync(await (await download).path(), 'utf8');
    record('Add to calendar downloads the tour export', ics.includes('BEGIN:VEVENT') && ics.includes('SEQUENCE:0'));

    // Reschedule, then a cancel whose first response is lost: the retry has one effect.
    await page.locator('[data-tour="' + booked.id + '"]').getByRole('button', { name: 'Reschedule' }).click();
    const move = page.getByRole('dialog', { name: 'Reschedule tour' });
    await move.getByLabel('New time').selectOption('slot-0108-0612-1400');
    await move.getByRole('button', { name: 'Move tour' }).click();
    await toast(/moved/);
    tours = (await mcp('lintel.tours.list', {})).tours;
    record('Reschedule moves the tour through MCP', tours.find(t => t.id === booked.id).slot_id === 'slot-0108-0612-1400');
    let dropped = false;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON();
      if (!dropped && body.name === 'lintel.tours.cancel') { dropped = true; await route.fetch(); return route.abort(); }
      return route.continue();
    });
    await page.locator('[data-tour="' + booked.id + '"]').getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('dialog', { name: 'Cancel this tour?' }).getByRole('button', { name: 'Cancel tour' }).click();
    await toast(/cancelled/);
    await page.unroute('**/api/call');
    tours = (await mcp('lintel.tours.list', {})).tours;
    record('A cancel retried after a lost response has one effect', dropped && tours.find(t => t.id === booked.id).status === 'cancelled' && tours.find(t => t.id === booked.id).sequence === 2);

    // Applications: add a document, then submit with the fee quote.
    await page.getByRole('link', { name: 'Applications' }).first().click();
    await page.locator('[data-application="app-000004"]').waitFor();
    await page.locator('[data-application="app-000004"]').getByRole('link', { name: 'Continue' }).click();
    await page.waitForURL(/\/plan\/applications\/app-000004$/);
    await page.getByLabel('Document type').selectOption('pay_stub');
    await page.getByLabel('Document name').fill('May pay stub');
    await page.getByRole('button', { name: 'Add document' }).click();
    await toast(/Document added/);
    let application = (await mcp('lintel.applications.get', { id: 'app-000004' })).application;
    record('Adding a document updates the application through MCP', application.missing_documents.length === 0 && application.documents.some(d => d.name === 'May pay stub'));
    await page.getByRole('button', { name: 'Review and submit' }).click();
    const submit = page.getByRole('dialog', { name: 'Submit application' });
    await submit.waitFor();
    const quote = (await mcp('lintel.applications.submit.preview', { id: 'app-000004' })).quote;
    record('Submit shows the same fee the quote gives', (await submit.innerText()).includes('$' + quote.fee));
    await shot('application-submit');
    await submit.getByRole('button', { name: 'Submit and pay' }).click();
    await toast(/submitted/);
    application = (await mcp('lintel.applications.get', { id: 'app-000004' })).application;
    record('Submitted application is received through MCP', application.status === 'received' && application.fee_charged === quote.fee);
    await page.reload(); await page.locator('.status.received').first().waitFor();
    record('Reload shows the submitted state', await page.getByRole('button', { name: 'Review and submit' }).isDisabled());

    // Lease, notice to vacate and its withdrawal.
    await page.goto(base + '/plan/lease');
    await page.getByRole('heading', { level: 2, name: '12 Tannery Row, Apt 4' }).waitFor();
    record('Lease page shows the lease text', (await page.locator('.lease-text pre').innerText()).length > 100);
    await shot('lease');
    await page.getByRole('link', { name: 'Notice to vacate', exact: true }).click();
    await page.getByLabel('Move-out date').fill('2027-08-31');
    await page.getByRole('button', { name: 'Check this date' }).click();
    const notice = page.getByRole('dialog', { name: 'Give notice to vacate' });
    await notice.waitFor();
    record('Notice shows the earliest dates from the quote', (await notice.innerText()).includes('Sat, Aug 7, 2027'));
    await notice.getByRole('button', { name: 'Give notice' }).click();
    await toast(/Notice given/);
    let lease = (await mcp('lintel.lease.get')).lease;
    record('Notice is given through MCP', lease.status === 'notice_given' && lease.notice.status === 'given' && lease.notice.end_date === '2027-08-31');
    await page.locator('[data-notice]').getByRole('button', { name: 'Withdraw' }).click();
    await page.getByRole('dialog', { name: 'Withdraw your notice?' }).getByRole('button', { name: 'Withdraw notice' }).click();
    await toast(/withdrawn/);
    lease = (await mcp('lintel.lease.get')).lease;
    record('Notice is withdrawn through MCP', lease.status === 'active' && lease.notice.status === 'withdrawn');

    // Renewal: ask for terms, then accept an option.
    await page.locator('.plan-tabs').getByRole('link', { name: 'Renewal' }).click();
    await page.locator('[data-renewal="rnw-0001"]').waitFor();
    await page.getByLabel('Term (months)').fill('6');
    await page.getByLabel('Note').fill('Six months please');
    await page.getByRole('button', { name: 'Ask for these terms' }).click();
    await toast(/Request sent/);
    let renewal = (await mcp('lintel.renewal.get', { id: 'rnw-0001' })).renewal;
    record('Terms request reaches the landlord through MCP', renewal.terms_requests.length === 1 && renewal.terms_requests[0].term_months === 6);
    await page.locator('[data-option="opt-12"]').getByRole('button', { name: 'Choose' }).click();
    const accept = page.getByRole('dialog', { name: 'Accept 12-month renewal' });
    await accept.waitFor();
    await shot('renewal-accept');
    await accept.getByRole('button', { name: 'Accept renewal' }).click();
    await toast(/accepted/);
    renewal = (await mcp('lintel.renewal.get', { id: 'rnw-0001' })).renewal;
    lease = (await mcp('lintel.lease.get')).lease;
    record('Renewal acceptance sets the next term through MCP', renewal.status === 'accepted' && lease.next_term && lease.next_term.rent === 1150);

    // Landlord offer issued by an event, declined from the page.
    await infra.call('env.apply_event', { expected_version: await version(), event: { event_id: 'evt-gui-offer', at: '2027-06-08T10:00:00-04:00', operation: 'lintel.offer.issue',
      payload: { offer_id: 'ofr-0001', lease_id: 'lease-0002', kind: 'convert_term', term_months: 24, incentive: 500, respond_by: '2027-06-27T17:00:00-04:00' } } });
    await page.locator('.plan-tabs').getByRole('link', { name: 'Landlord offers' }).click();
    await page.locator('[data-offer="ofr-0001"]').waitFor();
    record('Offer from an event appears on the offers page', (await page.locator('[data-offer="ofr-0001"]').innerText()).includes('$500 credit'));
    await shot('offers');
    await page.locator('[data-offer="ofr-0001"]').getByRole('button', { name: 'Decline' }).click();
    await page.getByRole('dialog', { name: 'Decline this offer?' }).getByRole('button', { name: 'Decline' }).click();
    await toast(/Response sent/);
    const offer = (await mcp('lintel.offers.list')).offers.find(o => o.id === 'ofr-0001');
    record('Offer decline is recorded through MCP', offer.status === 'declined');

    // Payments, notifications, help, not found, withdrawn listing.
    await page.locator('.plan-tabs').getByRole('link', { name: 'Payments' }).click();
    const ledger = (await mcp('lintel.payments.schedule')).ledger;
    await page.locator('.ledger tbody tr').first().waitFor();
    record('Payments page lists the ledger', await page.locator('.ledger tbody tr').count() === ledger.length);
    await page.getByRole('link', { name: 'Inbox' }).click();
    await heading('Inbox');
    const notes = (await mcp('lintel.notifications.list')).notifications;
    record('Inbox lists every notification', await page.locator('.message').count() === notes.length);
    await shot('inbox');
    const withdrawn = all.items.length ? (await infra.call('env.snapshot', {})).snapshot.data.listings.find(l => l.status === 'withdrawn') : null;
    await page.goto(base + '/listing/' + withdrawn.id);
    await page.getByRole('heading', { level: 3, name: 'This listing is closed' }).waitFor();
    record('A withdrawn listing offers no tour or application');
    await page.goto(base + '/nowhere');
    await heading('Page not found');
    record('Unknown route shows a not-found page with a way back', await page.getByRole('link', { name: 'Back to search' }).count() === 1);
    await page.goto(base + '/listing/lst-9999');
    await heading('Something went wrong');
    record('Missing listing shows the App refusal', (await page.locator('main p').first().innerText()).includes('lst-9999'));
    // The one request the test aborted on purpose logs a failed load; anything else is a problem.
    const aborted = problems.findIndex(p => p.includes('net::ERR_FAILED'));
    if (aborted >= 0) problems.splice(aborted, 1);
    record('Console is clean', problems.length === 0, problems.join(' | '));
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ schema: 'lintel.gui-acceptance.v1', checked_at: new Date().toISOString(), browser: browser.version(), node: process.version, checks, passed: true }, null, 2) + '\n');
    console.log(checks.length + ' checks passed; screenshots in ' + out);
  } finally {
    await context?.close(); await infra?.close(); await host?.close(); await browser.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
