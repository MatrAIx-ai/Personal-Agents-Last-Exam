'use strict';

// Captures public Rinse reference material for the GUI comparison (review evidence only;
// never runtime assets). Page captures are viewport screenshots of public pages; App Store
// items are the vendor-published listing images saved byte-for-byte. No login, no account
// creation, no form submission. robots.txt asks for a 2 s crawl delay, which is respected.
// Usage: node tests/reference.cjs [output-dir]

const fs = require('node:fs');
const path = require('node:path');
const https = require('node:https');
const crypto = require('node:crypto');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {findSensitive, pixelate} = require('./redact.cjs');
const dir = path.resolve(process.argv[2] || path.join(appRoot, 'evidence/reference'));
const viewport = {width: 1280, height: 900};
const STORE = 'https://apps.apple.com/us/app/rinse-laundry-dry-cleaning/id694798172';
const IMAGE = 'https://is1-ssl.mzstatic.com/image/thumb/';

const PAGES = [
  {id: 'R01', workflow: 'W1', file: 'R01-wash-fold-pricing.png', url: 'https://www.rinse.com/services-pricing/wash-and-fold/', anchor: 'Compare Wash & Fold bags',
    shows: 'Wash & Fold priced per bag, chosen before scheduling a pickup.'},
  {id: 'R02', workflow: 'W1', file: 'R02-dry-cleaning-prices.png', url: 'https://www.rinse.com/services-pricing/dry-cleaning/', anchor: 'Tops',
    shows: 'Dry Cleaning priced per item, in price cards under the list\'s headings (Tops, Bottoms and Full body in view).'},
  {id: 'R03', workflow: 'W1', file: 'R03-detergent-faq.png', url: 'https://www.rinse.com/faqs/wash-fold/what-type-of-detergent-can-i-choose-from/', anchor: 'What type of detergent can I choose from?',
    shows: 'Detergent choice saved on the customer profile and applied to Wash & Fold.'},
  {id: 'R04', workflow: 'W2', file: 'R04-time-window-faq.png', url: 'https://www.rinse.com/faqs/my-first-rinse/what-time-will-you-come-by/', anchor: 'What time will you come by?',
    shows: 'Pickups and deliveries happen in a fixed evening window chosen at scheduling.'},
  {id: 'R05', workflow: 'W2', file: 'R05-app-store-listing.png', url: STORE, anchor: 'Screenshots', store: true,
    shows: 'Public App Store listing with the vendor-published app screenshots used as R06, R07, R12 and R13.'},
  {id: 'R08', workflow: 'W3', file: 'R08-cancel-reschedule-faq.png', url: 'https://www.rinse.com/faqs/pick-up-and-delivery/what-if-i-need-to-cancel-my-rinse/', anchor: 'What if I need to cancel my Rinse?',
    shows: 'Cancel or reschedule an upcoming pickup before the visit.'},
  {id: 'R09', workflow: 'W4', file: 'R09-how-it-works.png', url: 'https://www.rinse.com/how-it-works/', anchor: 'First Pickup Essentials',
    shows: 'Pickup → cleaning → delivery stages with an 8–10 PM window.'},
  {id: 'R10', workflow: 'W4', file: 'R10-after-pickup-faq.png', url: 'https://www.rinse.com/faqs/my-first-rinse/what-happens-after-you-pick-up-my-order/', anchor: 'What happens after you pick up my order?',
    shows: 'What the customer is told after pickup (inventory and progress).'},
  {id: 'R11', workflow: 'W4', file: 'R11-total-cost-faq.png', url: 'https://www.rinse.com/faqs/my-first-rinse/how-will-i-know-the-total-cost/', anchor: 'How will I know the total cost?',
    shows: 'How the itemized total is communicated after cleaning (closest public reference to the invoice).'}
];
const IMAGES = [
  {id: 'R06', workflow: 'W2', file: 'R06-app-choose-pickup-date.jpg', path: 'PurpleSource211/v4/1e/5c/b0/1e5cb0a0-da45-3beb-fba5-69b4c2f22bcb/b3209e1a-01fd-4e14-9623-7dea9583aced_iPhone-6.5-1284-03.jpg/600x1300bb.jpg',
    shows: '"Choose your pickup date" date cards, the evening window text and "Your delivery is scheduled for" card.'},
  {id: 'R07', workflow: 'W2', file: 'R07-app-services-delivery.jpg', path: 'PurpleSource211/v4/7e/18/90/7e189076-b6c2-d1f2-dc97-54c1cd7f517e/iPhone-3.0.jpg/600x1300bb.jpg',
    shows: '"Services & delivery" step 3/3: service row with Added, delivery date with Edit, "Schedule my order".'},
  {id: 'R12', workflow: 'W4', file: 'R12-app-track-pickup.jpg', path: 'PurpleSource211/v4/18/db/65/18db657e-6a17-c2c5-b073-715ef476013a/6c398c3b-9be2-4374-b960-4f7de4d097c8_iPhone-6.5-1284-05.jpg/600x1300bb.jpg',
    shows: 'Progress tracker (Depart → You are next → Your place) with pickup info and arrival window.'},
  {id: 'R13', workflow: 'W4', file: 'R13-app-pickup-scheduled.jpg', path: 'PurpleSource221/v4/3a/27/72/3a277254-3169-4169-5d9b-baa662846389/6b2deb57-a386-4b56-b435-1c3fa3ebd259_iPhone-6.5-1284-02.jpg/600x1300bb.jpg',
    shows: 'Home screen card "Pickup scheduled" for an upcoming order.'}
];

