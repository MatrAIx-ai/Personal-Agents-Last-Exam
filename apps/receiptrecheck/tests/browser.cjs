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
  const errors = [], steps = [], review = {};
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
        // Off-screen lazy images may not load until scrolled into view.
        const visible = Array.from(document.images).filter(image => {
          const rect = image.getBoundingClientRect();
          return rect.bottom > 0 && rect.top < innerHeight;
        });
        await Promise.all(visible.map(image => image.decode()));
      });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), name + ' overflows');
      const {value, version} = await overview();
      const url = new URL(page.url());
      steps.push({name, route: url.pathname + url.search, version, balanceCents: value.balanceCents,
        viewport: page.viewportSize(), observed: expected});
      if (save) {
        fs.mkdirSync(shots, {recursive: true});
        await page.screenshot({path: path.join(shots, name + '.jpg'), type: 'jpeg', quality: 84, animations: 'disabled'});
      }
    }
    await page.goto(host.accessUrl);
    await wait();
    async function yearEnd() {
      const {loadHistory} = require('../examples/history.cjs');
      const loaded = await loadHistory(infra, 'shopper-1');
      assert.equal(loaded.status, 'ready', loaded.message);
      const view = (await overview()).value;
      const id = 'offer-walmart-yogurt-greek';
      const current = view.offers.find(o => o.id === id);
      const trip = 'trip-23ef6cc2';
      const receipt = (await agent.call('receiptrecheck.reconcile', {id: trip})).value;
      await go('/offers');
      await capture('34-history-catalog', 'All offers');
      const ended = await locate('.offer .limit').getByText('Offer ended').count();
      await locate('#sort').selectOption('ending');
      await capture('35-history-ending', 'All offers');
      const ending = await locate('.offer').evaluateAll(nodes => nodes.map(n => n.dataset.offerId));
      await go('/offers/' + id);
      await capture('36-history-yogurt', 'Limit per receipt');
      const detail = await locate('.offer-detail .pair').allInnerTexts();
      const disabled = await action('toggle').isDisabled();
      await go('/earnings/' + trip);
      await capture('37-history-credit', '$0.75');
      const result = {clock: view.now, offers: view.offers.length, ended, ending: ending.length,
        catalog: current, detail, disabled, trip, frozen: receipt.terms[0], postedCents: receipt.postedCents};
      console.log(JSON.stringify(result, null, 2));
      assert.equal(ended, 0);
      assert.equal(ending.length, 36);
      assert.deepEqual(ending, view.offers.slice().sort((a, b) => a.endsOn.localeCompare(b.endsOn)).map(o => o.id));
      assert.deepEqual(current, receipt.terms[0]);
      assert.equal(current.revision, 106);
      assert.equal(receipt.postedCents, 75);
      assert.match(detail.join(' '), /Dec 28, 2026.*Jan 3, 2027/s);
      assert.equal(disabled, false);
      await go('/offers/' + id);
      await click(action('toggle'));
      assert.deepEqual((await overview()).value.active, [id]);
      assert.deepEqual((await agent.call('receiptrecheck.reconcile', {id: trip})).value, receipt);
      return result;
    }
    if (process.argv.includes('--year-end-only')) {
      await yearEnd();
      assert.deepEqual(errors, []);
      return;
    }
    const pickStore = async id => {
      await click(locate('[data-store="' + id + '"]'));
      assert.equal(await locate('.stores [aria-pressed=true]').getAttribute('data-store'), id);
      assert.equal(new URL(page.url()).searchParams.get('store') || '', id);
    };
    const expectedImages = ['/stores/fieldbrook.jpg', '/stores/trader-joes.svg', '/stores/walmart.svg'];
    async function checkImages(selector) {
      const photos = await locate(selector + ' .store-image').evaluateAll(async nodes => {
        await Promise.all(nodes.map(n => n.decode()));
        return nodes.map(n => {
          const rect = n.getBoundingClientRect();
          return rect.width && rect.height && n.naturalWidth ? n.getAttribute('src') : null;
        });
      });
      assert.deepEqual([...new Set(photos)].sort(), expectedImages);
    }
    await checkImages('.stores');
    for (const id of ['trader-joes', 'fieldbrook', '', 'walmart']) {
      await pickStore(id);
      const ids = await locate('.offer').evaluateAll(nodes => nodes.map(n => n.dataset.offerId));
      assert.deepEqual(ids, (await overview()).value.offers.filter(o => !id || o.storeId === id).map(o => o.id));
    }
    await capture('01-offers', 'Hummus');
    const cards = locate('[data-offer-id]');
    const featured = await cards.first().getAttribute('data-offer-id');
    await locate('#sort').selectOption('ending');
    assert.notEqual(await cards.first().getAttribute('data-offer-id'), featured);
    await capture('01b-ending', 'All offers');
    await locate('#sort').selectOption('reward');
    await locate('#search').fill('hummus');
    const toggle = locate('[data-offer-id="offer-walmart-hummus"] [data-action="toggle"]');
    await click(toggle);
    assert.ok((await overview()).value.active.includes('offer-walmart-hummus'));
    await capture('02-saved', 'Hummus');
    await click(locate('a[href="/offers/offer-walmart-hummus"]'));
    await action('toggle').waitFor();
    await capture('02b-terms', 'Earlier promotion');
    assert.equal(await locate('.offer-detail .line .muted').innerText(), '10 oz');
    await click(action('toggle'));
    assert.ok(!(await overview()).value.active.includes('offer-walmart-hummus'));
    await click(action('toggle'));
    await page.goBack();
    await wait();
    assert.equal(await locate('#search').inputValue(), 'hummus');
    await page.goForward();
    await wait();
    await click(locate('nav a[href="/receipts"]'));
    await click(locate('[data-capture-id="capture-4"]'));
    await capture('02c-eggs', '$3.99');
    assert.match(await locate('main').innerText(), /Fieldbrook Grocer/);
    await click(locate('nav a[href="/receipts"]'));
    await click(locate('[data-capture-id="capture-clipped"]'));
    await capture('02d-clipped', 'A clearer photo is needed');
    review.cropWarning = await locate('.warning').innerText();
    assert.equal(await action('preview-receipt').count(), 0);
    assert.doesNotMatch(await locate('main').innerText(), /29\.02/);
    const captureResponse = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/api/call' &&
      response.request().postDataJSON()?.name === 'receiptrecheck.get_capture');
    await click(page.getByText('Use clearer photo', {exact: true}));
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
    assert.equal(purchase.shortfallCents, null);
    assert.doesNotMatch(await locate('main').innerText(), /Shortfall/);
    assert.equal(purchase.lines[1].reason, 'No eligible activated offer');
    await go('/receipts');
    await capture('06-submitted-tray', 'Submitted · View transaction');
    const tray = (await overview()).value.captures.find(c => c.id === 'capture-1');
    assert.equal(tray.submittedPurchaseId, submitted);
    review.cropPurchase = (await overview()).value.captures.find(c => c.id === 'capture-clipped').submittedPurchaseId ?? null;
    review.cropTrayLink = await locate('[data-capture-id="capture-clipped"]').getAttribute('href');
    review.cropTrayText = await locate('[data-capture-id="capture-clipped"]').innerText();
    await go('/receipts/capture-clipped');
    await capture('06b-submitted-copy', 'Check your receipt');
    review.cropDetailLink = await locate('main .actions .primary').getAttribute('href');
    review.cropStillRequestsPhoto = (await locate('main .warning').count()) > 0;
    await go('/receipts');
    await click(locate('[data-capture-id="capture-1"]'));
    assert.equal(new URL(page.url()).pathname, '/earnings/' + submitted);
    await go('/receipts/capture-1');
    assert.equal(await action('preview-receipt').count(), 0);
    await click(page.getByText('View transaction', {exact: true}));
    assert.equal((await agent.call('receiptrecheck.preview_receipt', {id: 'capture-1'})).status, 'duplicate_receipt');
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
    assert.doesNotMatch(await locate('main').innerText(), /payment pending/i);
    assert.match(await locate('.timeline').innerText(), /Claim submitted/);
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
    await go('/earnings/partial');
    await click(action('claim'));
    await locate('input[name="quantity"]').fill('2');
    await click(action('preview-claim'));
    await click(action('file-claim'));
    const partialClaim = new URL(page.url()).pathname.split('/').pop();
    const part = {decisionId: 'partial-review', awardId: 'one-tub'};
    await event('claim.decided', {...part, claimId: partialClaim, units: 1, note: 'One tub verified.'});
    await capture('26-partial-approved', '1 of 2 approved');
    const claimAmount = () => locate('[data-claim-id="' + partialClaim + '"] > strong').innerText();
    await go('/claims');
    await capture('26b-approval-list', 'Partly approved');
    review.approvedList = await claimAmount();
    await go('/claims/' + partialClaim);
    await event('reward.posted', {...part, amountCents: 75});
    await page.reload();
    await capture('27-partial-paid', 'Partly approved · Paid');
    assert.doesNotMatch(await locate('main').innerText(), /payment pending/i);
    const partial = (await agent.call('receiptrecheck.reconcile', {id: 'partial'})).value;
    assert.equal(partial.postedCents, 75);
    assert.equal(partial.claimableCents, 75);
    await page.setViewportSize({width: 390, height: 844});
    await go('/receipts');
    await capture('28-mobile-tray', 'Submitted · View transaction');
    await checkImages('.record');
    await go('/claims/' + partialClaim);
    await capture('29-mobile-partial', '1 item not approved');
    await go('/claims');
    await capture('30-payment-list', 'Partly approved');
    review.paidList = await claimAmount();
    await go('/earnings');
    await capture('30b-mobile-earnings', 'Your earnings');
    await checkImages('.record');
    await page.setViewportSize(viewport);
    await go('/earnings');
    await capture('30c-earnings', 'Your earnings');
    await checkImages('.record');

    // Reset the same account so the yogurt correction is available before the clock advances.
    const reset = await infra.call('env.reset', {profile: 'sandbox', expected_version: (await overview()).version});
    assert.equal(reset.status, 'ready');
    await page.setViewportSize(viewport);
    await go('/earnings/yogurt');
    await capture('31-before-cutoff', 'Claim by Dec 12');
    const advance = await infra.call('env.advance_time', {expected_version: reset.version,
      request_id: 'dec-13', virtual_now: '2026-12-13T10:00:00-08:00'});
    assert.equal(advance.status, 'committed', advance.message);
    await click(action('claim'));
    await click(action('preview-claim'));
    await page.getByText('The correction deadline has passed.', {exact: true}).first().waitFor();
    if (await locate('dialog[open]').count()) await page.keyboard.press('Escape');
    await wait();
    review.staleClaimButtons = await action('claim').count();
    review.deadlineText = await locate('main .panel').last().innerText();
    await capture('32-after-cutoff', 'Cash back');
    const expired = (await agent.call('receiptrecheck.reconcile', {id: 'yogurt'})).value;
    assert.equal(expired.claimableCents, 0);
    assert.equal(expired.claims.length, 0);
    await go('/offers?sort=ending');
    await capture('33-live-offers', 'All offers');
    const shown = await cards.evaluateAll(nodes => nodes.map(n => n.dataset.offerId));
    const live = (await overview()).value.offers.filter(o => o.startsOn <= '2026-12-13' && o.endsOn >= '2026-12-13')
      .sort((a, b) => a.endsOn.localeCompare(b.endsOn)).map(o => o.id);
    review.offerCount = await locate('.count').innerText();
    review.endedBeforeLive = shown.findIndex(id => live.includes(id));
    review.liveOffers = live.length;
    const dates = require('../data/history.json').purchases.flatMap(p =>
      p.terms.map(t => t.startsOn === p.purchasedAt.slice(0, 10)));
    review.sameDayStarts = dates.filter(Boolean).length;
    review.frozenTerms = dates.length;
    console.log(JSON.stringify(review, null, 2));
    assert.doesNotMatch(review.cropWarning, /example/i);
    assert.equal(review.cropPurchase, submitted);
    assert.equal(review.cropTrayLink, '/earnings/' + submitted);
    assert.equal(review.cropDetailLink, review.cropTrayLink);
    assert.doesNotMatch(review.cropTrayText, /unclear|check image/i);
    assert.equal(review.cropStillRequestsPhoto, false);
    assert.equal(review.approvedList, '$0.75 of $1.50');
    assert.equal(review.paidList, review.approvedList);
    assert.equal(review.staleClaimButtons, 0);
    assert.match(review.deadlineText, /deadline has passed/);
    assert.doesNotMatch(review.deadlineText, /Claim by/);
    assert.deepEqual(shown, live);
    assert.equal(review.offerCount, live.length + ' offers');
    await pickStore('walmart');
    const count = live.filter(id => id.startsWith('offer-walmart-')).length;
    assert.equal(await locate('.count').innerText(), count + ' offers');
    assert.equal(await cards.count(), count);
    const imported = await yearEnd();
    assert.deepEqual(errors, []);
    const report = {runtime: require(path.join(runtime, 'package.json')).version,
      browser: browser.version(), account: 'shopper-1', run, steps, review, imported, claimId, postedEntryIds: item.entries.map(e => e.id),
      submitted, partialClaim, partialPostedCents: partial.postedCents, postedCents: item.postedCents, shortfallCents: item.shortfallCents,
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
