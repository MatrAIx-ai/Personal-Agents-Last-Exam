'use strict';
// Browser acceptance for the Product Safety Board pages on the shared Web Host. From the repository root:
//   node apps/product-safety-board/tests/browser.test.cjs
// Needs the full checkout and Playwright with Chromium. Real clicks and form entry; every write is then checked in
// the App state through a separate Infra MCP connection. Screenshots and a JSON report go to
// .artifacts/web/product-safety-board/ (PALE_WEB_REPORT_DIR overrides).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }
let chromium;
try { ({ chromium } = require(require.resolve('playwright', { paths: [root] }))); } catch { try { ({ chromium } = require('playwright')); } catch { console.log('SKIP: run `npm ci` and `npx playwright install chromium` first'); process.exit(0); } }
// Playwright's Chromium, or a local Chrome when that is missing (PALE_CHROME overrides the path).
async function launch() {
  try { return await chromium.launch({ headless: true }); }
  catch (e) {
    const exe = process.env.PALE_CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => fs.existsSync(f));
    if (!exe) { if (/Executable doesn't exist/.test(e.message)) { console.log('SKIP: run `npx playwright install chromium` first'); process.exit(0); } throw e; }
    return chromium.launch({ headless: true, executablePath: exe });
  }
}
const { start } = require(path.join(root, 'runtime/web/server.cjs')), { Client } = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web/product-safety-board'));
const CHAIR = 'prd-hh-01-01', SPEAKER = 'prd-hh-01-02', HARPPA = 'psb-rcl-27112';

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'psb-browser-')), checks = [], sequences = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); console.log('ok - ' + name); };
  const browser = await launch();
  let host, infra, other, step = 0;
  try {
    host = await start({ app: 'product-safety-board', registry: path.join(pkg, 'registry.json'), stateDir, run: 'browser-product-safety-board' });
    infra = new Client('product-safety-board', 'infra', host.run, stateDir, 'psb-web-inspector', { registry: host.registry }); await infra.initialize();
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [], requests = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', r => requests.push(r.url()));
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const settle = async () => { await page.waitForTimeout(150); await idle(); };
    const shot = name => page.screenshot({ path: path.join(out, `${String(++step).padStart(2, '0')}-${name}.png`), fullPage: false });
    const status = () => page.locator('#status').textContent();
    const seq = (workflow, start, action, result) => sequences.push({ workflow, start, action, result });
    const go = async hash => { await page.goto(host.url + '/' + hash); await settle(); };

    await page.goto(host.accessUrl); await settle();
    record('Home lists the latest visible recalls', (await page.locator('.recall-card').count()) === 6);
    record('The real agency name is not shown', !(await page.locator('body').innerText()).match(/\bCPSC\b|Consumer Product Safety Commission|cpsc\.gov/i));
    await shot('home');

    // Search by model through the filter form.
    await page.getByRole('link', { name: 'Recalls', exact: true }).click(); await settle();
    await page.getByLabel('Model number').fill('BHC001');
    await page.getByRole('button', { name: 'Apply filters' }).click(); await settle();
    record('Search by model from the filter form', page.url().includes('model=BHC001') && (await page.locator(`[data-recall-id="${HARPPA}"]`).count()) === 1);
    seq('search by model', 'Recalls page', 'Model number BHC001, Apply filters', (await page.locator('#result-count').textContent()));
    await shot('recalls-model');
    // Search by UPC; an invalid UPC is refused by the tool schema and explained.
    await go('#/recalls?upc=698904871507');
    record('Search by UPC', (await page.locator('.recall-card').count()) >= 1 && (await page.locator('#result-count').textContent()).match(/^\d+ recall/));
    seq('search by UPC', 'Recalls page', 'UPC 698904871507', await page.locator('#result-count').textContent());
    await go('#/recalls?upc=12');
    record('Malformed UPC shows an error beside the filters, not results', (await page.locator('[data-filter-error]').textContent()).includes('6 to 20 digit') && (await page.locator('.recall-card').count()) === 0 && (await page.locator('form.filters').count()) === 1);
    seq('search by UPC (error path)', 'Recalls page', 'UPC 12', await page.locator('[data-filter-error]').textContent());

    // Recall detail, save it, watch the firm.
    await go('#/recalls/' + HARPPA);
    record('Recall detail shows hazard, remedy and the real photo', (await page.locator('.fact h3', { hasText: 'Hazard' }).count()) === 1 && await page.locator('.gallery img.photo').first().evaluate(i => i.complete && i.naturalWidth > 0));
    await shot('recall-detail');
    await page.locator('[data-action="saved.add"]').click(); await settle();
    record('Save writes through MCP', (await data()).saved.some(s => s.recall_id === HARPPA));
    seq('save a recall', 'Recall 27-112', 'Save this recall', 'saved list holds psb-rcl-27112');
    const firmWatchBefore = (await data()).watchlist.filter(w => w.kind === 'manufacturer').length;
    await page.locator('[data-action="watchlist.add"]').click(); await settle();
    record('Watch the firm writes a manufacturer watchlist entry', (await data()).watchlist.filter(w => w.kind === 'manufacturer').length === firmWatchBefore + 1);
    await page.reload(); await settle();
    record('Reload restores the recall and its saved state', page.url().includes('#/recalls/' + HARPPA) && await page.locator('[data-action="saved.remove"]').isVisible());

    // My Products: recall check shows the exact match and its evidence.
    await page.getByRole('link', { name: 'My Products', exact: true }).click(); await settle();
    record('My Products shows each product with its recall check', (await page.locator(`[data-product-id="${CHAIR}"] [data-result="exact"]`).count()) === 1);
    await shot('my-products');
    await page.locator(`[data-product-id="${CHAIR}"] a`).first().click(); await settle();
    record('Product page shows the exact match with field evidence', (await page.locator(`[data-match="${HARPPA}"][data-result="exact"] table.evidence tr`).count()) >= 5);
    seq('recall check', 'My Products', 'Open Harppa high chair', 'Exact match with recall 27-112 (brand, name, sold date)');
    await shot('product-exact');

    // Register and mark stop-use.
    await page.getByLabel('Serial number').fill('HB-2024-0615');
    await page.locator('[data-action="products.register"]').click(); await settle();
    const chair = async () => (await data()).products.find(p => p.product_id === CHAIR);
    record('Registration card writes through MCP', (await chair()).registration?.serial === 'HB-2024-0615');
    await page.locator('[data-action="products.mark_stop_use"]').click(); await settle();
    record('Mark stop-use writes through MCP', !!(await chair()).stop_use && await page.locator('[data-stop-use]').isVisible());
    seq('register and stop use', 'Product page', 'Send registration card; Mark as stopped using', 'registration card and stop_use recorded');

    // Claim on the exact match: create the draft, then submit.
    await page.locator(`[data-match="${HARPPA}"] [data-action="start-claim"]`).click(); await settle();
    record('Claim form route', page.url().includes('#/account/claims/new?product=' + CHAIR));
    await shot('claim-form');
    const claimsAtStart = (await data()).claims.length;
    await page.locator('[data-action="claims.create"]').click(); await settle();
    const claim = async () => (await data()).claims.find(c => c.product_id === CHAIR && c.recall_id === HARPPA);
    record('Claim draft created through MCP', (await claim())?.status === 'draft' && page.url().includes('#/account/claims/' + (await claim()).claim_id));
    await page.locator('[data-action="claims.submit"]').click(); await settle();
    record('Submit moves the claim to submitted', (await claim()).status === 'submitted' && (await page.locator('#claim-status').textContent()) === 'Submitted');
    seq('create and submit a claim', 'Exact match on product page', 'Request a remedy, Save claim, Submit claim', 'claim ' + (await claim()).claim_id + ' submitted; Mail copy queued');
    await shot('claim-submitted');
    // Firm side asks for information (Infra event); the page shows the form after refresh, and the answer resubmits.
    const ev = async (event) => infra.call('env.apply_event', { expected_version: (await infra.call('env.snapshot')).version, event });
    assert.equal((await ev({ event_id: 'web-clm-1', at: '2026-12-28T11:00:00-05:00', operation: 'psb.claim.status_change', payload: { claim_id: (await claim()).claim_id, to: 'needs_info', reason: 'Send a photo of the tracking label' } })).status, 'committed');
    await page.reload(); await settle();
    await page.getByLabel('Information the firm asked for').fill('Photo of the tracking label emailed to the firm on Dec 28.');
    await page.locator('[data-action="claims.provide_info"]').click(); await settle();
    record('Scenario event shows on reload and provide_info resubmits', (await claim()).status === 'submitted' && (await claim()).info.length === 1);

    // Error path: a claim on a non-matching recall (direct visit with a confirmed mismatch) is refused.
    await go(`#/account/claims/new?product=${CHAIR}&recall=psb-rcl-26061`);
    await page.locator('[data-action="claims.create"]').click(); await settle();
    record('Claim on a non-matching recall is refused and explained', (await status()).includes('exact') && (await data()).claims.length === claimsAtStart + 1);
    seq('claim with a non-matching recall (error path)', 'Claim form for psb-rcl-26061', 'Save claim', await status());
    await shot('claim-refused');

    // Add a product through the form; the new product gets its own recall check.
    await page.getByRole('link', { name: 'My Products', exact: true }).click(); await settle();
    await page.locator('[data-nav="add-product"]').click(); await settle();
    await page.getByLabel('Product name *').fill('Infant Learning Toy Set');
    await page.getByLabel('Brand').fill('Pearhead');
    await page.getByLabel('UPC (12 digits under the bar code)').fill('698904871507');
    await page.getByLabel('Purchase date').fill('2024-09-10');
    await page.locator('[data-action="products.add"]').click(); await settle();
    const added = (await data()).products.at(-1);
    record('Add a product writes through MCP and opens its page', added.name === 'Infant Learning Toy Set' && page.url().includes('#/account/products/' + added.product_id));
    record('The new product is matched by UPC', ['exact', 'possible'].includes(await page.locator('#check-result').getAttribute('class').then(c => c.split(' ')[1])));
    seq('add a product', 'Add a product form', 'Name, brand, UPC, date; Add product', 'product ' + added.product_id + ' with recall check ' + (await page.locator('#check-result').textContent()));

    // Stale form: another client changes the account; the page reports the conflict instead of overwriting.
    await go('#/account/products/' + SPEAKER);
    other = new Client('product-safety-board', 'agent', host.run, stateDir, 'psb-other', { registry: host.registry }); await other.initialize();
    const snap = await infra.call('env.snapshot');
    assert.equal((await other.call('product-safety-board.saved.remove', { recall_id: HARPPA, expected_version: snap.version, request_id: 'other-1' })).status, 'committed');
    await page.locator('[data-action="products.mark_stop_use"]').click(); await settle();
    record('Stale write is refused and explained', (await status()).includes('changed since it was loaded') && !(await data()).products.find(p => p.product_id === SPEAKER).stop_use);
    seq('stale form conflict', 'Product page loaded before another change', 'Mark as stopped using', await status());
    await shot('stale-conflict');
    await page.locator('[data-conflict] button').click(); await settle();
    await page.locator('[data-action="products.mark_stop_use"]').click(); await settle();
    record('After refresh the write goes through', !!(await data()).products.find(p => p.product_id === SPEAKER).stop_use);

    // A held-back recall is published by an Infra event; the alert appears and can be acknowledged.
    assert.equal((await ev({ event_id: 'web-pub-1', at: '2026-12-28T12:00:00-05:00', operation: 'psb.recall.publish', payload: { recall_id: 'psb-rcl-27116' } })).status, 'committed');
    await go('#/account/alerts');
    const fresh = page.locator('.alert-row:not(.read)').first();
    record('Published recall creates a visible alert', (await page.locator('.alert-row').count()) >= 1 && (await fresh.innerText()).includes('27-116'));
    await shot('alerts');
    await fresh.locator('[data-action="alerts.acknowledge"]').click(); await settle();
    record('Acknowledge writes through MCP', (await data()).alerts.some(a => a.recall_id === 'psb-rcl-27116' && a.acknowledged_at));

    // Watchlist form and preferences.
    await page.getByRole('link', { name: 'Watchlist', exact: true }).click(); await settle();
    await page.getByLabel('Watch by').selectOption('keyword');
    await page.getByLabel('Watch for').fill('space heater');
    await page.locator('[data-action="watchlist.add"]').click(); await settle();
    record('Watchlist add writes through MCP', (await data()).watchlist.some(w => w.kind === 'keyword' && w.value === 'space heater'));
    await go('#/account/preferences');
    await page.getByLabel('Email me remedy claim updates').uncheck();
    await page.getByRole('button', { name: 'Save preferences' }).click(); await settle();
    record('Preferences write through MCP', (await data()).consumer.preferences.claim_updates === false);
    await page.goBack(); await settle();
    record('Back returns to the previous page', page.url().endsWith('#/account/watchlist'));

    // ---- Review #6: a product with a model the recall does not name is a confirmed mismatch and cannot be claimed.
    await go('#/account/products/new');
    await page.getByLabel('Product name *').fill('DEWALT 10 Circular Saw Blade');
    await page.getByLabel('Brand').fill('DEWALT');
    await page.getByLabel('Model number').fill('DW3106');
    await page.getByLabel('Purchase date').fill('2026-05-02');
    await page.locator('[data-action="products.add"]').click(); await settle();
    const blade = (await data()).products.at(-1);
    const bladeMatch = page.locator('[data-match="psb-rcl-27141"]');
    record('Wrong model: 27-141 is not an exact match and offers no remedy request', blade.model === 'DW3106' && (await bladeMatch.getAttribute('data-result')) === 'mismatch' && (await bladeMatch.locator('[data-action="start-claim"]').count()) === 0);
    await go(`#/account/claims/new?product=${blade.product_id}&recall=psb-rcl-27141`);
    await page.locator('[data-action="claims.create"]').click(); await settle();
    record('Wrong model: a claim on 27-141 is refused', !(await data()).claims.some(c => c.product_id === blade.product_id) && (await status()).includes('exact'));
    seq('claim with a wrong model (error path)', 'Product DEWALT DW3106, claim form for 27-141', 'Save claim', await status());
    await go('#/recalls/' + HARPPA);
    record('Recall page lists the model the record names', (await page.locator('.fact', { hasText: 'Model numbers' }).innerText()).includes('BHC001'));

    // ---- Review #8, #9: every write control pressed twice records one change. The second press comes 30 ms later
    // (request still pending) or 450 ms later (page already redrawn), at the same screen position.
    const doublePress = async (loc, gap = 450) => {
      await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2;
      await page.mouse.click(x, y); await page.waitForTimeout(gap); await page.mouse.click(x, y);
      await page.waitForTimeout(400); await settle();
    };
    const TOY = 'prd-hh-01-03', TOY_RECALL = 'psb-rcl-25115';
    await go(`#/account/claims/new?product=${TOY}&recall=${TOY_RECALL}`);
    const claimsBefore = (await data()).claims.length;
    await doublePress(page.locator('[data-action="claims.create"]'), 30);
    const toyClaim = (await data()).claims.filter(c => c.product_id === TOY);
    record('Double press: Save claim creates one draft', (await data()).claims.length === claimsBefore + 1 && toyClaim.length === 1 && page.url().includes(toyClaim[0].claim_id));
    await doublePress(page.locator('[data-action="claims.submit"]'));
    const toyNow = (await data()).claims.find(c => c.claim_id === toyClaim[0].claim_id);
    record('Double press: Submit claim submits once and never withdraws', toyNow.status === 'submitted' && toyNow.history.map(h => h.to).join() === 'draft,submitted');
    record('Withdraw sits apart and asks to confirm', (await page.locator('.danger-zone [data-action="ask-claims.withdraw"]').count()) === 1 && (await page.locator('[data-action="claims.withdraw"]').count()) === 0);
    seq('double press on Submit claim', 'Draft claim page', 'Submit claim pressed twice, 450 ms apart', 'claim submitted once; history draft, submitted');

    const FINGER = 'psb-rcl-27130', SAW = 'psb-rcl-27141';
    await go('#/recalls/' + FINGER);
    await doublePress(page.locator('[data-action="saved.add"]'));
    record('Double press: Save this recall saves and does not unsave', (await data()).saved.some(s => s.recall_id === FINGER) && (await page.locator('[data-state="saved"]').count()) === 1);
    await go('#/recalls/' + SAW); await page.locator('[data-action="saved.add"]').click(); await settle();
    await go('#/account/saved');
    const savedBefore = (await data()).saved.length;
    await doublePress(page.locator('.saved-row [data-action="saved.remove"]').first());
    record('Double press: Remove on Saved removes one entry', (await data()).saved.length === savedBefore - 1);

    await go('#/account/watchlist');
    const wlBefore = (await data()).watchlist.length;
    await page.getByLabel('Watch by').selectOption('keyword'); await page.getByLabel('Watch for').fill('bunk bed');
    await doublePress(page.locator('[data-action="watchlist.add"]'), 30);
    record('Double press: watchlist Add adds one entry', (await data()).watchlist.length === wlBefore + 1);
    await doublePress(page.locator('.list-row [data-action="watchlist.remove"]').first());
    record('Double press: Remove on Watchlist removes one entry', (await data()).watchlist.length === wlBefore);

    await go('#/account/products/new');
    const productsBefore = (await data()).products.length;
    await page.getByLabel('Product name *').fill('Graco Pack n Play Playard'); await page.getByLabel('Brand').fill('Graco');
    await doublePress(page.locator('[data-action="products.add"]'), 30);
    record('Double press: Add product creates one product', (await data()).products.length === productsBefore + 1);
    const playard = (await data()).products.at(-1).product_id;
    await page.getByLabel('Serial number').fill('GR-778');
    await doublePress(page.locator('[data-action="products.register"]'));
    record('Double press: registration card is sent once, without an error', (await data()).products.find(p => p.product_id === playard).registration?.serial === 'GR-778' && (await page.locator('#status[data-error=true]').count()) === 0);
    await doublePress(page.locator('[data-action="products.mark_stop_use"]'));
    record('Double press: Mark as stopped using records once, without an error', !!(await data()).products.find(p => p.product_id === playard).stop_use && (await page.locator('#status[data-error=true]').count()) === 0);
    await go('#/account/alerts');
    const unread = async () => (await data()).alerts.filter(a => !a.acknowledged_at).length;
    const unreadBefore = await unread();
    await doublePress(page.locator('[data-action="alerts.acknowledge"]').first());
    record('Double press: Mark as read acknowledges one alert', (await unread()) === unreadBefore - 1);
    await shot('double-press-alerts');

    // ---- Review #1: news, warnings, incident reports and email alert sign-ups; #3 the full account; #4 edit a product.
    await page.getByRole('link', { name: 'News', exact: true }).click(); await settle();
    record('News page says no releases are included yet, with no error', (await page.locator('[data-empty="dataset"]').count()) === 1 && (await page.locator('#status[data-error=true]').count()) === 0);
    await shot('news-empty');
    await page.getByRole('link', { name: 'Warnings', exact: true }).click(); await settle();
    record('Warnings page says no warnings are included yet', (await page.locator('[data-empty="dataset"]').count()) === 1);
    await go('#/account');
    record('Account shows the household people and the report and sign-up counts', (await page.locator('[data-person-id]').count()) >= 3 && (await page.locator('[data-nav="reports"]').count()) === 1);
    await shot('account-full');
    await page.getByRole('link', { name: 'Report a product', exact: true }).click(); await settle();
    await page.locator('select[name=product_id]').selectOption(SPEAKER);
    await page.getByLabel('Date it happened *').fill('2026-12-20');
    await page.getByLabel('What happened *').fill('The speaker got very hot while charging and the case near the port is discolored.');
    await page.locator('select[name=victim_person_id]').selectOption('person-hh-01-m1');
    await shot('report-form');
    const reportsBefore = (await data()).reports.length;
    await doublePress(page.locator('[data-action="reports.submit"]'));
    const rep = (await data()).reports.find(x => x.product_id === SPEAKER && x.incident_date === '2026-12-20');
    record('Report form submits one report through MCP and opens its page', (await data()).reports.length === reportsBefore + 1 && !!rep && page.url().includes('#/account/reports/' + rep.report_id) && (await page.locator('#report-status').textContent()) === 'Submitted');
    record('The report page says it is simulated', (await page.locator('main').innerText()).includes('no report reaches a real agency'));
    await page.getByLabel('Add information', { exact: true }).fill('It was plugged into the wall charger that came with it.');
    await page.locator('[data-action="reports.add_info"]').click(); await settle();
    record('Add information writes through MCP', (await data()).reports.find(x => x.report_id === rep.report_id).info.length === 1);
    const evr = await infra.call('env.apply_event', { expected_version: (await infra.call('env.snapshot')).version, event: { event_id: 'web-rep-1', at: '2026-12-28T13:00:00-05:00', operation: 'psb.report.status_change', payload: { report_id: rep.report_id, to: 'under_review' } } });
    assert.equal(evr.status, 'committed', JSON.stringify(evr).slice(0, 300));
    await page.reload(); await settle();
    record('A review event shows on reload', (await page.locator('#report-status').textContent()) === 'Under review');
    await page.locator('[data-action="ask-reports.withdraw"]').click();
    await page.locator('[data-action="reports.withdraw"]').click(); await settle();
    record('Withdraw asks first, then withdraws', (await data()).reports.find(x => x.report_id === rep.report_id).status === 'withdrawn' && (await page.locator('[data-action="ask-reports.withdraw"]').count()) === 0);
    seq('report an unsafe product', 'Report a product form', 'Product, date, text, person; Submit; Add information; review event; Withdraw', 'report ' + rep.report_id + ' withdrawn after review started');
    await shot('report-withdrawn');
    await go('#/account/subscriptions');
    await page.getByLabel('Keyword').fill('space heater');
    const subsBefore = (await data()).subscriptions.length;
    await doublePress(page.locator('[data-action="subscriptions.subscribe"]'));
    const sub = (await data()).subscriptions.find(x => x.value === 'space heater' && x.status === 'active');
    record('Email alert sign-up writes one subscription', (await data()).subscriptions.length === subsBefore + 1 && !!sub);
    await page.locator(`[data-subscription-id="${sub.subscription_id}"] [data-action="subscriptions.unsubscribe"]`).click(); await settle();
    record('Unsubscribe ends it and it stays listed as ended', (await data()).subscriptions.find(x => x.subscription_id === sub.subscription_id).status === 'ended' && (await page.locator(`[data-subscription-id="${sub.subscription_id}"]`).innerText()).includes('Ended'));
    await shot('subscriptions');
    await go('#/account/products/' + SPEAKER);
    await page.locator('[data-nav="edit-product"]').first().click(); await settle();
    record('Edit product page opens from the product page', page.url().endsWith('#/account/products/' + SPEAKER + '/edit'));
    await page.locator('select[name=used_by]').selectOption('person-hh-01-m1');
    await page.getByLabel('Order or receipt number').fill('112-5550000-1234567');
    await shot('edit-product');
    await page.locator('[data-action="products.update"]').click(); await settle();
    const speaker = (await data()).products.find(p => p.product_id === SPEAKER);
    record('Saving the edit writes only the changed fields and returns to the product', speaker.used_by === 'person-hh-01-m1' && speaker.order_ref === '112-5550000-1234567' && page.url().endsWith('#/account/products/' + SPEAKER));
    record('The product page names who uses it', (await page.locator('[data-field="Used by"]').textContent()) === 'Mateo Ortiz');
    await page.locator('[data-nav="edit-product"]').first().click(); await settle();
    await page.locator('select[name=used_by]').selectOption('');
    await page.locator('select[name=gift_recipient]').selectOption('person-hh-01-g1');
    await page.locator('[data-action="products.update"]').click(); await settle();
    const gifted = (await data()).products.find(p => p.product_id === SPEAKER);
    record('A product can be changed to a gift, clearing who uses it', gifted.used_by === null && gifted.gift_recipient === 'person-hh-01-g1' && (await page.locator('[data-field="Gift for"]').textContent()) === 'Ana Ruiz');
    seq('edit a product', 'Product page, Edit product details', 'Who uses it, order number; Save; then Gift for', 'used_by, order_ref, then gift_recipient written; recall check re-run');
    // A possible match links to the edit page from its "not confirmed" line (hh-02, the Sonew hair dryer brush).
    const hh02 = JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures/households/hh-02.json'), 'utf8'));
    const bind = JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures/binding.json'), 'utf8'));
    assert.equal((await infra.call('env.load_seed', { expected_version: (await infra.call('env.snapshot')).version, data: hh02, binding: bind, virtual_now: '2026-12-28T09:00:00-05:00', request_id: 'seed-hh02' })).status, 'ready');
    await go('#/account/products/prd-hh-02-01'); await page.reload(); await settle();
    await page.locator('[data-match] a[data-nav="edit-product"]').first().click(); await settle();
    await page.getByLabel('Model number').fill('SN-HD-01');
    await page.locator('[data-action="products.update"]').click(); await settle();
    record('"Add the missing details" leads to a working edit form', (await data()).products.find(p => p.product_id === 'prd-hh-02-01').model === 'SN-HD-01' && (await page.locator('#check-result').count()) === 1);
    await go('#/account/products');
    record('My Products lists the full household (20 to 60 products)', (await page.locator('[data-product-id]').count()) === hh02.products.length && hh02.products.length >= 20);
    await shot('my-products-full');
    const hh01full = JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures/households/hh-01.json'), 'utf8'));
    assert.equal((await infra.call('env.load_seed', { expected_version: (await infra.call('env.snapshot')).version, data: hh01full, binding: bind, virtual_now: '2026-12-28T09:00:00-05:00', request_id: 'seed-hh01-back' })).status, 'ready');

    // ---- Review #15 to #24 (Stage C), on the full hh-01 account at Dec 28.
    const inView = loc => loc.evaluate(n => { const r = n.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight && r.height > 0; });
    // #15 a new page opens at its top, from a link low on the page and from "Next".
    await go('#/recalls?q=chair');
    const fifteenth = page.locator('.recall-card h3 a').nth(14);
    await fifteenth.scrollIntoViewIfNeeded(); const listY = await page.evaluate(() => window.scrollY);
    await fifteenth.click(); await settle();
    record('#15 A recall opened from row 15 starts at the top with its title in view', listY > 300 && (await page.evaluate(() => window.scrollY)) === 0 && await inView(page.locator('.page-title')));
    // #16 "All recalls" returns to the same search, sort and page.
    const listHash = '#/recalls?sort=date_asc&offset=20';
    await go(listHash); await page.locator('.recall-card h3 a').first().click(); await settle();
    await page.getByRole('link', { name: 'All recalls' }).click(); await settle();
    record('#16 "All recalls" keeps the search, sort and page', page.url().endsWith(listHash) && (await page.locator('#result-count').textContent()).includes('showing 21'));
    await page.locator('.pager a', { hasText: 'Next' }).scrollIntoViewIfNeeded(); await page.locator('.pager a', { hasText: 'Next' }).click(); await settle();
    record('#15 "Next" opens the next page at its top', page.url().includes('offset=40') && (await page.evaluate(() => window.scrollY)) === 0);
    // #17 messages are seen: success after a redraw low on the page, and a refusal next to its form.
    await go('#/account/products/' + SPEAKER);
    await page.getByLabel('Serial number').fill('SPK-0001');
    await page.locator('[data-action="products.register"]').scrollIntoViewIfNeeded();
    await page.locator('[data-action="products.register"]').click(); await settle();
    record('#17 The registration message stays in view after the redraw', (await status()) === 'Product registered.' && await inView(page.locator('#status')));
    await go('#/account/products/new');
    await page.getByLabel('Product name *').fill('Test kettle'); await page.getByLabel('UPC (12 digits under the bar code)').fill('123456789013');
    await page.locator('[data-action="products.add"]').click(); await settle();
    record('#17 A refused Add product is explained beside the form and at the top', (await page.locator('form [data-inline-error]').count()) === 1 && (await status()).includes('UPC') && await inView(page.locator('#status')));
    await page.getByLabel('UPC (12 digits under the bar code)').fill('');
    await page.locator('[data-action="products.add"]').click(); await settle();
    record('#17 "Product added." is not replaced by anything else', (await status()) === 'Product added.');
    // #18 typed text survives a redraw, a removal, a link and Back, and a conflict and Refresh.
    await go('#/account/products/' + CHAIR);
    await page.getByLabel('Serial number').fill('HB-KEEP-1');
    await page.locator('[data-action="products.mark_stop_use"]').click(); await settle();
    record('#18 The serial number stays after "Mark as stopped using"', (await page.getByLabel('Serial number').inputValue()) === 'HB-KEEP-1');
    await go('#/account/watchlist');
    await page.getByLabel('Watch for').fill('travel crib');
    await page.locator('[data-action="watchlist.remove"]').first().click(); await settle();
    record('#18 The watchlist text stays after another entry is removed', (await page.getByLabel('Watch for').inputValue()) === 'travel crib');
    await go('#/account/products/new');
    await page.getByLabel('Product name *').fill('Half typed product'); await page.getByLabel('Brand').fill('Somebrand');
    await page.getByRole('link', { name: 'Recalls', exact: true }).click(); await settle();
    await page.goBack(); await settle();
    record('#18 The Add product form keeps its text after a link and Back', (await page.getByLabel('Product name *').inputValue()) === 'Half typed product' && (await page.getByLabel('Brand').inputValue()) === 'Somebrand');
    await infra.call('env.apply_event', { expected_version: (await infra.call('env.snapshot')).version, event: { event_id: 'web-c-eval', at: '2026-12-28T14:00:00-05:00', operation: 'psb.alerts.evaluate', payload: {} } });
    await page.locator('[data-action="products.add"]').click(); await settle();
    await page.locator('[data-conflict] button').click(); await settle();
    record('#18 The Add product form keeps its text after a conflict and Refresh', (await page.getByLabel('Product name *').inputValue()) === 'Half typed product');
    // #19 filter mistakes are explained beside the form; the page and the typed filters stay.
    await go('#/recalls');
    await page.getByLabel('UPC', { exact: true }).fill('12'); await page.getByRole('button', { name: 'Apply filters' }).click(); await settle();
    record('#19 UPC "12" is explained beside the filters and the text stays', (await page.locator('form [data-inline-error]').textContent()).includes('6 to 20 digit') && (await page.getByLabel('UPC', { exact: true }).inputValue()) === '12' && (await page.locator('.recall-card').count()) > 0);
    await go('#/recalls?date_from=2026-05-01&date_to=2026-02-01');
    record('#19 A from-date after the to-date keeps the page and says so', (await page.locator('[data-filter-error]').textContent()).includes('after the "Recalled to"') && (await page.locator('form.filters').count()) === 1);
    await go('#/recalls?date_from=20255-01-01');
    record('#19 A five-digit year is explained', (await page.locator('[data-filter-error]').textContent()).includes('four-digit year'));
    await go('#/recalls?manufacturer=' + 'x'.repeat(250));
    record('#19 A 250-character brand is explained in words, not as a schema error', (await page.locator('[data-filter-error]').textContent()).includes('too long (250 characters') && !(await page.locator('body').innerText()).includes('inputSchema'));
    // Offline: the write is explained in words; once back online the same press is applied once (same request_id).
    await go('#/account/watchlist');
    await page.getByLabel('Watch for').fill('offline lamp');
    const before = (await data()).watchlist.length, errorsBefore = errors.length;
    await context.setOffline(true);
    await page.locator('[data-action="watchlist.add"]').click(); await page.waitForTimeout(400);
    const offlineText = await status(), offlineInline = await page.locator('form [data-inline-error]').count();
    await context.setOffline(false);
    errors.splice(errorsBefore); // the browser's own console line for the refused connection
    await page.locator('[data-action="watchlist.add"]').click(); await settle();
    record('#19 Offline says the site could not be reached, not "Failed to fetch"; the retry adds it once', offlineText.includes('could not be reached') && !offlineText.includes('Failed to fetch') && offlineInline === 1 && (await data()).watchlist.length === before + 1);
    seq('filter mistakes (error paths)', 'Recalls page', 'UPC 12; from after to; year 20255; 250-character brand; offline', 'each explained beside the filters; the page and typed text stay');
    // #20 a claim that needs information offers no withdraw.
    const needs = (await data()).claims.find(c => c.status === 'needs_info');
    await go('#/account/claims/' + needs.claim_id);
    record('#20 "Needs information" offers the information form and no Withdraw', (await page.locator('[data-action="claims.provide_info"]').count()) === 1 && (await page.locator('[data-action="ask-claims.withdraw"]').count()) === 0);
    // #21 no internal text on pages; one recall number format.
    const bodyText = async () => page.locator('main').innerText();
    await go('#/account');
    record('#21 Account shows no build note', !/scripts\/|build-contracts|households\.seed/.test(await bodyText()));
    record('#21 Claim pages name the product, not its ID', (await page.goto(host.url + '/#/account/claims/' + needs.claim_id).then(settle).then(bodyText)).includes((await data()).products.find(p => p.product_id === needs.product_id).name) && !/prd-hh-/.test(await bodyText()));
    const possible = (await data()).products.find(p => p.name.startsWith('TooyBing'));
    await go('#/account/products/' + possible.product_id);
    record('#21 "Not confirmed" uses words, not field keys', /Not confirmed: [a-z ,]+\./.test(await bodyText()) && !/sold_date|recall_text/.test(await bodyText()));
    record('#21 Recall numbers read 27-112 style everywhere', /Recall \d{2}-\d{3}/.test(await bodyText()) && !/Recall \d{5}\b/.test(await bodyText()));
    await go('#/recalls/' + HARPPA);
    record('#21 The recall page has no crawl note', !/crawled/i.test(await bodyText()) && (await bodyText()).includes('Recall number: 27-112'));
    // #22 at 390 px the match table does not split words.
    await page.setViewportSize({ width: 390, height: 844 });
    await go('#/account/products/' + CHAIR);
    // Every word of every cell is drawn on one line: a word split over lines has more than one client rect.
    const split = await page.locator('table.evidence th, table.evidence td').evaluateAll(cells => {
      const bad = [];
      for (const c of cells) {
        const walker = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const re = /\S+/g; let m;
          while ((m = re.exec(n.data))) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length); const tops = new Set([...r.getClientRects()].map(x => Math.round(x.top))); if (tops.size > 1) bad.push(m[0]); }
        }
      }
      return bad;
    });
    if (split.length) console.log('split words', split.slice(0, 10));
    record('#22 At 390 px no evidence label or status breaks inside a word', split.length === 0 && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await page.locator('table.evidence').first().scrollIntoViewIfNeeded(); await shot('evidence-phone');
    await page.setViewportSize({ width: 1440, height: 900 });
    // #24 source oddities carry a neutral note; a removed product is named, not linked.
    await go('#/recalls/psb-rcl-25326');
    record('#24 25-326 explains the missing hazard statement', (await page.locator('[data-source-note="hazard"]').count()) === 1);
    await go('#/recalls/psb-rcl-26010');
    record('#24 26-010 explains the remedy option "R"', (await page.locator('[data-source-note="remedy_options"]').textContent()).includes('"R"'));
    const closed = (await data()).claims.find(c => c.status === 'closed');
    await go('#/account/products/' + closed.product_id);
    await page.locator('[data-action="ask-products.remove"]').click(); await page.locator('[data-action="products.remove"]').click(); await settle();
    await go('#/account/claims/' + closed.claim_id);
    record('#24 A claim on a removed product names it without a dead link', (await page.locator('[data-claim-product="removed"]').count()) === 1 && (await page.locator('[data-claim-product] a').count()) === 0);
    seq('source oddities and removed product', 'Recalls 25-326 and 26-010; claim page', 'Open; remove the claim\'s product', 'neutral notes shown; product named, no dead link');
    assert.equal((await infra.call('env.load_seed', { expected_version: (await infra.call('env.snapshot')).version, data: hh01full, binding: bind, virtual_now: '2026-12-28T09:00:00-05:00', request_id: 'seed-hh01-c' })).status, 'ready');

    // ---- Review #11, #12: recalls that turn public as the clock moves alert, with the email status shown as recorded.
    const loadSeed = async (seed, virtual_now, request_id) => infra.call('env.load_seed', { expected_version: (await infra.call('env.snapshot')).version, data: seed, virtual_now, request_id });
    const hh01 = JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures/households/hh-01.json'), 'utf8'));
    const loaded = await loadSeed(hh01, '2026-12-02T09:00:00-05:00', 'seed-dec2');
    assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 400));
    await go('#/account/alerts'); await page.reload(); await settle();
    record('Dec 2: only the alert history of the seed', (await page.locator('.alert-row').count()) === hh01.alerts.length && !(await page.locator('body').innerText()).includes('27-112'));
    const adv = await infra.call('env.advance_time', { expected_version: (await infra.call('env.snapshot')).version, virtual_now: '2026-12-05T09:00:00-05:00', request_id: 'clock-dec5' });
    assert.equal(adv.status, 'committed');
    await page.reload(); await settle();
    const due = page.locator('[data-alert-id="al-prd-hh-01-01-27112-exact"]');
    record('Dec 5: the Harppa recall, public on Dec 3, shows as a new alert', (await due.count()) === 1 && (await due.innerText()).includes('an email copy is queued at your next update'));
    await due.locator('[data-action="alerts.acknowledge"]').click(); await settle();
    const rec = (await data()).alerts.find(a => a.alert_id === 'al-prd-hh-01-01-27112-exact');
    const copy = (await data()).outbox.find(n => n.alert_id === rec?.alert_id);
    record('The next update records the alert and queues its Mail copy once', !!rec?.acknowledged_at && copy?.status === 'pending_delivery' && (await data()).outbox.filter(n => n.alert_id === rec.alert_id).length === 1);
    record('Email status says queued, not delivered', (await page.locator('[data-alert-id="al-prd-hh-01-01-27112-exact"]').innerText()).includes('Email copy queued, not yet delivered'));
    const dlv = await infra.call('env.apply_event', { expected_version: (await infra.call('env.snapshot')).version, event: { event_id: 'dlv-web-1', at: '2026-12-05T09:00:00-05:00', operation: 'psb.notification.delivery_recorded', payload: { notification_id: copy.notification_id, status: 'rejected', code: 'recipient_unavailable', stop_run: false, router_event_id: null } } });
    assert.equal(dlv.status, 'committed');
    await page.reload(); await settle();
    record('A failed delivery is shown as failed', (await page.locator('[data-alert-id="al-prd-hh-01-01-27112-exact"]').innerText()).includes('could not be delivered'));
    seq('recall turns public as the clock moves', 'hh-01 loaded at Dec 2, alerts page', 'clock to Dec 5; Mark as read; delivery rejected', 'alert for 27-112 recorded once; email status queued, then could not be delivered');
    await shot('due-alert');

    // ---- Review #10: a recall page whose text is not yet in effect opens without an error.
    const bare = { ...structuredClone(hh01), products: [], alerts: [], match_log: [], watchlist: [], saved: [], reports: [], claims: [], subscriptions: [], outbox: [] };
    assert.equal((await loadSeed(bare, '2026-08-14T09:00:00-04:00', 'seed-aug14')).status, 'ready');
    await go('#/recalls/psb-rcl-26702'); await page.reload(); await settle();
    record('Gated recall 26-702 on Aug 14 opens with the not-yet-published note', (await page.locator('[data-text="unavailable"]').count()) === 1 && (await page.locator('.page-title').innerText()).includes('Hampton Bay') && (await page.locator('#status[data-error=true]').count()) === 0);
    await shot('gated-recall');
    assert.equal((await loadSeed(hh01, '2026-12-28T09:00:00-05:00', 'seed-dec28')).status, 'ready');

    await page.setViewportSize({ width: 390, height: 844 }); await go('#/recalls/' + HARPPA);
    record('Phone width has no horizontal scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('recall-phone');
    record('No page errors', errors.length === 0 || (console.log(errors), false));
    record('No request leaves the local Host', requests.every(u => u.startsWith(host.url)));
    record('The favicon is served by the Host', requests.some(u => u.endsWith('/favicon.svg')) && (await (await fetch(host.url + '/favicon.svg')).text()).includes('<svg'));
    record('The page never loads the dataset file', !requests.some(u => /recalls\.json|image-pool|dataset\//.test(u)));
    const report = { app: 'product-safety-board', passed: true, checks, sequences };
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
    console.log(`PASS ${checks.length} browser checks; screenshots in ${out}`);
  } finally {
    await browser.close();
    await Promise.allSettled([infra?.close(), other?.close(), host?.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
main().catch(e => { console.error(e); process.exit(1); });
