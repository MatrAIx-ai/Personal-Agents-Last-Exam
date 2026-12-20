'use strict';
// Exercise the documented launcher and the live Infra demo driver together.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const {spawn} = require('node:child_process');
const {chromium} = require('playwright');
const {Client} = require('../../../runtime/client.cjs');
(async () => {
  const app = path.resolve(__dirname, '..'), stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uber-launcher-'));
  const child = spawn(process.execPath, [path.join(app, 'scripts/serve.cjs'), '--run', 'launcher-test', '--state-dir', stateDir, '--step-ms', '1000'], {stdio: ['ignore', 'pipe', 'pipe']});
  let browser, infra, output = '', errors = '';
  child.stderr.on('data', b => { errors += b; });
  try {
    const url = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Launcher timeout: ' + errors)), 20000);
      child.stdout.on('data', b => { output += b; const match = output.match(/Open (http:\/\/[^\s]+)/); if (match) { clearTimeout(timer); resolve(match[1]); } });
      child.once('exit', code => { clearTimeout(timer); reject(Error('Launcher exited ' + code + ': ' + errors)); });
    });
    browser = await chromium.launch({headless: true});
    const page = await browser.newPage({viewport: {width: 1365, height: 920}}); page.setDefaultTimeout(20000);
    await page.goto(url); await page.getByRole('heading', {name: 'Get a ride'}).waitFor();
    await page.getByRole('button', {name: 'Search', exact: true}).click();
    await page.getByRole('button', {name: 'Confirm ride', exact: true}).click();
    await page.locator('[data-testid=ride-status][data-status=completed]').waitFor();
    await page.getByRole('region', {name: 'Receipt', exact: true}).waitFor();
    infra = new Client('uber', 'infra', 'launcher-test', stateDir, 'launcher-inspector', {registry: path.join(app, 'registry.json')}); await infra.initialize();
    const {snapshot} = await infra.call('env.snapshot');
    assert.equal(snapshot.data.locations.length, 68); assert.equal(snapshot.data.trips.length, 1);
    assert.equal(snapshot.data.receipts[0].amount_cents, 1223); assert.equal(errors, '');
    const out = path.resolve(app, '../../.artifacts/uber/browser'); fs.mkdirSync(out, {recursive: true});
    await page.screenshot({path: path.join(out, 'launcher-completed.png'), fullPage: true});
    await page.setViewportSize({width: 390, height: 844}); await page.screenshot({path: path.join(out, 'launcher-mobile.png'), fullPage: true});
    fs.writeFileSync(path.join(out, 'launcher-report.json'), JSON.stringify({passed: true, captured_at: new Date().toISOString(),
      app_version: require('../app.json').version, runtime_version: require('../../../runtime/package.json').version,
      browser: browser.version(), viewports: [{width: 1365, height: 920}, {width: 390, height: 844}], run_id: 'launcher-test',
      account_id: snapshot.data.account_id, locations: 68, routes: snapshot.data.routes.length,
      status: snapshot.data.trips[0].status, receipt_cents: snapshot.data.receipts[0].amount_cents,
      receipt: snapshot.data.receipts[0], driver_events: snapshot.data.trips[0].history}, null, 2) + '\n');
    console.log('Launcher PASS: 68 locations, automatic Infra dispatch, completed trip and $12.23 receipt.');
  } finally {
    await infra?.close(); await browser?.close();
    if (child.exitCode === null) { const closed = new Promise(resolve => child.once('exit', resolve)); child.kill('SIGTERM'); const timer = setTimeout(() => child.kill('SIGKILL'), 5000); await closed; clearTimeout(timer); }
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
