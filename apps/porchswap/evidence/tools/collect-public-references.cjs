#!/usr/bin/env node
'use strict';
// Collects public, official pictures of the reference products' own screens for the workflows that a signed-out
// visitor cannot open on the web: posting, offers, messages, checkout, the seller's own listings and the balance.
//   node evidence/tools/collect-public-references.cjs [--chrome PATH] [--only NAME]
// Two kinds of source, both published by the companies themselves and open without an account:
// - the preview images on each app's App Store page (their addresses come from Apple's public lookup service);
// - stills from videos on the company's own YouTube channel, the one its own website links to.
// It needs Playwright (`npm ci` and `npx playwright install chromium` in the repository root) and the network.
// Nothing is signed in to and nothing is typed anywhere; an advertisement before a video is waited out, not skipped.
//
// A store image is scaled to 700 pixels wide; a still is kept at the size the player showed it. Pictures of people
// are blurred. For each picture evidence/reference/references.json gets where it came from, when, the SHA-256 of the
// file as it was served and of the file kept here, and what was changed. A store page changes with each release of
// the app, so a later run can find other pictures at the same positions; the app version is recorded for that reason.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('playwright');

const out = path.resolve(__dirname, '..', 'reference');
const option = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const BY = 'the package author, signed out, with evidence/tools/collect-public-references.cjs';
const STORE_WIDTH = 700;

// `blur` boxes are fractions of the picture: [left, top, right, bottom].
const STORES = [
  { product: 'OfferUp', id: '468996152', pictures: [
    { n: 2, name: 'appstore-offerup-02-post-item', workflow: 'W1 Listings', shows: 'The posting form: photos, title, description, price, category, condition, and the Post button.' },
    { n: 3, name: 'appstore-offerup-03-chat', workflow: 'W3 Messages, W5 Pickup and handoff', shows: 'A chat about one listing: the buyer names a price, the seller agrees, and they settle a time to meet.' },
    { n: 5, name: 'appstore-offerup-05-profile', workflow: 'W2 Offers, W7 Safety', shows: 'A member\'s profile: join date, place, rating, counts bought and sold, what is verified, and their other items.', blur: [[0.155, 0.31, 0.375, 0.412]], masked: 'the portrait in the sample profile blurred' },
    { n: 6, name: 'appstore-offerup-06-search', workflow: 'W1 Listings, Phone', shows: 'Search on a phone: the search box and place, section chips, tiles two across with price and title, and the tab bar with home, inbox, post, selling and account.' }
  ] },
  { product: 'Mercari', id: '896130944', pictures: [
    { n: 1, name: 'appstore-mercari-01-make-offer', workflow: 'W2 Offers', shows: 'The offer sheet on someone else\'s listing: the item and its price, the amount offered, and three suggested amounts.' },
    { n: 2, name: 'appstore-mercari-02-listing', workflow: 'W2 Offers, W4 Checkout and orders', shows: 'A listing: title, when it was updated, condition, price, the buyer\'s fee on its own line, and the two ways to go on, Make offer and Add to cart.', blur: [[0.44, 0.278, 1, 0.45], [0.06, 0.345, 1, 0.715]], masked: 'the listing\'s photos, which show people, blurred' },
    { n: 4, name: 'appstore-mercari-04-account-balance', workflow: 'W6 Balance and payouts', shows: 'The account page: the balance beside followers and coupons, reviews and completed sales, and the entry to Selling with a count.', blur: [[0.085, 0, 0.31, 0.105]], masked: 'the portrait in the sample account blurred' },
    { n: 5, name: 'appstore-mercari-05-payments', workflow: 'W4 Checkout and orders', shows: 'On a listing: the seller with rating and completed sales, delivery, the payment methods taken, and the statement that the seller never receives the card details.', blur: [[0.085, 0.022, 0.24, 0.1]], masked: 'the portrait of the sample seller blurred' },
    { n: 6, name: 'appstore-mercari-06-chat', workflow: 'W3 Messages', shows: 'A conversation: the other member on top with a menu, the listing and its price pinned under the name, dated messages from both sides.', blur: [[0.36, 0.376, 0.455, 0.424]], masked: 'the small portrait beside the name blurred' },
    { n: 7, name: 'appstore-mercari-07-checkout-payment', workflow: 'W4 Checkout and orders', shows: 'Checkout, the payment method: the saved card with its last digits, adding a card, and the other ways to pay.' },
    { n: 8, name: 'appstore-mercari-08-selling', workflow: 'W1 Listings', shows: 'Selling, the member\'s own listings: tabs for listings, in progress and completed, a search of them, and on each listing its views, date, price and Edit.', blur: [[0.1, 0.478, 0.33, 0.57]], masked: 'the listing photo, which shows a person, blurred' },
    { n: 9, name: 'appstore-mercari-09-search', workflow: 'W1 Listings, Phone', shows: 'Search results on a phone: the words searched, filter chips for category and condition, and a grid of pictures with the price on each.' }
  ] }
];

