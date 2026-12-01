#!/usr/bin/env node
'use strict';
// Captures the reference-product pages that can be opened without signing in,
// for the side-by-side comparison in evidence/README.md.
//   node evidence/tools/capture-reference.cjs [--chrome PATH] [--only NAME]
// It needs Playwright (`npm ci` and `npx playwright install chromium` in the
// repository root) and the network. Each page is opened signed out, in a fresh
// browser profile, at the same window sizes as Porchswap's own frames.
//
// Before the picture is taken:
// - members' photos and advertisers' pictures are blurred, and the seller's
//   name, picture and rating on a listing are masked: they are other people's;
// - the cookie notice is hidden, not accepted;
// - the site's location is set to Seattle, WA, so that the place it would guess
//   from the capturing machine's address is not in the picture.
// What each picture is, where it came from and what was masked goes to
// evidence/reference/references.json.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('playwright');

const out = path.resolve(__dirname, '..', 'reference');
const option = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const WIDE = { width: 1280, height: 900 }, PHONE = { width: 390, height: 844 };
const SEATTLE = JSON.stringify({ city: 'Seattle', state: 'WA', zipCode: '98101', longitude: -122.3321, latitude: 47.6062, source: 'zipcode' });
const firstListing = { OfferUp: 'a[href*="/item/detail/"]' };

const PAGES = [
  { name: 'offerup-01-home', product: 'OfferUp', url: 'https://offerup.com/', viewport: WIDE, workflow: 'W1 Listings', shows: 'The signed-out home page: search box, category row, the entry to posting, and tiles to browse by.' },
  { name: 'offerup-02-search', product: 'OfferUp', url: 'https://offerup.com/search?q=stroller', viewport: WIDE, workflow: 'W1 Listings', shows: 'Search results for "stroller": the result grid with price and place under each picture, and the category, price and condition filters beside it.' },
  { name: 'offerup-03-category', product: 'OfferUp', url: 'https://offerup.com/search?q=chair&category=home-and-garden', viewport: WIDE, workflow: 'W1 Listings', shows: 'The same search narrowed to one category.' },
  { name: 'offerup-04-listing', product: 'OfferUp', from: 'https://offerup.com/search?q=bike+panniers', viewport: WIDE, workflow: 'W2 Offers, W3 Messages, W4 Checkout and orders', shows: 'A listing page: pictures, title, price, condition, description, the seller with rating and join date, and the buttons to ask and to make an offer.' },
  { name: 'offerup-05-home-phone', product: 'OfferUp', url: 'https://offerup.com/', viewport: PHONE, workflow: 'Phone', shows: 'The home page at phone width.' },
  { name: 'offerup-06-search-phone', product: 'OfferUp', url: 'https://offerup.com/search?q=stroller', viewport: PHONE, workflow: 'Phone', shows: 'Search results at phone width: two tiles across, filters behind a button.' },
  { name: 'offerup-07-listing-phone', product: 'OfferUp', from: 'https://offerup.com/search?q=bike+panniers', viewport: PHONE, workflow: 'Phone', shows: 'A listing page at phone width.' },
  { name: 'offerup-08-make-offer-signed-out', product: 'OfferUp', from: 'https://offerup.com/search?q=bike+panniers', press: 'Make offer', viewport: WIDE, workflow: 'W2 Offers', shows: 'What pressing Make offer gives without an account: the request to log in. The offer box, the chat, checkout, selling and payouts are all behind it.' },
  { name: 'offerup-09-post-signed-out', product: 'OfferUp', url: 'https://offerup.com/', press: 'Post', viewport: WIDE, workflow: 'W1 Listings', shows: 'What pressing Post gives without an account.' }
];
// Mercari was tried too. Signed out and scripted, its search answers "No results found" for any word, so there is no
// page of it here; a picture of that would not be the product.

