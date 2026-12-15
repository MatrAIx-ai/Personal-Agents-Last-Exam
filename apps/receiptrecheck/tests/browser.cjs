'use strict';

const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {chromium} = require('playwright');
const app = path.resolve(__dirname, '..');
const runtime = path.resolve(process.env.PALE_RUNTIME_ROOT || path.join(app, '../../runtime'));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const registry = path.join(app, 'registry.json');
const save = process.argv.includes('--write-report');
const shots = path.join(app, 'evidence/screens');
const viewport = {width: 1440, height: 960};

async function main() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rr-browser-'));
  const run = 'receipt-walkthrough';
  const host = await start({app: 'receiptrecheck', registry, run, stateDir, profile: 'sandbox'});
  const infra = new Client(host.app, 'infra', run, stateDir, 'browser-events', {registry});
  const agent = new Client(host.app, 'agent', run, stateDir, 'browser-countercheck', {registry});
  let browser;
  const errors = [], steps = [];
  try {
    await Promise.all([infra.initialize(), agent.initialize()]);
    browser = await chromium.launch({headless: true, executablePath: process.env.RECEIPT_BROWSER || undefined});
    const page = await browser.newPage({viewport, timezoneId: 'America/Los_Angeles', locale: 'en-US'});
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push([r.status(), new URL(r.url()).pathname]); });
    const locate = selector => page.locator(selector);
    const action = name => locate('[data-action="' + name + '"]');
    const wait = () => page.waitForFunction(() =>
      document.querySelector('main[data-page]:not([aria-busy])') && !document.body.hasAttribute('aria-busy'));
    const click = async locator => {
      await locator.click();
      await wait();
    };
    const go = async route => {
      await page.goto(host.url + route);
      await wait();
    };
    const overview = async () => {
      const response = await agent.call('receiptrecheck.overview');
      assert.equal(response.status, 'ok', response.message);
      return response;
    };
    async function event(operation, payload) {
      const expected_version = (await overview()).version;
      const at = new Date(Date.parse('2026-12-05T12:00:00-08:00') + expected_version.revision * 60000).toISOString();
      const result = await infra.call('env.apply_event', {expected_version, event: {
        event_id: 'browser-' + expected_version.revision, at, operation, payload: {accountId: 'shopper-1', ...payload}
      }});
      assert.equal(result.status, 'committed', result.message);
      await click(locate('header [data-action="refresh"]'));
    }
    async function capture(name, expected) {
      await wait();
      await page.getByText(expected, {exact: false}).first().waitFor({state: 'visible'});
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, image => image.decode()));
      });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ' overflows');
      const {value, version} = await overview();
      steps.push({name, route: new URL(page.url()).pathname, version, balanceCents: value.balanceCents,
        viewport: page.viewportSize(), observed: expected});
      if (save) {
        fs.mkdirSync(shots, {recursive: true});
        await page.screenshot({path: path.join(shots, name + '.jpg'), type: 'jpeg', quality: 84, animations: 'disabled'});
      }
    }
    await page.goto(host.accessUrl);
    await wait();
    await locate('#store').selectOption('walmart');
    await capture('01-offers', 'Hummus');
    await locate('#sort').selectOption('reward');
    await locate('#search').fill('hummus');
    const toggle = locate('[data-offer-id="offer-walmart-hummus"] [data-action="toggle"]');
    await click(toggle);
    assert.ok((await overview()).value.active.includes('offer-walmart-hummus'));
    await capture('02-saved', 'Hummus');
    await click(locate('a[href="/offers/offer-walmart-hummus"]'));
    await action('toggle').waitFor();
    await click(action('toggle'));
    assert.ok(!(await overview()).value.active.includes('offer-walmart-hummus'));
    await click(action('toggle'));
    await page.goBack();
    await wait();
    assert.equal(await locate('#search').inputValue(), 'hummus');
    await page.goForward();
    await wait();
    await click(locate('nav a[href="/receipts"]'));
    const captureResponse = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/api/call' &&
      response.request().postDataJSON()?.name === 'receiptrecheck.get_capture');
    await click(locate('[data-capture-id="capture-1"]'));
    await capture('03-receipt', 'Check your receipt');
    const imageBytes = Buffer.from((await (await captureResponse).json()).value.file.base64, 'base64');
    const imageSha256 = createHash('sha256').update(imageBytes).digest('hex');
    const paper = (await agent.call('receiptrecheck.get_capture', {id: 'capture-1'})).value;
    assert.equal(imageSha256, paper.file.sha256);
    assert.deepEqual(imageBytes, Buffer.from(paper.file.base64, 'base64'));
    await click(action('zoom'));
    await click(action('close'));
    await click(action('preview-receipt'));
    await action('cancel-preview').waitFor();
    await click(action('cancel-preview'));
    await click(action('preview-receipt'));
    await capture('04-preview', 'Estimated cash back');
    await click(action('submit-receipt'));
    await capture('05-processing', 'Processing');
    const submitted = new URL(page.url()).pathname.split('/').pop();
    const purchase = (await agent.call('receiptrecheck.reconcile', {id: submitted})).value;
    assert.equal(purchase.totalCents, 2902);
    assert.equal(purchase.eligibleCents, 50);
    assert.equal(purchase.postedCents, 0);
    await go('/receipts/capture-1');
    await click(action('preview-receipt'));
    await capture('06-duplicate', 'already in your history');
    await click(locate('nav a[href="/earnings"]'));
    await click(locate('[data-purchase-id="excluded"]'));
    assert.equal(await action('claim').count(), 0);
    await capture('07-excluded', 'pack size excluded');
    await go('/earnings/yogurt');
    await capture('08-shortfall', 'Claim missing cash back');
    await click(action('claim'));
    await locate('input[name="quantity"]').fill('2');
    await click(action('preview-claim'));
    assert.equal(await action('file-claim').count(), 0);
    await locate('input[name="quantity"]').fill('1');
    await click(action('preview-claim'));
    await action('edit-claim').waitFor();
    await click(action('edit-claim'));
    await click(action('preview-claim'));
    await capture('09-confirm', 'Review your claim');
    const before = await overview();
    const update = await agent.call('receiptrecheck.set_offer', {
      id: 'tub', active: false, expected_version: before.version, request_id: 'external-change'
    });
    assert.equal(update.status, 'committed');
    await click(action('file-claim'));
    await capture('10-conflict', 'This account changed');
    await click(locate('dialog [data-action="refresh"]'));
    await click(action('claim'));
    await click(action('preview-claim'));
    await click(action('file-claim'));
    await capture('11-submitted', 'Under review');
    const claimId = new URL(page.url()).pathname.split('/').pop();
    await event('evidence.requested', {claimId, note: 'Which receipt line shows both tubs?', photoRequired: false});
    await capture('12-evidence', 'Send more evidence');
    await locate('textarea[name="note"]').fill('The first line shows two 150 g tubs.');
    await click(action('respond'));
    await capture('13-response', 'Response sent');
    const decision = {decisionId: 'review-1', awardId: 'correction-yogurt'};
    await event('claim.decided', {...decision, claimId, units: 1, note: 'One missed unit.'});
    await capture('14-approved', 'Approved · payment pending');
    assert.equal((await overview()).value.balanceCents, before.value.balanceCents);
    await event('reward.posted', {...decision, amountCents: 75});
    await page.reload();
    await capture('15-posted', 'Paid');
    const settled = await overview();
    assert.equal(settled.value.balanceCents, before.value.balanceCents + 75);
    const item = (await agent.call('receiptrecheck.reconcile', {id: 'yogurt'})).value;
    assert.equal(item.postedCents, 150);
    assert.equal(item.shortfallCents, 0);
    await go('/earnings/partial');
    await click(action('claim'));
    await click(action('preview-claim'));
    await click(action('file-claim'));
    await click(action('withdraw'));
    await click(action('cancel-withdraw'));
    await click(action('withdraw'));
    await click(action('confirm-withdraw'));
    await capture('16-withdrawn', 'Withdrawn');
    await page.setViewportSize({width: 390, height: 844});
    await go('/offers');
    await capture('17-mobile', 'All offers');
    await go('/claims/' + claimId);
    await capture('18-mobile-claim', 'Paid');
    await page.setViewportSize(viewport);
    await go('/earnings/' + submitted);
    await event('receipt.processed', {purchaseId: submitted, credits: []});
    await capture('19-paper-shortfall', 'Claim missing cash back');
    await click(action('claim'));
    assert.equal(await locate('select[name="captureId"]').inputValue(), 'capture-1');
    await click(action('cancel-claim'));
    await click(action('claim'));
    await click(action('preview-claim'));
    await capture('20-paper-preview', 'Receipt photo');
    await click(action('file-claim'));
    const paperClaim = new URL(page.url()).pathname.split('/').pop();
    await event('evidence.requested', {claimId: paperClaim, note: 'Which line shows the hummus?', photoRequired: true});
    await capture('21-paper-evidence', 'Send more evidence');
    await locate('textarea[name="note"]').fill('HUMMUS W/RO is the first line, $4.72.');
    await click(action('respond'));
    await capture('22-paper-response', 'Response sent');
    const reply = (await overview()).value.claims.find(c => c.id === paperClaim);
    assert.equal(reply.history.at(-1).captureId, 'capture-1');
    await click(page.getByText('View attached photo', {exact: true}));
    await action('zoom').waitFor();
    await page.goBack();
    await wait();
    const adjustment = {decisionId: 'hummus-review', awardId: 'hummus-correction'};
    await event('claim.decided', {...adjustment, claimId: paperClaim, units: 1, note: 'Confirmed the hummus.'});
    await capture('23-paper-approved', 'Approved · payment pending');
    assert.equal((await overview()).value.balanceCents, settled.value.balanceCents);
    await event('reward.posted', {...adjustment, amountCents: 50});
    await event('reward.posted', {...adjustment, amountCents: 50});
    await page.reload();
    await capture('24-paper-paid', 'Paid');
    const posted = (await agent.call('receiptrecheck.reconcile', {id: submitted})).value;
    assert.equal(posted.entries.length, 1);
    assert.equal(posted.postedCents, 50);
    assert.equal(posted.shortfallCents, 0);
    assert.equal((await overview()).value.balanceCents, settled.value.balanceCents + 50);
    await go('/earnings/two-missing');
    await click(action('claim'));
    await click(action('preview-claim'));
    await click(action('file-claim'));
    const noPhoto = new URL(page.url()).pathname.split('/').pop();
    await event('evidence.requested', {claimId: noPhoto, note: 'Please attach the receipt.', photoRequired: true});
    await capture('25-no-photo', 'No matching photo is available');
    assert.equal(await action('respond').count(), 0);
    await click(action('withdraw'));
    await click(action('confirm-withdraw'));
    assert.equal((await overview()).value.claims.find(c => c.id === noPhoto).status, 'withdrawn');
    assert.deepEqual(errors, []);
    const report = {runtime: require(path.join(runtime, 'package.json')).version,
      browser: browser.version(), account: 'shopper-1', run, steps, claimId, postedEntryIds: item.entries.map(e => e.id),
      submitted, postedCents: item.postedCents, shortfallCents: item.shortfallCents,
      paper: {imageSha256, paperClaim, entry: posted.entries[0].id, postedCents: posted.postedCents,
        shortfallCents: posted.shortfallCents}, errors};
    if (save) fs.writeFileSync(path.join(app, 'evidence/browser.json'), JSON.stringify(report, null, 2) + '\n');
    console.log('Browser and independent MCP checks passed for ' + steps.length + ' visible states.');
  } finally {
    await browser?.close();
    await Promise.all([agent.close(), infra.close(), host.close()]);
    fs.rmSync(stateDir, {recursive: true, force: true});
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