const VIDEOS = [
  { product: 'Mercari', id: 'i1B52Z4U0xU', channel: 'https://www.youtube.com/@mercari_app', official: 'the channel that mercari.com links to from its help centre', stills: [
    { at: 5.5, name: 'video-mercari-sell-01-form', workflow: 'W1 Listings', shows: 'Sell an item, empty: photos, what is being sold, the description, then category, brand, condition and colour.' },
    { at: 13.5, name: 'video-mercari-sell-02-details', workflow: 'W1 Listings', shows: 'The same form with two photos, a title and a category filled in.' },
    { at: 16.5, name: 'video-mercari-sell-03-pricing', workflow: 'W1 Listings, W6 Balance and payouts', shows: 'The foot of the form: the price set, what is taken off, what the seller earns, and the List button.' },
    { at: 18.5, name: 'video-mercari-sell-04-listed', workflow: 'W1 Listings', shows: 'After List: "Your listing is live", with Sell another item and Share your listing.' }
  ] },
  { product: 'OfferUp', id: 'WU9pC5XGa4I', channel: 'https://www.youtube.com/@OfferUp', official: 'the channel that about.offerup.com links to', stills: [
    { at: 3.5, name: 'video-offerup-local-01-search', workflow: 'W1 Listings', format: 'jpeg', shows: 'Search results in the app, as the company\'s own short film draws them: tiles two across, each with price and title on one line.' },
    { at: 10.5, name: 'video-offerup-local-02-listing', workflow: 'W2 Offers, W5 Pickup and handoff', format: 'jpeg', shows: 'A listing in the same film: title, price, distance, the seller with rating and "Ready for pickup", and the Make offer button under it.', blur: [[0.165, 0.735, 0.27, 0.925]], masked: 'the portrait of the sample seller blurred' }
  ] }
];

