'use strict';
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { start } = require('../../../runtime/web/server.cjs');
const { Client } = require('../../../runtime/client.cjs');
const root = path.resolve(__dirname, '../../..');
async function run() {
  require('../examples/verify-dependencies.cjs').verify();
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'mendline-accessibility-'));
  let browser; const results = [];
  try {
    browser = await chromium.launch({ headless: true, ...(process.env.PALE_BROWSER_EXECUTABLE ? { executablePath: process.env.PALE_BROWSER_EXECUTABLE } : {}) });
    for (const width of [320, 390, 768, 1440]) {
      let host, infra, page;
      try {
        host = await start({ app: 'mendline', registry: path.join(root, 'mendline.registry.json'), run: 'accessibility-' + width, stateDir: temp });
        infra = new Client('mendline', 'infra', host.run, temp, 'accessibility-inspector', { registry: host.registry }); await infra.initialize();
        page = await browser.newPage({ viewport: { width, height: 900 } }); page.setDefaultTimeout(8000);
        const errors = []; page.on('pageerror', e => errors.push(e.message));
        await page.goto(host.accessUrl); await page.getByRole('button', { name: 'Create repair', exact: true }).waitFor();
        const checks = [];
        const noOverflow = async (label) => {
          const dimensions = await page.evaluate(() => ({ viewport: innerWidth, page: document.documentElement.scrollWidth }));
          assert.ok(dimensions.page <= dimensions.viewport + 1, `${width}/${label}: ${JSON.stringify(dimensions)}`); checks.push(label + ': no horizontal overflow');
        };
        const focus = async (locator) => {
          for (let n = 0; n < 80; n++) {
            if (await locator.evaluate(e => document.activeElement === e)) {
              assert.ok(await locator.evaluate(e => getComputedStyle(e).outlineStyle !== 'none'), 'Keyboard focus must be visible');
              return;
            }
            await page.keyboard.press('Tab');
          }
          throw Error('Control not reachable by Tab');
        };
        const activate = async (name) => {
          await focus(page.getByRole('button', { name, exact: true })); await page.keyboard.press('Enter');
          await page.waitForFunction(() => document.querySelector('#app').getAttribute('aria-busy') === 'false');
        };
        const snapshot = async () => infra.call('env.snapshot');
        let seq = 0;
        const event = async (operation, payload = {}) => {
          const s = await snapshot();
          const result = await infra.call('env.apply_event', { expected_version: s.version, event: { event_id: 'accessibility-' + ++seq, at: '2026-12-03T09:00:00-05:00', operation, payload: { item_id: 'Q12', service_episode: 'repair-december', ...payload } } });
          assert.equal(result.status, 'committed');
        };
        await noOverflow('intake');
        await focus(page.getByLabel('What would you like repaired?', { exact: true }));
        await page.keyboard.insertText('Keep the worn original cuff and pocket in use.');
        await activate('Create repair'); assert.equal((await snapshot()).snapshot.data.jobs.length, 1); checks.push('keyboard intake persists');
        await activate('Full service record');await activate('View detail photo'); await page.waitForFunction(() => document.querySelector('img[alt*="Detail reference ·"]')?.naturalWidth === 515);
        assert.ok(await page.locator('img[alt*="Detail reference ·"]').getAttribute('alt')); await noOverflow('detail photo');
        const imageSize = await page.locator('img[alt*="Detail reference ·"]').evaluate(e => ({ width: e.getBoundingClientRect().width, height: e.getBoundingClientRect().height }));
        assert.ok(Math.abs(imageSize.width / imageSize.height - 515 / 386) < 0.01, 'Detail photo aspect ratio preserved');
        if (process.env.PALE_MENDLINE_ACCESSIBILITY_SCREENSHOTS) {
          fs.mkdirSync(process.env.PALE_MENDLINE_ACCESSIBILITY_SCREENSHOTS, { recursive: true });
          await page.screenshot({ path: path.join(process.env.PALE_MENDLINE_ACCESSIBILITY_SCREENSHOTS, `diagram-${width}.png`), fullPage: true });
        }
        await event('custody.receive'); await event('assessment.issue', { assessment_spec_id: 'support-and-refresh-v1' }); await activate('Refresh');
        await noOverflow('quotes'); await activate('Accept support original');
        let job = (await snapshot()).snapshot.data.jobs[0]; assert.equal(job.ticket.status, 'draft'); assert.equal(job.ticket.approval, null); checks.push('keyboard quote acceptance does not approve work');
        await activate('Approve this work ticket'); assert.equal((await snapshot()).snapshot.data.jobs[0].status, 'approved'); checks.push('keyboard separate approval persists');
        await activate('Hold work'); assert.equal((await snapshot()).snapshot.data.jobs[0].status, 'held'); checks.push('keyboard hold persists');
        await noOverflow('held ticket');
        await page.reload(); await page.getByRole('button', { name: 'Approve this work ticket', exact: true }).waitFor();
        assert.equal((await snapshot()).snapshot.data.jobs[0].status, 'held'); checks.push('reload retains held state');
        const screenshots = process.env.PALE_MENDLINE_ACCESSIBILITY_SCREENSHOTS;
        if (screenshots) { fs.mkdirSync(screenshots, { recursive: true }); await page.screenshot({ path: path.join(screenshots, `held-${width}.png`), fullPage: true }); }
        assert.deepEqual(errors, []); checks.push('no browser exceptions'); results.push({ width, height: 900, checks });
      } finally { await page?.close(); await infra?.close(); await host?.close(); }
    }
    return { passed: true, browser: browser.version(), scope: 'Keyboard-only intake, quote/approval/hold; responsive intake, detail photo and ticket at four widths. Not a complete WCAG or assistive-technology audit.', results };
  } finally { await browser?.close(); fs.rmSync(temp, { recursive: true, force: true }); }
}
module.exports = { run };
if (require.main === module) run().then(r => console.log(JSON.stringify(r, null, 2))).catch(e => { console.error(e); process.exitCode = 1; });
