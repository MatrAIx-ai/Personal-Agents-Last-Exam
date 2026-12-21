'use strict';
// Browser acceptance for America Daily's web pages through the shared Web Host. From the repository root:
//   node apps/america-daily/tests/browser.test.cjs
// Needs the full checkout and Playwright with Chromium. Real clicks and form entry; every write is checked in
// the App state through a separate Infra MCP connection. Screenshots and a JSON report go to
// .artifacts/web/america-daily/ (PALE_WEB_REPORT_DIR overrides).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }
let chromium;
try { ({ chromium } = require(require.resolve('playwright', { paths: [root] }))); } catch { try { ({ chromium } = require('playwright')); } catch { console.log('SKIP: run `npm ci` and `npx playwright install chromium` first'); process.exit(0); } }
const { start } = require(path.join(root, 'runtime/web/server.cjs')), { Client } = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web/america-daily'));
const CDC = 'ad-art-bb09491640';

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'america-daily-browser-')), checks = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); console.log('ok - ' + name); };
  const browser = await chromium.launch({ headless: true });
  let host, infra, other, step = 0;
  try {
    host = await start({ app: 'america-daily', registry: path.join(pkg, 'registry.json'), stateDir, run: 'browser-america-daily' });
    infra = new Client('america-daily', 'infra', host.run, stateDir, 'america-daily-web-inspector', { registry: host.registry }); await infra.initialize();
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const settle = async () => { await page.waitForTimeout(150); await idle(); };
    const shot = name => page.screenshot({ path: path.join(out, `${String(++step).padStart(2, '0')}-${name}.png`), fullPage: false });
    const status = () => page.locator('#status').textContent();

    await page.goto(host.accessUrl); await settle();
    record('Home shows the captured Dec 14 front', (await page.locator('.lead h2').textContent()).includes('Video shows why a whole police department resigned'));
    record('The real publication name is not shown', !(await page.locator('body').innerText()).match(/USA TODAY|usatoday/i));
    await shot('home');

    await page.getByRole('link', { name: 'Travel', exact: true }).click(); await settle();
    record('Section route from navigation', page.url().endsWith('#/section/travel') && (await page.locator('h2.block-title').textContent()) === 'Travel');
    await shot('travel-front');

    await page.getByRole('link', { name: 'Search', exact: true }).click(); await settle();
    await page.getByRole('searchbox', { name: 'Search' }).fill('measles alert');
    await page.getByRole('button', { name: 'Search', exact: true }).click(); await settle();
    record('Search through the form', (await page.locator('#result-count').textContent()).startsWith('1 result'));
    await page.locator(`[data-article-id="${CDC}"] h3 a`).click(); await settle();
    record('Article page shows the captured body', (await page.locator('article.full .body p').count()) > 5);
    await shot('article');

    await page.locator('[data-action="saved.add"]').click(); await settle();
    record('Save writes through MCP', (await data()).saved.some(s => s.article_id === CDC));
    const reads = (await data()).history.length;
    await page.locator('[data-action="history.record"]').click(); await settle();
    record('Mark as read writes one history entry', (await data()).history.length === reads + 1 && (await data()).history.at(-1).article_id === CDC);
    await page.locator('[data-action="topics.follow"]').click(); await settle();
    record('Follow topic writes through MCP', (await data()).topics.some(t => t.topic_id === 'topic-health'));
    await page.reload(); await settle();
    record('Reload restores the article and its saved state', page.url().includes('#/article/' + CDC) && await page.locator('[data-action="saved.remove"]').isVisible());

    // Stale view: another client changes the account; the page reports the conflict instead of overwriting.
    other = new Client('america-daily', 'agent', host.run, stateDir, 'america-daily-other', { registry: host.registry }); await other.initialize();
    const snap = await infra.call('env.snapshot');
    assert.equal((await other.call('america-daily.saved.remove', { article_id: CDC, expected_version: snap.version, request_id: 'other-1' })).status, 'committed');
    await page.locator('[data-action="saved.remove"]').click(); await settle();
    record('Stale write is refused and explained', (await status()).includes('changed since it was loaded'));
    await shot('stale-conflict');
    await page.getByRole('button', { name: 'Refresh' }).click(); await settle();
    record('Refresh shows the current state', await page.locator('[data-action="saved.add"]').isVisible());

    await page.locator('[data-nav="subscription"]').click(); await settle();
    record('Subscription route', page.url().endsWith('#/subscription') && (await page.locator('#sub-status').textContent()) === 'Introductory offer');
    await page.locator('[data-action="subscription.set_auto_renew"]').click(); await settle();
    record('Auto-renew off writes through MCP', (await data()).subscription.auto_renew === false && (await page.locator('#auto-renew').textContent()) === 'Off');
    await page.locator('[data-action="cancel-preview"]').click();
    await page.locator('dialog [data-action="confirm-cancel"]').waitFor();
    await shot('cancel-confirm');
    await page.locator('dialog [data-action="confirm-cancel"]').click(); await settle();
    record('Cancel writes cancel_pending', (await data()).subscription.status === 'cancel_pending');
    await page.reload(); await settle();
    record('Reload restores the subscription page', (await page.locator('#sub-status').textContent()) === 'Cancels at period end');
    await page.locator('[data-action="subscription.resume"]').click(); await settle();
    record('Resume restores the trial', (await data()).subscription.status === 'trial');
    await shot('subscription');

    await page.locator('[data-nav="account"]').click(); await settle();
    await page.getByLabel('Text size').selectOption('large');
    await page.getByRole('button', { name: 'Save preferences' }).click(); await settle();
    record('Preferences write through MCP', (await data()).reader.preferences.text_size === 'large');
    await page.goBack(); await settle();
    record('Back returns to the previous page', page.url().endsWith('#/subscription'));

    await page.setViewportSize({ width: 390, height: 844 }); await page.goto(host.url + '/#/'); await settle();
    record('Phone width has no horizontal scroll', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await shot('home-phone');
    record('No page errors', errors.length === 0);
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ app: 'america-daily', passed: true, checks }, null, 2));
    console.log(`PASS ${checks.length} browser checks; screenshots in ${out}`);
  } finally {
    await browser.close();
    await Promise.allSettled([infra?.close(), other?.close(), host?.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
main().catch(e => { console.error(e); process.exit(1); });
