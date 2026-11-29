#!/usr/bin/env node
'use strict';
// Captures reference-product screenshots for the GUI evidence index, from public pages only.
// It needs outbound network access and Playwright, and is run by hand: it is not part of any test.
//
//   node scripts/capture-references.cjs
//
// A page is saved only if it opens normally in an ordinary browser session. A page that
// refuses automated access is recorded with what it returned and no image is kept; it must then
// be captured by a person or replaced by a reference the reviewers accept.
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const out = path.resolve(__dirname, '../evidence/reference');
const VIEWPORT = {width: 1280, height: 1000};
// Public service pages that open without an account. Each illustrates part of one workflow.
const REFERENCES = [
  {file: 'usps-hold-mail.webp', url: 'https://www.usps.com/manage/hold-mail.htm', product: 'USPS Hold Mail', workflows: ['W1'],
    illustrates: 'A recipient pauses delivery to their address for a chosen period and has it resume afterwards.'},
  {file: 'usps-package-intercept.webp', url: 'https://www.usps.com/manage/package-intercept.htm', product: 'USPS Package Intercept', workflows: ['W2'],
    illustrates: 'A parcel already on its way is redirected to a staffed location and held there for pickup.'},
  {file: 'usps-redelivery.webp', url: 'https://www.usps.com/redelivery/', product: 'USPS Schedule a Redelivery', workflows: ['W4', 'W1'],
    illustrates: 'After a missed delivery the recipient asks for the parcel to be delivered again on another day.'}
];
// The pages the approved proposal cites. They are tried so the record shows what they return.
const CITED = [
  {url: 'https://www.ups.com/us/en/track/change-delivery', product: 'UPS, changing a delivery', workflows: ['W1', 'W2']},
  {url: 'https://www.fedex.com/en-us/delivery-manager.html', product: 'FedEx Delivery Manager', workflows: ['W1', 'W2', 'W3']},
  {url: 'https://www.fedex.com/en-us/customer-support/faqs/receiving/delivery/when-where-pickup-my-package.html', product: 'FedEx, when and where to pick up a package', workflows: ['W2', 'W3']}
];

(async () => {
  fs.mkdirSync(out, {recursive: true});
  const browser = await chromium.launch({headless: true, proxy: process.env.HTTPS_PROXY ? {server: process.env.HTTPS_PROXY} : undefined});
  const today = new Date().toISOString().slice(0, 10), captured = [], unavailable = [];
  const visit = async url => {
    const context = await browser.newContext({viewport: VIEWPORT, deviceScaleFactor: 1, acceptDownloads: false}), page = await context.newPage();
    try {
      const response = await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 45000});
      await page.waitForTimeout(4000);
      const text = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
      return {context, page, status: response ? response.status() : null, title: await page.title(), text};
    } catch (e) { await context.close(); return {error: e.message.split('\n')[0]}; }
  };
  for (const ref of REFERENCES) {
    const v = await visit(ref.url);
    const refused = v.error || v.status !== 200 || /don't have permission|access denied/i.test(v.text) || v.text.length < 500;
    if (refused) unavailable.push({...ref, tried_on: today, observed: v.error || 'HTTP ' + v.status + ': ' + v.text.slice(0, 160)});
    else {
      // Re-encoded on a blank page to keep the file small; nothing is drawn on it.
      const png = (await v.page.screenshot()).toString('base64'), blank = await v.context.newPage();
      const webp = await blank.evaluate(async image => { const img = new Image(); img.src = 'data:image/png;base64,' + image; await img.decode();
        const canvas = document.createElement('canvas'); canvas.width = img.width; canvas.height = img.height; canvas.getContext('2d').drawImage(img, 0, 0);
        return canvas.toDataURL('image/webp', 0.9).split(',')[1]; }, png);
      fs.writeFileSync(path.join(out, ref.file), Buffer.from(webp, 'base64'));
      captured.push({...ref, captured_on: today, http_status: v.status, page_title: v.title});
    }
    if (v.context) await v.context.close();
  }
  for (const ref of CITED) {
    const v = await visit(ref.url);
    unavailable.push({...ref, cited_in: 'approved proposal', tried_on: today,
      observed: v.error ? 'The browser reported: ' + v.error : 'HTTP ' + v.status + ', page text begins: "' + v.text.slice(0, 150) + '"'});
    if (v.context) await v.context.close();
  }
  const version = browser.version();
  await browser.close();
  fs.writeFileSync(path.join(out, 'references.json'), JSON.stringify({schema: 'parcel-delivery-manager.reference-captures.v1', browser: 'Chromium ' + version,
    viewport: VIEWPORT.width + ' x ' + VIEWPORT.height + ' CSS px, top of the page', captured, unavailable}, null, 2) + '\n');
  console.log('Captured ' + captured.length + ' reference page(s); ' + unavailable.length + ' could not be captured. See ' + path.relative(process.cwd(), out));
})();
