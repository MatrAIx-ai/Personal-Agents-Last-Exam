#!/usr/bin/env node
'use strict';
// Records what the reference pages cited by the approved proposal return to an automated
// browser session. It needs outbound network access and Playwright, and is run by hand: it is
// not part of any test.
//
//   node scripts/probe-references.cjs
//
// It saves no image. The reference screenshots under evidence/reference/ were taken by the
// author by hand in an ordinary browser window, because these pages refuse an automated one;
// they are listed under `manual` in evidence/reference/references.json, which this script
// leaves as it is. Only the `automated` section is rewritten.
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');

const file = path.resolve(__dirname, '../evidence/reference/references.json');
const CITED = [
  {url: 'https://www.ups.com/us/en/track/change-delivery', product: 'UPS, changing a delivery'},
  {url: 'https://www.fedex.com/en-us/delivery-manager.html', product: 'FedEx Delivery Manager'},
  {url: 'https://www.fedex.com/en-us/customer-support/faqs/receiving/delivery/when-where-pickup-my-package.html', product: 'FedEx, when and where to pick up a package'}
];

(async () => {
  const record = JSON.parse(fs.readFileSync(file, 'utf8'));
  const browser = await chromium.launch({headless: true, proxy: process.env.HTTPS_PROXY ? {server: process.env.HTTPS_PROXY} : undefined});
  const results = [];
  for (const ref of CITED) {
    const context = await browser.newContext({viewport: {width: 1280, height: 1000}, acceptDownloads: false}), page = await context.newPage();
    let observed;
    try {
      const response = await page.goto(ref.url, {waitUntil: 'domcontentloaded', timeout: 45000});
      await page.waitForTimeout(4000);
      const text = (await page.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
      observed = 'HTTP ' + (response ? response.status() : '?') + ', page text begins: "' + text.slice(0, 150) + '"';
    } catch (e) { observed = 'The browser reported: ' + e.message.split('\n')[0]; }
    results.push({...ref, observed});
    await context.close();
  }
  record.automated = {tried_on: new Date().toISOString().slice(0, 10), browser: 'Chromium ' + browser.version() + ' (Playwright, headless)', results};
  await browser.close();
  fs.writeFileSync(file, JSON.stringify(record, null, 2) + '\n');
  console.log(results.map(r => r.product + ': ' + r.observed).join('\n'));
})();
