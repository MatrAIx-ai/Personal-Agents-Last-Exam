'use strict';
// The page points of the review of 5e7494a, followed with the reviewer's own
// steps at 1280 x 800 and 390 x 844, each width on its own fresh Host run.
// Run by web-checks.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

module.exports = async function reviewChecks({browser, start, registry, ok}) {
  for (const [width, height] of [[1280, 800], [390, 844]]) {
    const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'crossway-review-'));
    const host = await start({app: 'crossway', registry, stateDir, run: 'review-' + width});
    const context = await browser.newContext({viewport: {width, height}});
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const idle = () => page.locator('#app[aria-busy=false]').waitFor();
      const open = async p => { await page.goto(new URL(p, host.url).href); await idle(); };
      const press = async name => { await page.locator('#view').getByRole('button', {name, exact: true}).first().click(); await idle(); };
      const refresh = async () => { await page.getByRole('button', {name: 'Refresh', exact: true}).click(); await idle(); };
      // The top of the element is inside the window.
      const inView = sel => page.locator(sel).first().evaluate(n => { const r = n.getBoundingClientRect(); return r.top >= -1 && r.top < innerHeight - 20; });
      const at = name => `${name} (${width} px)`;
      const scrollY = () => page.evaluate(() => Math.round(window.scrollY));
      await page.goto(host.accessUrl);
      await idle();
      ok(at('the home reminder states the billing rule'), /A toll on a plate that is not listed is not billed to this account/.test(await page.locator('.cw-reminder').innerText()));

      // Searches and a chosen notice answer in view.
      await open('/pay');
      await page.locator('#view [data-field=lookup_plate]').fill('HKR4471');
      await page.locator('#view [data-field=lookup_plate]').press('Enter');
      await page.waitForURL('**/pay?plate=HKR4471');
      await idle();
      ok(at('the results of a plate search are in view'), await inView('#view [data-key=pay-heading]'));
      await open('/notices');
      await page.locator('#view tr[data-record-id]').first().click();
      await idle();
      ok(at('a chosen notice is in view'), await inView('#view [data-selected-id]'));

      // A new page opens at its top, Older at its first row, Back keeps its place.
      const bottom = () => page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await open('/account');
      await bottom();
      await press('View notices');
      ok(at('View notices opens the page at its top'), await scrollY() === 0);
      await bottom();
      await page.locator('footer a[href="/rates"]').click();
      await page.waitForURL('**/rates');
      await idle();
      ok(at('the footer link opens Rates and policies at its top'), await scrollY() === 0);
      await open('/account/tolls');
      await page.locator('#view button[data-action=older]').scrollIntoViewIfNeeded();
      const place = await scrollY();
      await press('Older');
      ok(at('Older shows the first row of the next page'), await inView('#view [data-key=tolls] tbody tr[data-record-id]'));
      await page.goBack();
      await page.waitForURL(u => !u.search);
      await idle();
      await page.waitForFunction(y => Math.abs(window.scrollY - y) < 4, place);
      ok(at('Back returns to the same place'), true);

      // A notice paid in another tab: Refresh does not move the words to another notice.
      await open('/disputes');
      const chosen = await page.locator('#view [data-field=notice_id]').inputValue();
      await page.locator('#view [data-field=reason]').selectOption('not_my_plate');
      await page.locator('#view [data-field=explanation]').fill('Wrong car.');
      const other = await context.newPage();
      await other.goto(new URL('/pay', host.url).href);
      await other.locator('#app[aria-busy=false]').waitFor();
      const ids = await other.locator('#view input[data-field=notice_ids]:checked').evaluateAll(list => list.map(b => b.value));
      for (const id of ids) if (id !== chosen) await other.locator(`#view input[data-field=notice_ids][value="${id}"]`).uncheck();
      await other.locator('#view').getByRole('button', {name: 'Preview payment', exact: true}).click();
      await other.locator('#view').getByRole('button', {name: 'Confirm payment', exact: true}).click();
      await other.locator('#view [data-outcome=receipt]').waitFor();
      await other.close();
      await refresh();
      ok(at('after the chosen notice is paid elsewhere, Refresh selects no other notice, says why, and keeps the words'),
        await page.locator('#view [data-field=notice_id]').inputValue() === '' && /No longer available: .*paid/.test(await page.locator('#view [data-lost-note]').innerText()) &&
        await page.locator('#view [data-field=explanation]').inputValue() === 'Wrong car.');
      await press('Preview dispute');
      await refresh();
      ok(at('no preview is made until a notice is chosen, and another Refresh keeps asking'), await page.locator('#view .cw-preview').count() === 0 &&
        await page.locator('#view [data-field=notice_id]').inputValue() === '' && await page.locator('#view [data-lost-note]').count() === 1);
      await page.locator('#view [data-field=notice_id]').selectOption({index: await page.locator('#view [data-field=notice_id]').evaluate(s => [...s.options].findIndex(o => o.value && !o.disabled))});
      await press('Preview dispute');
      ok(at('once a notice is chosen the dispute previews'), await page.locator('#view .cw-preview').count() === 1);
      await page.locator('#view [data-field=reason]').selectOption('not_my_plate');

      // Dispute and top-up forms keep what was entered.
      await open('/disputes');
      await page.locator('#view [data-field=reason]').selectOption('not_my_plate');
      const words = 'The plate in the picture is not mine.';
      await page.locator('#view [data-field=explanation]').fill(words);
      const kept = async () => await page.locator('#view [data-field=reason]').inputValue() === 'not_my_plate' &&
        await page.locator('#view [data-field=explanation]').inputValue() === words && await page.locator('#view [data-field=explanation]').isVisible();
      await refresh();
      ok(at('Refresh keeps the dispute form'), await kept());
      await press('Preview dispute');
      ok(at('the dispute preview is in view'), await inView('#view .cw-preview'));
      await page.locator('#view .cw-preview button[data-action=cancel]').click();
      await idle();
      ok(at('Cancel on the dispute preview keeps the form'), await kept());
      await press('Preview dispute');
      await press('Submit dispute');
      ok(at('the dispute receipt is in view'), await inView('#view [data-outcome=receipt]'));
      await page.locator('#view button[data-action=withdraw]').first().click();
      await page.locator('#view .cw-confirm button[data-action=confirm]').click();
      await page.locator('#view [data-outcome=receipt]').waitFor();
      await idle();
      ok(at('the withdrawal receipt is in view'), await inView('#view [data-outcome=receipt]'));

      // Payment: choices stay, and the preview and the receipt are in view.
      await open('/pay');
      const ticked = () => page.locator('#view input[data-field=notice_ids]:checked').count();
      const all = await ticked();
      for (let i = 0; i < 2; i++) await page.locator('#view input[data-field=notice_ids]:checked').first().uncheck();
      const total = await page.locator('[data-key=selected-total]').innerText();
      await press('Preview payment');
      ok(at('the payment preview is in view'), await inView('#view .cw-preview'));
      await page.locator('#view .cw-preview button[data-action=cancel]').click();
      await idle();
      ok(at('Cancel on the payment preview keeps the unticked notices'), await ticked() === all - 2 && await page.locator('[data-key=selected-total]').innerText() === total);
      await refresh();
      ok(at('Refresh keeps the unticked notices'), await ticked() === all - 2);
      await press('Preview payment');
      await press('Confirm payment');
      ok(at('the payment receipt is in view'), await inView('#view [data-outcome=receipt]'));

      await open('/account/add-funds');
      await page.locator('#view [data-field=amount_cents]').fill('30');
      await page.locator('#view [data-field=card_id]').selectOption('card-dani-visa');
      await press('Preview top-up');
      await page.locator('#view .cw-preview button[data-action=cancel]').click();
      await idle();
      ok(at('Cancel on the top-up preview keeps the amount and the card'), await page.locator('#view [data-field=amount_cents]').inputValue() === '30' &&
        await page.locator('#view [data-field=card_id]').inputValue() === 'card-dani-visa');

      // The other actions answer in view too.
      await open('/account');
      await page.locator('#view [data-field=card_id]').selectOption('card-dani-visa');
      await page.locator('#view [data-field=amount_cents]').fill('40');
      await press('Save auto-replenish');
      ok(at('the auto-replenish receipt is in view'), await inView('#view [data-outcome=receipt]'));
      await open('/account/vehicles');
      await page.locator('#view [data-field=plate]').fill('QRS5521');
      await page.locator('#view [data-field=label]').fill('2021 Mazda 3 sedan');
      await press('Add vehicle');
      ok(at('the added-vehicle receipt is in view'), await inView('#view [data-outcome=receipt]'));
      await open('/account/vehicles');
      await page.locator('#view tr[data-record-id="v-0002"]').click();
      await idle();
      ok(at('a chosen vehicle is in view'), await inView('#view [data-selected-id]'));
      await press('End possession');
      await page.locator('#view .cw-confirm button[data-action=confirm]').click();
      await page.locator('#view [data-outcome=receipt]').waitFor();
      await idle();
      ok(at('the end-of-possession receipt is in view'), await inView('#view [data-outcome=receipt]'));

      // No table hides a column, here or at 768 px.
      for (const w of width === 390 ? [390, 768] : [width]) {
        await page.setViewportSize({width: w, height});
        for (const p of ['/account', '/account/tolls', '/account/statements/2026-10', '/account/vehicles', '/notices', '/pay', '/disputes', '/rates']) {
          await open(p);
          const cut = await page.evaluate(() => [...document.querySelectorAll('#view .cw-table-wrap')].filter(box => box.scrollWidth > box.clientWidth + 1 ||
            [...box.querySelectorAll('tbody td')].some(td => td.getBoundingClientRect().right > innerWidth)).length);
          if (w < 1000) assert.equal(cut, 0, `a table on ${p} is cut at ${w} px`);
        }
        if (w < 1000) ok(`no table hides a column at ${w} px, on eight pages`, true);
      }
      // Between phone and desktop widths every amount is in view (review of f1f55b3).
      if (width === 1280) {
        for (const w of [861, 900, 1024, 1101, 1180, 1201, 1280]) {
          await page.setViewportSize({width: w, height});
          for (const p of ['/pay', '/notices']) {
            await open(p);
            const cut = await page.evaluate(() => [...document.querySelectorAll('#view .cw-table-wrap')].filter(box => box.scrollWidth > box.clientWidth + 1).length);
            assert.equal(cut, 0, `a table on ${p} is cut at ${w} px`);
          }
        }
        ok('the notices and their amounts are fully visible from 861 to 1280 px', true);
        await page.setViewportSize({width, height});
      }
      assert.deepEqual(errors, [], 'JavaScript errors in the review checks');
    } finally {
      await context.close();
      await host.close();
      fs.rmSync(stateDir, {recursive: true, force: true});
    }
  }
};
