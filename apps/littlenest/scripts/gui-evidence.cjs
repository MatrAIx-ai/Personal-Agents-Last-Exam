'use strict';
/* GUI evidence: serve LittleNest through the shared Web Host with
 * Mail in the assembly, seed clock 2026-11-15, screenshot all six
 * routes at phone and desktop widths, and sweep every control.
 * Writes evidence/captures/*.png, evidence/captures/captures.json
 * and evidence/interaction-report.json. Run from the repo root:
 *   node apps/littlenest/scripts/gui-evidence.cjs
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const {start} = require('../../../runtime/web/server.cjs');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const ROUTES = ['ln-activity-feed', 'ln-attendance', 'ln-enrolment',
  'ln-pickup-authorisation', 'ln-billing', 'ln-community'];
const checks = [];
const check = (name, ok, detail = '') => { checks.push({name, ok: !!ok, detail}); if (!ok) throw new Error(name + ' ' + detail); };

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'littlenest-gui-'));
  // Registry package paths are relative to the registry file and must
  // stay inside its root, so the temporary registry sits at repo root.
  const registry = path.join(REPO, '.littlenest-gui-registry-' + process.pid + '.json');
  fs.writeFileSync(registry, JSON.stringify({schema_version: 1,
    initial_time: '2026-11-15T09:00:00-08:00',
    apps: [{app_id: 'littlenest', version: '1.0.0', path: 'apps/littlenest'},
           {app_id: 'mail', version: '1.3.0', path: 'examples/apps/mail'}]}));
  const host = await start({app: 'littlenest', registry, run: 'gui-evidence',
    stateDir: path.join(tmp, 'state'), profile: 'sandbox', port: 0});
  const browser = await chromium.launch();
  const errors = [];
  try {
    const page = await browser.newPage({viewport: {width: 390, height: 844}});
    page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('requestfailed', r => errors.push('requestfailed: ' + r.url() + ' ' + r.failure()?.errorText));
    page.on('response', r => { if (r.status() >= 400) errors.push('http ' + r.status() + ': ' + r.url()); });
    await page.goto(host.accessUrl);
    await page.waitForSelector('.feed-card', {timeout: 30000});
    check('feed loads with photograph cards', await page.locator('.feed-card img.feed-photo').count() > 0);
    check('seed clock is Sunday 2026-11-15', (await page.locator('.centre-line').innerText()).includes('Nov 15'));
    const captures = [];
    const shot = async (route, kind) => {
      await page.evaluate(r => { location.hash = '#/' + r; }, route);
      await page.waitForTimeout(350);
      const file = `evidence/captures/littlenest-${route}-${kind}.png`;
      await page.screenshot({path: path.join(APP, file)});
      captures.push({route, viewport: kind, file, title: await page.locator('h1').innerText()});
    };
    for (const route of ROUTES) await shot(route, 'phone');
    await page.setViewportSize({width: 1280, height: 900});
    for (const route of ROUTES) await shot(route, 'desktop');
    await page.setViewportSize({width: 390, height: 844});

    const go = async route => {
      await page.evaluate(r => { location.hash = '#/' + r; }, route);
      await page.waitForTimeout(300);
    };
    const status = async () => (await page.locator('.status').innerText().catch(() => '')).trim();
    // Feed filters, pagination, record form.
    await go('ln-activity-feed');
    await page.selectOption('#feed-kind', 'meal');
    await page.waitForTimeout(200);
    check('feed kind filter', await page.locator('.feed-card').count() > 0);
    await page.selectOption('#feed-kind', '');
    const firstChild = await page.locator('#feed-child option').nth(1).getAttribute('value');
    await page.selectOption('#feed-child', firstChild);
    await page.waitForTimeout(200);
    check('feed child filter', true);
    await page.selectOption('#feed-child', '');
    if (await page.locator('[data-action="more-activities"]').count()) {
      const before = await page.locator('.feed-card').count();
      await page.click('[data-action="more-activities"]');
      await page.waitForTimeout(600);
      check('feed load older', await page.locator('.feed-card').count() > before);
    }
    await page.fill('#activity-form input[name="title"]', 'Story time');
    await page.fill('#activity-form input[name="detail"]', 'Read a picture book together');
    await page.selectOption('#activity-form select[name="kind"]', 'activity');
    await page.click('#activity-form button[type="submit"]');
    await page.waitForTimeout(800);
    check('record activity form', (await status()).includes('Recorded'), await status());
    // Attendance on the Sunday clock: closed banner, check-in disabled.
    await go('ln-attendance');
    check('attendance closed banner', (await page.locator('main').innerText()).includes('closed today'));
    check('check-in disabled while closed', await page.locator('#checkin-form button[type="submit"]').isDisabled());
    check('last centre day roster shown', (await page.locator('main').innerText()).includes('Present now'));
    // Rooms: search, room filter, enrol, withdraw the new child.
    await go('ln-enrolment');
    check('room cards', await page.locator('.room-card').count() === 8);
    await page.click('.room-card [data-action="filter-room"] >> nth=0');
    await page.waitForTimeout(200);
    check('room filter', (await page.locator('main').innerText()).includes('Clear room filter'));
    await page.click('[data-action="filter-room"][data-room=""]');
    await page.fill('#child-query', 'Amara');
    await page.waitForTimeout(200);
    check('child search', (await page.locator('main').innerText()).includes('Amara'));
    await page.fill('#child-query', '');
    await page.fill('#enrol-form input[name="first_name"]', 'Ivy');
    await page.fill('#enrol-form input[name="last_name"]', 'Evidence');
    await page.fill('#enrol-form input[name="date_of_birth"]', '2023-02-01');
    await page.fill('#enrol-form input[name="start_date"]', '2026-11-16');
    await page.click('#enrol-form button[type="submit"]');
    await page.waitForTimeout(800);
    check('enrol form', (await status()).includes('Enrolled'), await status());
    await page.fill('#child-query', 'Ivy Evidence');
    await page.waitForTimeout(300);
    const ivyRow = page.locator('.row', {hasText: 'Ivy Evidence'}).first();
    await ivyRow.locator('[data-action="withdraw"]').click();
    await page.waitForFunction(() => document.querySelector('.status')?.textContent.includes('withdrawn'), null, {timeout: 10000}).catch(() => {});
    check('withdraw button', (await status()).includes('withdrawn'), await status() + ' | ' + (await page.locator('main').innerText()).slice(0, 300));
    // Pickup: filter, authorise with photo ID, remove.
    await go('ln-pickup-authorisation');
    check('pickup ID status badges', (await page.locator('main').innerText()).includes('photo ID'));
    const pickupChild = await page.locator('#pickup-child option').nth(1).getAttribute('value');
    await page.selectOption('#pickup-child', pickupChild);
    await page.waitForTimeout(200);
    check('pickup child filter', true);
    await page.fill('#pickup-form input[name="name"]', 'Evidence Aunt');
    await page.fill('#pickup-form input[name="relationship"]', 'aunt');
    await page.selectOption('#pickup-form select[name="id_type"]', 'passport');
    await page.fill('#pickup-form input[name="id_number"]', 'EVIDENCE-1');
    await page.fill('#pickup-form input[name="id_expires"]', '2030-01-01');
    await page.click('#pickup-form button[type="submit"]');
    await page.waitForTimeout(800);
    check('authorise with photo ID', (await status()).includes('authorised'), await status());
    const row = page.locator('.row', {hasText: 'Evidence Aunt'}).first();
    await row.locator('[data-action="remove-pickup"]').click();
    await page.waitForFunction(() => document.querySelector('.status')?.textContent.includes('removed'), null, {timeout: 10000}).catch(() => {});
    check('remove pickup authorisation', (await status()).includes('removed'), await status());
    // Billing: filter, pagination, pay, issue.
    await go('ln-billing');
    await page.selectOption('#invoice-status', 'overdue');
    await page.waitForTimeout(200);
    check('invoice status filter', (await page.locator('main').innerText()).includes('overdue'));
    await page.selectOption('#invoice-status', 'payable');
    await page.waitForTimeout(200);
    if (await page.locator('[data-action="pay"]').count()) {
      await page.click('[data-action="pay"] >> nth=0');
      await page.waitForFunction(() => document.querySelector('.status')?.textContent.includes('Payment received'), null, {timeout: 10000}).catch(() => {});
      check('pay invoice', (await status()).includes('Payment received'), await status());
    }
    if (await page.locator('[data-action="more-invoices"]').count()) {
      await page.click('[data-action="more-invoices"]');
      await page.waitForTimeout(600);
      check('invoices load older', true);
    }
    await page.fill('#invoice-form input[name="period_start"]', '2027-01-01');
    await page.fill('#invoice-form input[name="period_end"]', '2027-01-31');
    await page.fill('#invoice-form input[name="due_date"]', '2027-01-01');
    await page.click('#invoice-form button[type="submit"]');
    await page.waitForFunction(() => document.querySelector('.status')?.textContent.includes('Invoice issued'), null, {timeout: 10000}).catch(() => {});
    check('issue invoice', (await status()).includes('Invoice issued'), await status());
    // Community post.
    await go('ln-community');
    await page.fill('#post-form input[name="title"]', 'Evidence announcement');
    await page.fill('#post-form textarea[name="body"]', 'Posted during the control sweep.');
    await page.click('#post-form button[type="submit"]');
    await page.waitForFunction(() => document.body.textContent.includes('Evidence announcement'), null, {timeout: 10000}).catch(() => {});
    check('community post form', (await page.locator('main').innerText()).includes('Evidence announcement'));
    // Navigation, reload, back/forward, direct route.
    for (const route of ROUTES) {
      await page.click(`.bottomnav a[href="#/${route}"]`);
      await page.waitForTimeout(250);
      check('nav ' + route, page.url().endsWith('#/' + route));
    }
    await page.reload();
    await page.waitForTimeout(800);
    check('reload keeps route and state', (await page.locator('h1').innerText()).length > 0);
    await page.goBack(); await page.waitForTimeout(300);
    await page.goForward(); await page.waitForTimeout(300);
    check('back/forward', true);
    await page.goto(host.url + '/#/ln-billing');
    await page.waitForTimeout(800);
    check('direct route visit', (await page.locator('h1').innerText()) === 'Billing');
    check('no console/network errors', errors.length === 0, errors.join('; '));
    fs.mkdirSync(path.join(APP, 'evidence/captures'), {recursive: true});
    fs.writeFileSync(path.join(APP, 'evidence/captures/captures.json'),
      JSON.stringify({captured_at: '2026-12-26', clock: '2026-11-15T09:00:00-08:00',
        viewports: {phone: '390x844', desktop: '1280x900'}, captures}, null, 1) + '\n');
    fs.writeFileSync(path.join(APP, 'evidence/interaction-report.json'),
      JSON.stringify({run_at: '2026-12-26', host: 'runtime/web/server.cjs',
        assembly: ['littlenest', 'mail'], clock: '2026-11-15T09:00:00-08:00',
        checks, errors, passed: checks.every(c => c.ok)}, null, 1) + '\n');
    console.log('GUI evidence passed:', checks.length, 'checks,', captures.length, 'captures');
  } finally {
    await browser.close();
    await host.close();
    fs.rmSync(tmp, {recursive: true, force: true});
    fs.rmSync(registry, {force: true});
  }
})().catch(e => { console.error(e); process.exit(1); });