// Runs in a blank page: scales the picture, blurs the boxes, and gives the result back as base64.
async function redraw({ data, type, width, boxes, as, quality }) {
  const source = await createImageBitmap(await (await fetch('data:' + type + ';base64,' + data)).blob());
  const w = width || source.width, h = Math.round(source.height * w / source.width);
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const pen = canvas.getContext('2d');
  pen.imageSmoothingEnabled = true; pen.imageSmoothingQuality = 'high';
  pen.drawImage(source, 0, 0, w, h);
  for (const [l, t, r, b] of boxes || []) {
    pen.save();
    pen.beginPath(); pen.rect(l * w, t * h, (r - l) * w, (b - t) * h); pen.clip();
    pen.filter = 'blur(' + Math.max(8, Math.round(w / 45)) + 'px)';
    pen.drawImage(source, 0, 0, w, h);
    pen.restore();
  }
  return { data: canvas.toDataURL(as, quality).split(',')[1], width: w, height: h, from: source.width + 'x' + source.height };
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const file = path.join(out, 'references.json');
  const book = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { schema: 'porchswap.reference-captures.v1', note: 'Pictures of other products\' pages, kept for review only; see NOTICE.', references: [] };
  const only = option('--only');
  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'], ...(option('--chrome') ? { executablePath: option('--chrome') } : {}) });
  const agent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/' + browser.version().split('.')[0] + '.0.0.0 Safari/537.36';
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'America/Los_Angeles', userAgent: agent });
  const bench = await context.newPage();
  const made = [];
  const keep = (entry, picture) => {
    fs.writeFileSync(path.join(out, entry.file), picture);
    Object.assign(entry, { bytes: picture.length, sha256: sha(picture) });
    made.push(entry);
    console.log('kept ' + entry.file + '  ' + entry.width + 'x' + entry.height + '  ' + picture.length + ' bytes');
  };
  const failed = (entry, error) => { entry.not_captured = String(error.message).split('\n')[0].slice(0, 300); made.push(entry); console.log('NOT kept ' + entry.name + ': ' + entry.not_captured); };

  for (const store of STORES) {
    if (only && !store.pictures.some(p => p.name === only)) continue;
    const lookup = 'https://itunes.apple.com/lookup?id=' + store.id + '&country=us&entity=software';
    let app;
    try { app = (await (await fetch(lookup, { headers: { 'user-agent': agent } })).json()).results[0]; } catch (error) { for (const p of store.pictures) failed({ name: p.name, product: store.product }, error); continue; }
    for (const spec of store.pictures) {
      if (only && spec.name !== only) continue;
      const entry = { name: spec.name, file: spec.name + '.jpg', product: store.product, kind: 'App Store preview image', workflow: spec.workflow, shows: spec.shows };
      try {
        const address = app.screenshotUrls[spec.n - 1].replace(/\/[^/]+$/, '/1290x2796bb.png');
        const response = await fetch(address, { headers: { 'user-agent': agent } });
        if (!response.ok) throw new Error('status ' + response.status + ' for ' + address);
        const served = Buffer.from(await response.arrayBuffer());
        const drawn = await bench.evaluate(redraw, { data: served.toString('base64'), type: 'image/png', width: STORE_WIDTH, boxes: spec.blur, as: 'image/jpeg', quality: 0.88 });
        Object.assign(entry, {
          source_url: 'https://apps.apple.com/us/app/id' + store.id, image_url: address, found_through: lookup,
          position: spec.n + ' of the ' + app.screenshotUrls.length + ' iPhone previews', publisher: app.sellerName, app_version: app.version, app_version_released: app.currentVersionReleaseDate,
          captured_at: new Date().toISOString(), captured_by: BY,
          source_size: drawn.from, source_bytes: served.length, source_sha256: sha(served),
          changes: ['scaled to ' + STORE_WIDTH + ' pixels wide and saved as JPEG', ...(spec.masked ? [spec.masked] : [])],
          width: drawn.width, height: drawn.height
        });
        keep(entry, Buffer.from(drawn.data, 'base64'));
      } catch (error) { failed(entry, error); }
    }
  }

  for (const video of VIDEOS) {
    if (only && !video.stills.some(s => s.name === only)) continue;
    const page = await context.newPage();
    const address = 'https://www.youtube.com/watch?v=' + video.id;
    try {
      await page.goto(address, { waitUntil: 'domcontentloaded', timeout: 45000 });
      await page.waitForSelector('#movie_player video', { timeout: 25000 });
      await page.waitForTimeout(2500);
      await page.evaluate(() => { const v = document.querySelector('#movie_player video'); v.muted = true; return v.play().catch(() => {}); });
      for (let i = 0; i < 90; i++) { if (!(await page.evaluate(() => document.querySelector('#movie_player').classList.contains('ad-showing')))) break; await page.waitForTimeout(1000); }
      await page.waitForFunction(() => { const v = document.querySelector('#movie_player video'); return v && v.readyState >= 2 && v.duration > 0; }, null, { timeout: 25000 });
      const title = (await page.title()).replace(/ - YouTube$/, '');
      // The player's own controls and overlays are taken out of the picture; the film itself is untouched.
      await page.addStyleTag({ content: '.ytp-chrome-top,.ytp-chrome-bottom,.ytp-gradient-top,.ytp-gradient-bottom,.ytp-pause-overlay,.ytp-watermark,.ytp-ce-element,.ytp-spinner,.ytp-bezel,.ytp-paid-content-overlay,.iv-branding,.annotation,.html5-endscreen,.ytp-overlay-top-left,.ytp-overlay-bottom-right,.ytp-fullscreen-quick-actions,.ytp-player-content{display:none!important;opacity:0!important}' });
      for (const spec of video.stills) {
        if (only && spec.name !== only) continue;
        const jpeg = spec.format === 'jpeg';
        const entry = { name: spec.name, file: spec.name + (jpeg ? '.jpg' : '.png'), product: video.product, kind: 'still from an official video', workflow: spec.workflow, shows: spec.shows };
        try {
          await page.evaluate(time => new Promise(done => { const v = document.querySelector('#movie_player video'); v.pause(); const ok = () => { v.removeEventListener('seeked', ok); done(); }; v.addEventListener('seeked', ok); v.currentTime = time; setTimeout(done, 5000); }), spec.at);
          await page.waitForTimeout(600);
          const shot = await page.locator('#movie_player video').screenshot();
          const drawn = await bench.evaluate(redraw, { data: shot.toString('base64'), type: 'image/png', width: 0, boxes: spec.blur, as: jpeg ? 'image/jpeg' : 'image/png', quality: 0.9 });
          Object.assign(entry, {
            source_url: address + '&t=' + Math.floor(spec.at) + 's', video_title: title, channel: video.channel, channel_is_official: video.official, at_seconds: spec.at,
            captured_at: new Date().toISOString(), captured_by: BY, browser: 'chromium ' + browser.version(),
            changes: ['the player\'s controls hidden; the frame as the player showed it in a 1600 by 1000 window', ...(jpeg ? ['saved as JPEG'] : []), ...(spec.masked ? [spec.masked] : [])],
            width: drawn.width, height: drawn.height
          });
          keep(entry, Buffer.from(drawn.data, 'base64'));
        } catch (error) { failed(entry, error); }
      }
    } catch (error) { for (const spec of video.stills) if (!only || spec.name === only) failed({ name: spec.name, product: video.product, kind: 'still from an official video' }, error); }
    await page.close();
  }
  await browser.close();

  // The page captures made by capture-reference.cjs stay as they are; these entries follow them, in the order above.
  const names = new Set([...STORES.flatMap(s => s.pictures), ...VIDEOS.flatMap(v => v.stills)].map(p => p.name));
  const fresh = new Map(made.map(entry => [entry.name, entry]));
  const mine = [...names].map(name => fresh.get(name) || book.references.find(r => r.name === name)).filter(Boolean);
  book.references = [...book.references.filter(r => !names.has(r.name)), ...mine];
  fs.writeFileSync(file, JSON.stringify(book, null, 1) + '\n');
  if (made.some(entry => entry.not_captured)) process.exitCode = 1;
})().catch(error => { console.error(error); process.exit(1); });
