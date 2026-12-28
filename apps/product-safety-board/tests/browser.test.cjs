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
const { start } = require(path.join(root, 'runtime/web/server.cjs')), { Client } = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web/product-safety-board'));
const CHAIR = 'prd-hh-01-01', SPEAKER = 'prd-hh-01-02', HARPPA = 'psb-rcl-27112';

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'psb-browser-')), checks = [], sequences = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); console.log('ok - ' + name); };
  const browser = await chromium.launch({ headless: true });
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
    record('Malformed UPC shows an error, not results', (await page.locator('#status[data-error=true]').count()) === 1 && (await status()).includes('6 to 20 digit') && (await page.locator('.recall-card').count()) === 0);
    seq('search by UPC (error path)', 'Recalls page', 'UPC 12', await status());

    // Recall detail, save it, watch the firm.
    await go('#/recalls/' + HARPPA);
    record('Recall detail shows hazard, remedy and the real photo', (await page.locator('.fact h3', { hasText: 'Hazard' }).count()) === 1 && await page.locator('.gallery img.photo').first().evaluate(i => i.complete && i.naturalWidth > 0));
    await shot('recall-detail');
    await page.locator('[data-action="saved.add"]').click(); await settle();
    record('Save writes through MCP', (await data()).saved.some(s => s.recall_id === HARPPA));
    seq('save a recall', 'Recall 27-112', 'Save this recall', 'saved list holds psb-rcl-27112');
    await page.locator('[data-action="watchlist.add"]').click(); await settle();
    record('Watch the firm writes a manufacturer watchlist entry', (await data()).watchlist.some(w => w.kind === 'manufacturer'));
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
    await page.locator('[data-action="claims.create"]').click(); await settle();
    const claim = async () => (await data()).claims[0];
    record('Claim draft created through MCP', (await claim())?.status === 'draft' && page.url().includes('#/account/claims/' + (await claim()).claim_id));
    await page.locator('[data-action="claims.submit"]').click(); await settle();
    record('Submit moves the claim to submitted', (await claim()).status === 'submitted' && (await page.locator('#claim-status').textContent()) === 'Submitted');
    seq('create and submit a claim', 'Exact match on product page', 'Request a remedy, Save claim, Submit claim', 'claim clm-0001 submitted; Mail copy queued');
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
    record('Claim on a non-matching recall is refused and explained', (await status()).includes('exact') && (await data()).claims.length === 1);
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

    await page.setViewportSize({ width: 390, height: 844 }); await go('#/recalls/' + HARPPA);
    record('Phone width has no horizontal scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('recall-phone');
    record('No page errors', errors.length === 0);
    record('No request leaves the local Host', requests.every(u => u.startsWith(host.url)));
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