const pause = ms => new Promise(r => setTimeout(r, ms));
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function download(url, file) {
  return new Promise((resolve, reject) => {
    https.get(url, {headers: {'User-Agent': 'Mozilla/5.0 (review evidence capture)'}}, res => {
      if (res.statusCode !== 200) { res.resume(); reject(new Error(url + ' returned ' + res.statusCode)); return; }
      const out = fs.createWriteStream(file);
      res.pipe(out);
      out.on('finish', () => out.close(() => resolve({status: res.statusCode, type: res.headers['content-type']})));
    }).on('error', reject);
  });
}

async function main() {
  fs.mkdirSync(dir, {recursive: true});
  const report = {schema: 'brightfold.reference-captures.v1', purpose: 'GUI comparison evidence only; not runtime assets and not redistributed in the App',
    started_at: new Date().toISOString(), viewport, browser: null, method: 'Public pages loaded without login; viewport screenshot after scrolling to the named anchor. App Store items are vendor-published listing images saved unmodified. Personal details in page screenshots are pixelated before they are kept: the visitor location the site shows in its header and photographs of real customers or staff (tests/redact.cjs).',
    inaccessible: [{workflow: 'W2/W3/W4', what: 'Signed-in Rinse scheduling, order detail, reschedule/cancel and receipt screens',
      reason: 'Reaching them requires creating a Rinse account (https://www.rinse.com/customers/start/ redirects to signup); the approved proposal excludes production-account collection.',
      alternative: 'Vendor-published App Store screenshots (R06, R07, R12, R13) plus public FAQ/service pages. Pending reviewer acceptance as the reference for these states.'}],
    captures: []};
  const browser = await chromium.launch();
  report.browser = 'Chromium ' + browser.version();
  try {
    const page = await browser.newPage({viewport, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
    for (const item of PAGES) {
      const target = path.join(dir, item.file);
      const entry = {id: item.id, workflow: item.workflow, kind: 'page screenshot', url: item.url, shows: item.shows, file: item.file, captured_at: null};
      try {
        const response = await page.goto(item.url, {waitUntil: 'domcontentloaded', timeout: 45000});
        await page.waitForTimeout(3000);
        const anchor = page.getByText(item.anchor, {exact: false}).first();
        if (await anchor.count()) await anchor.scrollIntoViewIfNeeded().catch(() => {});
        if (!item.store) await page.evaluate(() => window.scrollBy(0, -90));
        await page.waitForTimeout(600);
        // Personal details (the visitor's ZIP code, photos of real customers or staff) are pixelated before the file is kept.
        const boxes = item.store ? [] : (await findSensitive(page, 'viewport')).filter(b => b.y < viewport.height && b.y + b.h > 0);
        await page.screenshot({path: target});
        await pixelate(browser, target, boxes);
        Object.assign(entry, {captured_at: new Date().toISOString(), http_status: response?.status() ?? null, final_url: page.url(), title: await page.title(), anchor: item.anchor, sha256: sha(target), status: 'captured',
          ...(boxes.length ? {redactions: boxes.map(b => ({reason: b.reason, box: [b.x, b.y, b.w, b.h], box_format: 'x,y,w,h in screenshot pixels', method: 'mosaic (tests/redact.cjs)'}))} : {})});
      } catch (error) {
        Object.assign(entry, {status: 'failed', error: error.message.split('\n')[0]});
      }
      report.captures.push(entry);
      await pause(2500);
    }
    for (const item of IMAGES) {
      const target = path.join(dir, item.file);
      const url = IMAGE + item.path;
      const entry = {id: item.id, workflow: item.workflow, kind: 'vendor-published App Store listing image (unmodified bytes)', listing: STORE, url, shows: item.shows, file: item.file};
      try {
        const res = await download(url, target);
        Object.assign(entry, {captured_at: new Date().toISOString(), http_status: res.status, content_type: res.type, sha256: sha(target), status: 'captured'});
      } catch (error) {
        Object.assign(entry, {status: 'failed', error: error.message});
      }
      report.captures.push(entry);
    }
  } finally {
    await browser.close();
  }
  report.captures.sort((a, b) => a.id.localeCompare(b.id));
  report.finished_at = new Date().toISOString();
  fs.writeFileSync(path.join(dir, 'captures.json'), JSON.stringify(report, null, 2) + '\n');
  const failed = report.captures.filter(c => c.status !== 'captured');
  console.log('Reference captures: ' + (report.captures.length - failed.length) + ' captured, ' + failed.length + ' failed → ' + dir);
  if (failed.length) process.exitCode = 1;
}

main().catch(error => { console.error(error); process.exitCode = 1; });
