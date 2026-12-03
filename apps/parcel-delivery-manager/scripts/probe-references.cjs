#!/usr/bin/env node
'use strict';
// Records what the reference pages cited by the approved proposal return to an automated
// browser session. It needs outbound network access and Playwright, and is run by hand: it is
// not part of any test.
//
//   node scripts/probe-references.cjs
//
// It saves no image. The screenshots of the cited pages under evidence/reference/ were taken by
// the author by hand in an ordinary browser window, because those pages refuse an automated
// one; they are listed under `manual` in evidence/reference/references.json. The script also
// tries the pages where the same products can be seen in use, or where the carriers publish
// pictures of them: what opened is what `in_use` in that file was captured from. Only the
// `automated` section is rewritten.
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const file = path.resolve(__dirname, '../evidence/reference/references.json');
const CITED = [
  {url: 'https://www.ups.com/us/en/track/change-delivery', product: 'UPS, changing a delivery'},
  {url: 'https://www.fedex.com/en-us/delivery-manager.html', product: 'FedEx Delivery Manager'},
  {url: 'https://www.fedex.com/en-us/customer-support/faqs/receiving/delivery/when-where-pickup-my-package.html', product: 'FedEx, when and where to pick up a package'}
];
// Not cited by the proposal: the products in use, and the carriers' listings of their apps.
const ALSO = [
  {url: 'https://www.fedex.com/fedextrack/', product: 'FedEx tracking'},
  {url: 'https://www.ups.com/track?loc=en_US', product: 'UPS tracking'},
  {url: 'https://www.ups.com/dropoff', product: 'UPS location finder'},
  {url: 'https://local.fedex.com/en/search?q=Hartford%2C+CT', product: 'FedEx location finder'},
  {url: 'https://apps.apple.com/us/app/fedex-mobile/id1010729050', product: 'FedEx Mobile, the listing in the App Store'},
  {url: 'https://apps.apple.com/us/app/ups-mobile/id336377331', product: 'UPS app, the listing in the App Store'}
];

(async () => {
  const record = JSON.parse(fs.readFileSync(file, 'utf8'));
  const browser = await chromium.launch({headless: true, proxy: process.env.HTTPS_PROXY ? {server: process.env.HTTPS_PROXY} : undefined});
  const results = [], also = [];
  for (const [list, into] of [[CITED, results], [ALSO, also]]) for (const ref of list) {
    const context = await browser.newContext({viewport: {width: 1280, height: 1000}, acceptDownloads: false}), page = await context.newPage();
    let observed;
    try {
      const response = await page.goto(ref.url, {waitUntil: 'domcontentloaded', timeout: 45000});
      await page.waitForTimeout(4000);
      const text = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
      observed = 'HTTP ' + (response ? response.status() : '?') + ', page text begins: "' + text.slice(0, 150) + '"';
    } catch (e) { observed = 'The browser reported: ' + e.message.split('\n')[0]; }
    into.push({...ref, observed});
    await context.close();
  }
  record.automated = {tried_on: new Date().toISOString().slice(0, 10), browser: 'Chromium ' + browser.version() + ' (Playwright, headless)', results, also};
  await browser.close();
  fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
  console.log([...results, ...also].map(r => r.product + ': ' + r.observed).join('\n'));
})();
