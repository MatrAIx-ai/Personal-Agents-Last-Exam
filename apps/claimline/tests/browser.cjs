'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const root = path.resolve(__dirname, '../../..');
const {start} = require(path.join(root, 'runtime/web/server.cjs'));
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {digestTree} = require(path.join(root, 'runtime/verify.cjs'));

async function run() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'claimline-browser-'));
  const registry = path.join(root, 'apps/claimline/registry.json');
  const out = path.join(root, '.artifacts/claimline-web');
  const runId = 'claimline-browser';
  const checks = [], steps = [];
  fs.mkdirSync(out, {recursive: true});
  let host, browser, infra, reader;
  try {
    host = await start({app: 'claimline', registry, run: runId, stateDir, port: 0});
    infra = new Client('claimline', 'infra', runId, stateDir, 'trusted-browser-fixture', {registry});
    reader = new Client('claimline', 'agent', runId, stateDir, 'independent-readback', {registry});
    await infra.initialize();
    await reader.initialize();
    browser = await chromium.launch({headless: true});
    const desktop = {width: 1440, height: 1000}, mobile = {width: 390, height: 844};
    const page = await browser.newPage({viewport: desktop});
    page.setDefaultTimeout(12000);
    const errors = [];
    let droppedReply = false;
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() !== 'error') return;
      if (droppedReply && message.text().includes('net::ERR_FAILED')) { droppedReply = false; return; }
      errors.push(message.text());
    });
    const click = name => page.getByRole('button', {name, exact: true}).click();
    const nav = name => page.locator('nav').getByRole('button', {name, exact: true}).click();
    const line = id => page.locator('[data-line-id="' + id + '"] .expense-link').click();
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const ready = () => page.locator('[data-preview-state=ready] .receipt-paper').waitFor();
    const reportRead = () => reader.call('claimline.reports.get', {id: 'report-1'});
    const workspaceRead = () => reader.call('claimline.workspace.get');
    const check = (description, value) => { assert.ok(value, description); checks.push(description); };
    async function capture(name, action, expected, observed, options = {}) {
      const file = name + '.png';
      await page.screenshot({path: path.join(out, file), fullPage: Boolean(options.fullPage)});
      steps.push({action, expected, observed, screenshot: file, viewport: page.viewportSize()});
    }
    async function event(operation, payload, id) {
      const snapshot = await infra.call('env.snapshot');
      const result = await infra.call('env.apply_event', {expected_version: snapshot.version,
        event: {event_id: id, at: snapshot.snapshot.virtual_now, operation, payload}});
      assert.equal(result.status, 'committed', JSON.stringify(result));
    }

    await page.goto(host.accessUrl);
    await idle();
    await ready();
    const initial = await reportRead();
    const money = initial.preview.totals;
    check('Report shows ten expenses and a fully loaded hotel original',
      await page.locator('[data-line-id]').count() === 10
      && (await page.locator('.receipt-paper').innerText()).includes('Personal minibar'));
    await page.getByText(initial.preview.findings.length + ' policy exceptions', {exact: true}).waitFor();
    check('Policy banner reflects the same exceptions as independent MCP', initial.preview.findings.length > 0);
    await capture('report', 'Open the employee draft', 'Totals, blockers and loaded hotel receipt',
      {report_id: initial.report.id, version: initial.version, totals: money, findings: initial.preview.findings.length});
    await click('Submit Report');
    await page.locator('#status[data-error=true]').waitFor();
    const blocked = await reportRead();
    check('A blocked submission leaves the report and snapshots unchanged',
      blocked.report.status === 'draft' && blocked.report.snapshots.length === 0);
    await capture('policy-blocked', 'Try to submit the initial draft', 'Policy feedback and no submission',
      {status: blocked.report.status, findings: blocked.preview.findings.length});
    await click('View findings');
    await page.getByRole('heading', {name: 'Policy Check', exact: true}).waitFor();
    check('Policy explains actionable blockers without internal line IDs',
      (await page.locator('dialog').innerText()).includes('Attach an original receipt'));
    await click('Close');
    await click('Refresh');
    await idle();

    await click('Itemize');
    await click('Save Itemization');
    await idle();
    check('Hotel itemization separates company business expense and personal liability',
      (await page.locator('.metrics').innerText()).includes('$1,330.00')
      && (await page.locator('.metrics').innerText()).includes('$40.00'));

    const retries = [];
    await page.route('**/api/call', async route => {
      const request = route.request().postDataJSON();
      if (request?.name !== 'claimline.lines.update') { await route.continue(); return; }
      retries.push(request.arguments);
      if (retries.length === 1) {
        const response = await route.fetch();
        assert.equal((await response.json()).status, 'committed');
        droppedReply = true;
        await route.abort('failed');
      } else await route.continue();
    });
    await line('line-3');
    await click('Edit Expense');
    const explanation = 'Hosted conference planning dinner with the Atlas team.';
    await page.locator('[data-field=explanation]').fill(explanation);
    await click('Save Expense');
    await page.locator('dialog [role=alert]').filter({hasText: /fetch|network/i}).waitFor();
    await click('Save Expense');
    await page.locator('dialog').waitFor({state: 'hidden'});
    await page.unroute('**/api/call');
    const dinner = (await workspaceRead()).workspace.lines.find(item => item.id === 'line-3');
    check('Lost-response retry reuses the entire write, including request ID and observed version',
      retries.length === 2 && JSON.stringify(retries[0]) === JSON.stringify(retries[1])
      && dinner.explanation === explanation && dinner.revision === 2);

    await click('Edit Expense');
    const concurrentlyEdited = await workspaceRead();
    const newPurpose = 'Conference planning dinner with the Atlas team.';
    const write = await reader.call('claimline.lines.update', {id: 'line-3', patch: {purpose: newPurpose},
      expected_version: concurrentlyEdited.version, request_id: 'concurrent-browser-edit'});
    assert.equal(write.status, 'committed');
    await page.locator('[data-field=purpose]').fill('Old copy from browser');
    await click('Save Expense');
    await page.locator('dialog [role=alert]').filter({hasText: 'This report changed.'}).waitFor();
    check('A stale form preserves the concurrent update and shows a recovery step',
      (await workspaceRead()).workspace.lines.find(item => item.id === 'line-3').purpose === newPurpose);
    await capture('stale-edit', 'Save an older expense form after an independent MCP edit',
      'The form stays open and the newer purpose remains saved', {line_id: 'line-3', version: write.version});
    await click('Close');
    await click('Refresh');
    await idle();
    await page.setViewportSize(mobile);
    await line('line-5');
    await page.getByRole('heading', {name: 'Orchard Kitchen', exact: true}).waitFor();
    check('Mobile expense selection focuses the receipt panel and exposes attachment',
      await page.locator('.detail-title').evaluate(heading => document.activeElement === heading)
      && await page.getByRole('button', {name: 'Attach Receipt', exact: true}).isVisible());
    await capture('mobile-missing', 'Select Orchard Kitchen on a phone', 'Missing receipt with reachable attach action',
      {line_id: 'line-5', receipt_id: null});
    await click('Browse Available Receipts');
    await page.locator('[data-source-id=merchant-5-v1]').click();
    await ready();
    check('Merchant receipt preview contains the source content',
      (await page.locator('.receipt-paper').innerText()).includes('Orchard Kitchen'));
    await capture('mobile-original', 'Open the available original on a phone', 'Loaded merchant bytes and reachable save action',
      {source_id: 'merchant-5-v1', preview: 'ready'});
    await click('Save Original');
    await idle();
    await click('Match to Expense');
    await page.getByRole('heading', {name: 'Confirm receipt match', exact: true}).waitFor();
    await capture('mobile-confirm', 'Confirm the exact merchant, date and amount match', 'Employee confirmation remains on screen at 390 CSS pixels',
      {source_id: 'merchant-5-v1', line_id: 'line-5'});
    await click('Confirm Match');
    await page.locator('dialog').waitFor({state: 'hidden'});
    const saved = await workspaceRead();
    const matched = saved.workspace.lines.find(item => item.id === 'line-5');
    const rec = saved.workspace.receipts.find(item => item.id === matched.receipt_id);
    assert.ok(rec);
    const original = await reader.call('claimline.receipts.read', {id: rec.id});
    check('Independent MCP reads the exact attached original hash',
      original.file.sha256 === rec.sha256 && rec.source_record_id === 'merchant-5-v1');
    await click('Open matched expense');
    await ready();
    await page.locator('[data-preview-state=ready] .receipt-paper').scrollIntoViewIfNeeded();
    await capture('mobile-attached', 'Open the matched expense', 'Loaded receipt visible after match',
      {line_id: matched.id, receipt_id: rec.id, sha256: rec.sha256});
    await page.reload();
    await idle();
    await line('line-5');
    await ready();
    const reread = (await workspaceRead()).workspace.lines.find(item => item.id === 'line-5');
    check('Reload keeps the exact linked receipt and visible original', reread.receipt_id === rec.id
      && (await page.locator('.receipt-paper').innerText()).includes('Orchard Kitchen'));
    await capture('mobile-reloaded', 'Reload and reopen Orchard Kitchen', 'Same employee expense and receipt',
      {line_id: reread.id, receipt_id: reread.receipt_id, revision: reread.revision});
    await page.setViewportSize({width: 320, height: 760});
    check('320px layout exposes every navigation and report action without page or table overflow',
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth
        && document.querySelector('.table-scroll').scrollWidth <= document.querySelector('.table-scroll').clientWidth
        && [...document.querySelectorAll('nav button,.heading-actions button')].every(node => {
          const bounds = node.getBoundingClientRect();
          return bounds.left >= 0 && bounds.right <= innerWidth;
        })));

    await page.setViewportSize(desktop);
    await page.evaluate(() => scrollTo(0, 0));
    await ready();
    await capture('attached', 'Inspect the attached receipt on desktop after reload', 'Original and linked report line appear together',
      {line_id: reread.id, receipt_id: rec.id, sha256: rec.sha256});
    await nav('Available Receipts');
    await page.goBack();
    await page.getByRole('heading', {name: 'Expense entries', exact: true}).waitFor();
    check('Browser back restores Expenses', page.url().endsWith('#expenses'));
    await page.goForward();
    await page.getByRole('heading', {name: 'Available Receipts', exact: true}).waitFor();
    check('Browser forward restores Available Receipts', page.url().endsWith('#receipts'));
    for (let i = 6; i <= 10; i++) {
      await page.locator('[data-source-id=merchant-' + i + '-v1]').click();
      await click('Save Original');
      await idle();
      await click('Match to Expense');
      await click('Confirm Match');
      await page.locator('dialog').waitFor({state: 'hidden'});
    }
    const all = await workspaceRead();
    check('All six outstanding originals are saved and matched by the employee',
      all.workspace.receipts.length === 10 && all.workspace.lines.every(item => item.receipt_id));
    await nav('Expenses');
    await click('Check Policy');
    await page.getByText('No blocking findings.', {exact: false}).waitFor();
    const clear = await reportRead();
    check('Independent public MCP confirms policy is clear', clear.preview.can_submit);
    await click('Close');
    await click('Submit Report');
    await page.getByText('Report submitted for review.', {exact: true}).waitFor();
    const submitted = await reportRead();
    check('Submission freezes $295 and employee GUI has no approval/edit controls',
      submitted.report.snapshots[0].totals.employee_claim_cents === 29500
      && await page.getByRole('button', {name: 'Approve', exact: true}).count() === 0
      && await page.getByRole('button', {name: 'Edit Expense', exact: true}).count() === 0);
    await capture('submitted', 'Submit the clean expense report', 'Submitted confirmation and locked original evidence',
      {status: submitted.report.status, version: submitted.version, snapshot: submitted.report.snapshots[0].revision});

    await event('expense.review_recorded', {report_id: 'report-1', report_revision: 1, decision: 'returned',
      reason: 'Please clarify dinner purpose.', source_ref: 'trusted-reviewer-return'}, 'browser-return');
    await page.reload();
    await idle();
    await page.getByText(/Sent back.*Please clarify dinner purpose/).waitFor();
    const returned = await reportRead();
    check('Independent trusted return is visible after reload and in public MCP', returned.report.status === 'returned');
    await capture('returned', 'Reload after trusted reviewer sends the report back', 'Reason and next action shown',
      {status: returned.report.status, decision: returned.reviews[0].decision});
    await line('line-3');
    await click('Edit Expense');
    await page.locator('[data-field=purpose]').fill('Atlas conference planning dinner with the project team.');
    await click('Save Expense');
    await page.locator('dialog').waitFor({state: 'hidden'});
    await click('Submit Report');
    await page.getByText('Report submitted for review.', {exact: true}).waitFor();
    const revised = await reportRead();
    check('Resubmission preserves the original snapshot and publishes revision two', revised.report.snapshots.length === 2
      && revised.report.snapshots[1].revision === 2);

    await event('expense.review_recorded', {report_id: 'report-1', report_revision: 2, decision: 'approved',
      approved_line_amounts: {'line-3': 9000}, reason: 'Approve $90 of this employee claim.',
      source_ref: 'trusted-reviewer-approval'}, 'browser-approve');
    await event('expense.payment_recorded', {payment_id: 'browser-pay-1', report_id: 'report-1',
      report_revision: 2, amount_cents: 8000, status: 'paid', source_ref: 'local-payment-proof'}, 'browser-payment');
    await page.reload();
    await idle();
    await nav('Payments');
    const result = await reader.call('claimline.payments.list');
    const balance = result.summaries[0];
    check('Approved, paid and outstanding amounts agree with independent MCP after reload',
      balance.outstanding_cents === 1000 && (await page.locator('main').innerText()).includes('$80.00')
      && (await page.locator('main').innerText()).includes('$10.00') && (await page.locator('main').innerText()).includes('$90.00'));
    await capture('payment', 'Open Payments after trusted partial approval and payment', 'Approved $90, actually paid $80, outstanding $10', balance);
    check('No unexpected browser errors', errors.length === 0);
    const report = {passed: true, checked_at: new Date().toISOString(), browser: browser.version(),
      package_sha256: digestTree(path.join(root, 'apps/claimline')), checks, steps};
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
    console.log('PASS: ' + checks.length + ' Claimline browser workflow checks.');
    return report;
  } finally {
    await browser?.close();
    await reader?.close();
    await infra?.close();
    await host?.close();
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}

module.exports = {run};
if (require.main === module) run().catch(error => { console.error(error.stack); process.exitCode = 1; });