// Runs in the page: masks what belongs to other people and hides notices.
function mask(product) {
  const done = new Set();
  const style = document.createElement('style');
  style.textContent = 'img, picture, video, canvas, iframe { filter: blur(14px) !important; } header svg, nav svg { filter: none !important; }';
  document.head.append(style);
  done.add('listing photos and advertising pictures blurred');
  for (const person of document.querySelectorAll(product === 'OfferUp' ? 'a[href^="/p/"]' : 'a[href^="/u/"], [data-testid*="Seller" i]')) {
    person.style.setProperty('filter', 'blur(7px)', 'important');
    done.add('seller name, picture and rating masked');
  }
  for (const node of document.querySelectorAll('div, section, aside')) {
    const text = node.innerText || '';
    if (text.length < 600 && /cookies/i.test(text) && !/log in|sign up|sign in/i.test(text) && ['fixed', 'sticky'].includes(getComputedStyle(node).position)) { node.style.setProperty('display', 'none', 'important'); done.add('cookie notice hidden, not accepted'); }
  }
  for (const dialog of document.querySelectorAll('[role=dialog], [aria-modal=true]')) {
    const text = dialog.innerText || '';
    if (/cookie/i.test(text) && !/log in|sign up|sign in/i.test(text)) { dialog.style.setProperty('display', 'none', 'important'); done.add('cookie notice hidden, not accepted'); }
  }
  return [...done];
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const file = path.join(out, 'references.json');
  const known = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).references : [];
  const only = option('--only');
  const browser = await chromium.launch({ headless: true, ...(option('--chrome') ? { executablePath: option('--chrome') } : {}) });
  const results = [];
  for (const spec of PAGES) {
    if (only && spec.name !== only) { const kept = known.find(k => k.name === spec.name); if (kept) results.push(kept); continue; }
    const context = await browser.newContext({ viewport: spec.viewport, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'America/Los_Angeles',
      ...(spec.viewport === PHONE ? { isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + browser.version().split('.')[0] + '.0.0.0 Mobile Safari/537.36' }
        : { userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + browser.version().split('.')[0] + '.0.0.0 Safari/537.36' }) });
    if (spec.product === 'OfferUp') await context.addCookies(['ou.location', 'ou.location.jobs', 'ou.location.business.posting'].map(name => ({ name, value: encodeURIComponent(SEATTLE), domain: 'offerup.com', path: '/' })));
    const page = await context.newPage();
    const entry = { name: spec.name, file: spec.name + '.png', product: spec.product, workflow: spec.workflow, shows: spec.shows };
    try {
      let url = spec.url;
      if (spec.from) {
        await page.goto(spec.from, { waitUntil: 'domcontentloaded', timeout: 60000 });
        await page.waitForSelector(firstListing[spec.product], { timeout: 30000 });
        url = await page.locator(firstListing[spec.product]).first().evaluate(a => a.href);
        entry.found_through = spec.from;
      }
      const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(2500);
      const title = await page.title();
      const text = (await page.evaluate(() => document.body.innerText)).slice(0, 4000);
      // A sign-in wall, a robot check or an error page is not the page: say so instead of keeping its picture.
      if (!response || response.status() >= 400 || /verify you are human|are you a robot|access denied|captcha/i.test(title + ' ' + text.slice(0, 600))) throw new Error('The site did not serve the page (status ' + (response && response.status()) + ', title "' + title + '")');
      if (spec.press) {
        // One press on a control, signed out, to show where the site asks for an account. Nothing is typed or sent.
        await page.getByRole('button', { name: spec.press }).or(page.getByRole('link', { name: spec.press })).first().click({ timeout: 15000 });
        await page.waitForTimeout(2500);
        entry.pressed = spec.press;
      }
      const redactions = await page.evaluate(mask, spec.product);
      if (spec.product === 'OfferUp') redactions.push('location set to Seattle, WA by cookie, in place of the one the site guesses from the network address');
      await page.waitForTimeout(400);
      const picture = path.join(out, entry.file);
      await page.screenshot({ path: picture });
      const bytes = fs.readFileSync(picture);
      Object.assign(entry, {
        source_url: page.url(), page_title: title, captured_at: new Date().toISOString(), captured_by: 'the package author, signed out, with evidence/tools/capture-reference.cjs',
        browser: 'chromium ' + browser.version(), viewport: spec.viewport.width + 'x' + spec.viewport.height, device_scale_factor: 1,
        redactions, width: spec.viewport.width, height: spec.viewport.height, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex')
      });
      console.log('captured ' + entry.name + '  ' + page.url());
    } catch (error) {
      entry.not_captured = String(error.message).split('\n')[0].slice(0, 300);
      console.log('NOT captured ' + entry.name + ': ' + entry.not_captured);
    }
    results.push(entry);
    await context.close();
  }
  await browser.close();
  // Store previews and video stills are collected by collect-public-references.cjs; they stay, after the page captures.
  const others = known.filter(k => !PAGES.some(spec => spec.name === k.name));
  fs.writeFileSync(file, JSON.stringify({ schema: 'porchswap.reference-captures.v1', note: 'Pictures of other products\' pages, kept for review only; see NOTICE.', references: [...results, ...others] }, null, 1) + '\n');
})().catch(error => { console.error(error); process.exit(1); });
