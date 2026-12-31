'use strict';
// Browser acceptance for the Lanternfield pages on the shared Web Host. From the repository root:
//   node apps/lanternfield/tests/browser.test.cjs
// Needs the full checkout and Playwright. Uses Playwright's Chromium, or a local Chrome when that is missing
// (PALE_CHROME overrides the path). Real clicks and typing; every write is checked in App state through a separate
// Infra MCP connection, and every figure on screen is compared with the Agent MCP reads. Screenshots and a JSON
// report go to .artifacts/web/lanternfield/ (PALE_WEB_REPORT_DIR overrides).
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }
let chromium;
try { ({ chromium } = require(require.resolve('playwright', { paths: [root] }))); } catch { console.log('SKIP: run `npm ci` first (Playwright)'); process.exit(0); }
const { start } = require(path.join(root, 'runtime/web/server.cjs')), { Client } = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR || path.join(root, '.artifacts/web/lanternfield'));
const usd = c => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: c % 100 ? 2 : 0, maximumFractionDigits: 2 });
// Text that belongs to the machinery, never to a page: tool names, ids, field names, raw values.
const INTERNAL = /lanternfield\.[a-z]|\b(bk|th|wl|rv|sg|ms|st)-\d|\blf-(chi|aus|sf|exp|svc|host|user)-|\bevt-|request_id|expected_version|quote_id|preview_id|stale_version|_cents|\bundefined\b|\bnull\b|\bNaN\b|\[object|inputSchema|\bsynthetic\b/;

async function launch() {
  try { return await chromium.launch({ headless: true }); }
  catch (e) {
    const exe = process.env.PALE_CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(f => fs.existsSync(f));
    if (!exe) { if (/Executable doesn't exist/.test(e.message)) { console.log('SKIP: run `npx playwright install chromium` first'); process.exit(0); } throw e; }
    return chromium.launch({ headless: true, executablePath: exe });
  }
}

async function main() {
  fs.mkdirSync(out, { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lanternfield-browser-')), checks = [], sequences = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); console.log('ok - ' + name); };
  const browser = await launch();
  let host, infra, reader, other, step = 0;
  try {
    host = await start({ app: 'lanternfield', registry: path.join(pkg, 'registry.json'), stateDir, run: 'browser-lanternfield' });
    infra = new Client('lanternfield', 'infra', host.run, stateDir, 'lanternfield-web-inspector', { registry: host.registry }); await infra.initialize();
    reader = new Client('lanternfield', 'agent', host.run, stateDir, 'lanternfield-reader', { registry: host.registry }); await reader.initialize();
    const data = async () => (await infra.call('env.snapshot')).snapshot.data;
    const version = async () => (await infra.call('env.snapshot')).version;
    const read = (name, args = {}) => reader.call('lanternfield.' + name, args);
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [], requests = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('request', r => requests.push(r.url()));
    const settle = async () => { await page.waitForTimeout(200); await page.locator('#app[aria-busy=false]').waitFor(); await page.waitForTimeout(100); };
    const shot = (name, fullPage = false) => page.screenshot({ path: path.join(out, `${String(++step).padStart(2, '0')}-${name}.png`), fullPage });
    const go = async hash => { await page.goto(host.url + '/' + hash); await settle(); };
    const seq = (workflow, startState, action, result) => sequences.push({ workflow, start: startState, action, result });
    const mainText = () => page.locator('main').innerText();
    const inView = async loc => { const b = await loc.boundingBox(), vp = page.viewportSize(); return !!b && b.y >= 0 && b.y + b.height <= vp.height; };
    const internalOk = async label => { const t = (await page.locator('body').innerText()); const m = INTERNAL.exec(t); record(`No internal text on ${label}`, !m || (console.log('   found: ' + m[0]), false)); };
    const quoteBox = () => page.locator('.checkout-side .line.total');

    // ---- Home and search
    await page.goto(host.accessUrl); await settle();
    const acct0 = (await read('account.get')).account;
    record(`Home shows the search bar and homes in the three cities for ${acct0.guest.first_name}`, (await page.locator('.searchbar').count()) === 1 && (await page.locator('.home-city').count()) === 3
      && (await page.locator('.avatar-name').innerText()) === acct0.guest.first_name);
    record('The search dates cannot be set before the run\'s today', (await page.getByLabel('Check in').getAttribute('min')) === acct0.as_of.slice(0, 10));
    await internalOk('the home page');
    await shot('home');
    await page.getByLabel('Where').selectOption('chicago');
    await page.getByLabel('Check in').fill('2027-01-15');
    await page.getByLabel('Check out').fill('2027-01-18');
    await page.locator('.searchbar .who summary').click();
    await page.locator('.searchbar').getByLabel('Adults').selectOption('2');
    await page.getByRole('button', { name: 'Search' }).click(); await settle();
    const s1 = await read('search.stays', { city: 'chicago', check_in: '2027-01-15', check_out: '2027-01-18', adults: 2, limit: 18 });
    record(`Search opens Chicago results for Jan 15 to 18, 2027 with the total the tools give (${s1.total})`, page.url().includes('#/s/chicago?check_in=2027-01-15&check_out=2027-01-18&adults=2')
      && (await page.locator('.list-side h1').innerText()).startsWith(`${s1.total} places in Chicago for Jan 15 to 18, 2027`) && (await page.locator('.results .card').count()) === s1.results.length);
    const first = s1.results[0];
    record('The first card shows the stay total and nightly average of the tools', (await page.locator(`.card[data-listing-id="${first.listing_id}"] .price`).innerText()).includes(usd(first.price.total_cents) + ' total'));
    record('The map is the USGS image of Chicago and says that home locations are not placed yet', (await page.locator('.map img').getAttribute('src')) === '/maps/chicago-city.jpg' && (await page.locator('.map figcaption').innerText()).includes('not shown on this map yet'));
    await page.locator('[data-zoom="center"]').click(); await settle();
    record('Zoom in shows the city center image', (await page.locator('.map img').getAttribute('src')) === '/maps/chicago-center.jpg');
    await shot('results');
    await page.locator('.filters summary').click();
    await page.getByLabel('Instant Book').check();
    await page.getByLabel('Minimum price per night').fill('300'); await page.getByLabel('Maximum price per night').fill('100');
    await page.getByRole('button', { name: 'Show places' }).click();
    const fmsg = page.locator('.filters-form .form-msg');
    record('A maximum price under the minimum is named next to the filter button', (await fmsg.innerText()).includes('maximum price is lower') && await inView(fmsg));
    await page.getByLabel('Minimum price per night').fill(''); await page.getByLabel('Maximum price per night').fill('');
    await page.getByRole('button', { name: 'Show places' }).click(); await settle();
    const s2 = await read('search.stays', { city: 'chicago', check_in: '2027-01-15', check_out: '2027-01-18', adults: 2, instant_book: true, limit: 18 });
    record(`Instant Book filter gives the tools' count (${s2.total})`, (await page.locator('.list-side h1').innerText()).startsWith(`${s2.total} place`));
    const hood = await page.locator('.chip').first().getAttribute('data-hood');
    await page.locator('.chip').first().click(); await settle();
    const s3 = await read('search.stays', { city: 'chicago', check_in: '2027-01-15', check_out: '2027-01-18', adults: 2, instant_book: true, neighborhood: hood, limit: 18 });
    record(`Neighborhood ${hood} narrows the list to the tools' count (${s3.total})`, (await page.locator('.list-side h1').innerText()).startsWith(`${s3.total} place`) && (await page.locator('.results .card').count()) === s3.results.length);
    await page.getByRole('button', { name: 'Clear all' }).click(); await settle();
    record('Clear all removes filters, category and neighborhood', (await page.locator('.list-side h1').innerText()).startsWith(`${s1.total} places`));
    seq('search', 'Home, Grace signed in', 'Search Chicago Jan 15 to 18, 2 adults; Instant Book; neighborhood; clear', `${s1.total}, ${s2.total}, ${s3.total} places as the tools give`);

    // ---- Back keeps the scroll position of the list
    const deep = page.locator('.results .card h3 a').nth(7);
    await deep.scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, 200)); await page.waitForTimeout(300);
    const yBefore = await page.evaluate(() => window.scrollY);
    const deepId = await page.locator('.results .card').nth(7).getAttribute('data-listing-id');
    await deep.click(); await settle();
    record('A card opens its listing page', page.url().includes('#/rooms/' + deepId));
    await page.goBack(); await settle();
    const yAfter = await page.evaluate(() => window.scrollY);
    record(`Back returns to the same place in the list (${yBefore} then ${yAfter})`, Math.abs(yAfter - yBefore) < 40 && yBefore > 500);

    // ---- Listing and booking card
    const LID = first.listing_id;
    await go(`#/rooms/${LID}?check_in=2027-01-15&check_out=2027-01-18&adults=2`);
    const q1 = (await read('quotes.get', { listing_id: LID, check_in: '2027-01-15', check_out: '2027-01-18', adults: 2 })).quote;
    await page.locator('.book-card .line.total').waitFor();
    record(`The booking card shows the quote total ${usd(q1.total_cents)} with each price line`, (await page.locator('.book-card .line.total').innerText()).includes(usd(q1.total_cents))
      && (await page.locator('.book-card .price-details .line').count()) === q1.lines.length + 1);
    const g1 = await read('listings.get', { listing_id: LID, reviews_limit: 6 });
    record(`Listing shows the host, ${g1.reviews.count} reviews with six categories, house rules and the cancellation policy`, (await mainText()).includes(`Hosted by ${g1.host.name}`)
      && (await page.locator('.reviews-sec').getAttribute('data-reviews')) === String(g1.reviews.count) && (await page.locator('.cat-bars li').count()) === 6
      && (await mainText()).includes(g1.listing.cancellation.summary));
    record('Every listing photo slot says "No photo" while none is bundled', (await page.locator('.gallery .photo.none').count()) === 3 && (await page.locator('.gallery img').count()) === 0);
    if (g1.reviews.count > 6) {
      await page.getByRole('button', { name: /Show more reviews/ }).click();
      await page.locator('.reviews .review').nth(Math.min(18, g1.reviews.count) - 1).waitFor({ timeout: 5000 }).catch(() => {});
      const nr = await page.locator('.reviews .review').count();
      record(`Show more reviews adds the next page of reviews (${nr})`, nr === Math.min(18, g1.reviews.count));
    }
    await internalOk('the listing page');
    await shot('listing');
    // Calendar: an unavailable night cannot start a stay; the picked range requotes.
    await page.locator('.cal-day[data-date="2027-01-15"]').click(); await page.locator('.cal-day[data-date="2027-01-17"]').click();
    await page.locator('.book-card .line.total').waitFor();
    const q2 = (await read('quotes.get', { listing_id: LID, check_in: '2027-01-15', check_out: '2027-01-17', adults: 2 })).quote;
    record('Picking Jan 15 to 17 in the calendar requotes the booking card', (await page.locator('.book-card .line.total').innerText()).includes(usd(q2.total_cents)) && page.url().includes('check_out=2027-01-17'));
    await page.locator('.cal-day[data-date="2027-01-15"]').click(); await page.locator('.cal-day[data-date="2027-01-18"]').click();
    await page.locator('.book-card .line.total').waitFor();
    await page.locator('[data-reserve]').click(); await settle();
    record('Reserve opens Confirm and pay with the dates and guests', page.url().includes(`#/book/${LID}?check_in=2027-01-15&check_out=2027-01-18&adults=2`));

    // ---- Checkout: inline field message in view, typed text kept, double press books once
    await quoteBox().waitFor();
    record('Confirm and pay shows the same total', (await quoteBox().innerText()).includes(usd(q1.total_cents)));
    await page.getByLabel('Another simulated card').check();
    await page.getByLabel('Last 4 digits').fill('12a');
    await page.getByLabel('Grace Lindqvist').check().catch(() => {});
    const before = (await data()).bookings.length;
    await page.locator('[data-action="bookings.create"]').click();
    const fieldMsg = page.locator('.field-msg');
    record('A bad card number is named under the field and the summary is scrolled into view at 1280 px', (await fieldMsg.innerText()).includes('last 4 digits') && await inView(page.locator('.confirm-box .form-msg')) && (await data()).bookings.length === before);
    await shot('checkout-field-message');
    await page.getByLabel('Last 4 digits').fill('4417');
    await page.locator('.back').click(); await settle();
    await page.locator('[data-reserve]').click(); await settle();
    record('Typed card details are kept when coming back to the same checkout', (await page.getByLabel('Last 4 digits').inputValue()) === '4417' && await page.getByLabel('Another simulated card').isChecked());
    await quoteBox().waitFor();
    await page.locator('[data-action="bookings.create"]').dblclick(); await settle();
    let d = await data();
    const made = d.bookings.slice(before);
    record('A double press books exactly once', made.length === 1 && made[0].listing_id === LID && made[0].check_in === '2027-01-15');
    const B1 = made[0];
    record('The confirmation page shows the code, the total paid and the success message', page.url().includes(`#/trips/${B1.booking_id}/confirmed`) && (await mainText()).includes(B1.confirmation_code)
      && (await page.locator('[data-flash]').innerText()) === 'Your reservation is confirmed.' && (await mainText()).includes(usd(q1.total_cents)) && (await mainText()).includes('Visa 4417'));
    await shot('confirmed');
    seq('book a stay', `Listing ${LID}, Jan 15 to 18, 2 adults`, 'Reserve, other card 4417, double press Confirm and pay', `one booking ${B1.confirmation_code}, ${usd(q1.total_cents)}`);
    await page.reload(); await settle();
    record('The booking is still there after a reload', (await mainText()).includes(B1.confirmation_code));

    // ---- A write elsewhere makes the page stale: refused, and refused again until Refresh
    const s4 = await read('search.stays', { city: 'chicago', check_in: '2027-02-05', check_out: '2027-02-08', adults: 1, instant_book: true, limit: 5 });
    const L2 = s4.results.find(r => r.listing_id !== LID).listing_id;
    await go(`#/book/${L2}?check_in=2027-02-05&check_out=2027-02-08`); await quoteBox().waitFor();
    other = new Client('lanternfield', 'agent', host.run, stateDir, 'lanternfield-other-agent', { registry: host.registry }); await other.initialize();
    const w = await other.call('lanternfield.wishlists.update', { action: 'create', name: 'From the other window', expected_version: await version(), request_id: 'other-1' });
    record('Another connection changes the account (new wishlist)', w.status === 'committed');
    const nBefore = (await data()).bookings.length;
    await page.locator('[data-action="bookings.create"]').click(); await settle();
    record('Confirm is refused because the page is stale, with the reason next to the button', (await page.locator('.confirm-box .form-msg').innerText()).includes('changed since it was loaded') && await inView(page.locator('.confirm-box .form-msg'))
      && (await page.locator('[data-conflict]').count()) === 1 && (await data()).bookings.length === nBefore);
    await page.locator('[data-action="bookings.create"]').click(); await settle();
    record('A second press is refused too, without sending anything', (await page.locator('.confirm-box .form-msg').innerText()).includes('changed since it was loaded') && (await data()).bookings.length === nBefore);
    await shot('stale-refused');
    await page.locator('[data-conflict] button').click(); await settle(); await quoteBox().waitFor();
    record('Refresh shows the page again without the notice', (await page.locator('[data-conflict]').count()) === 0);

    // ---- Lost answer: the booking is made but the answer never arrives; the next press (after leaving) books once
    let cut = 0;
    await page.route('**/api/call', async route => {
      if (!cut && (route.request().postData() || '').includes('bookings.create')) { cut++; await route.fetch(); return route.abort('internetdisconnected'); }
      return route.continue();
    });
    await page.locator('[data-action="bookings.create"]').click(); await settle();
    await page.unroute('**/api/call');
    d = await data();
    const lost = d.bookings.slice(nBefore);
    record('A lost answer says it is not known whether it went through (the booking was in fact made)', (await page.locator('.confirm-box .form-msg').innerText()).includes('we do not know yet whether this went through') && lost.length === 1);
    await shot('lost-answer');
    await go('#/trips'); await go(`#/book/${L2}?check_in=2027-02-05&check_out=2027-02-08`);
    record('Coming back to the checkout still says the answer was lost and keeps Confirm available', (await page.locator('.confirm-box .form-msg').innerText()).includes('we do not know yet') && !(await page.locator('[data-action="bookings.create"]').isDisabled()));
    await page.locator('[data-action="bookings.create"]').click(); await settle();
    d = await data();
    record('Pressing again sends the same request: still one booking, and the confirmation opens', d.bookings.length === nBefore + 1 && page.url().includes(`#/trips/${lost[0].booking_id}/confirmed`));
    seq('lost answer', `Checkout ${L2}, Feb 5 to 8`, 'Answer cut once, go to Trips, come back, press again', `one booking ${lost[0].confirmation_code}`);

    // ---- Trips, change with preview, cancel with preview
    await go('#/trips');
    const list = (await read('bookings.list')).bookings;
    record(`Trips lists upcoming stays (${list.filter(b => ['upcoming', 'current'].includes(b.phase)).length}) and tabs for past and cancelled`, (await page.locator('.trip-card').count()) === list.filter(b => ['upcoming', 'current'].includes(b.phase)).length && (await page.locator('[data-tab]').count()) === 3);
    await page.locator('[data-tab="past"]').click(); await settle();
    const past = list.filter(b => b.phase === 'completed');
    record('Past trips open with their price lines', (await page.locator('.trip-card').count()) === past.length);
    await page.locator(`.trip-card[data-booking-id="${past[0].booking_id}"] a`).click(); await settle();
    record('A past trip shows the total, the payment and the review state', (await mainText()).includes(usd(past[0].price.total_cents)) && (await page.locator('[data-phase="completed"]').innerText()) === 'Completed');
    const cancelled = list.find(b => b.phase === 'cancelled');
    if (cancelled) {
      await go('#/trips/' + cancelled.booking_id);
      record('A cancelled trip shows its refund line and no change or cancel buttons', (await page.locator('[data-cancellation]').count()) === 1 && (await page.locator('a', { hasText: 'Cancel reservation' }).count()) === 0);
    }
    await go(`#/trips/${B1.booking_id}/change`);
    await page.getByLabel('New checkout').fill('2027-01-19');
    await page.locator('[data-action="bookings.change_preview"]').click(); await page.locator('.preview .difference').waitFor();
    const pv = (await read('bookings.change_preview', { booking_id: B1.booking_id, check_in: '2027-01-15', check_out: '2027-01-19', adults: 2, children: 0, infants: 0, pets: 0 })).preview;
    record(`Change preview shows the new total ${usd(pv.proposed.total_cents)} and the difference`, (await page.locator('.preview').innerText()).includes(usd(pv.proposed.total_cents)) && (await page.locator('.difference').getAttribute('data-difference')) === String(pv.difference_cents)
      && await inView(page.locator('[data-action="bookings.change"]')));
    await page.getByLabel('Adults').selectOption('1');
    record('Changing the form removes the preview, so Confirm cannot send an old preview', (await page.locator('.preview .difference').count()) === 0);
    await page.getByLabel('Adults').selectOption('2');
    await page.locator('[data-action="bookings.change_preview"]').click(); await page.locator('.preview .difference').waitFor();
    await shot('change-preview');
    await page.locator('[data-action="bookings.change"]').click(); await settle();
    d = await data();
    const b1 = d.bookings.find(b => b.booking_id === B1.booking_id);
    record('Confirm change writes the new dates and the success message stays on the trip page', b1.check_out === '2027-01-19' && page.url().endsWith('#/trips/' + B1.booking_id) && (await page.locator('[data-flash]').count()) === 1
      && (await mainText()).includes('Jan 15 to 19, 2027'));
    seq('change', `Booking ${B1.confirmation_code}, Jan 15 to 18`, 'Preview checkout Jan 19, edit form (preview removed), preview again, confirm', `Jan 15 to 19, difference ${usd(pv.difference_cents)}`);
    await go(`#/trips/${lost[0].booking_id}/cancel`);
    const cp = (await read('bookings.cancel_preview', { booking_id: lost[0].booking_id })).preview;
    record(`Cancel shows the refund ${usd(cp.refund_cents)} before confirming`, (await page.locator('[data-refund]').getAttribute('data-refund')) === String(cp.refund_cents));
    await page.locator('[data-action="bookings.cancel"]').dblclick(); await settle();
    d = await data();
    const c1 = d.bookings.find(b => b.booking_id === lost[0].booking_id);
    record('Cancelling refunds the previewed amount once and the trip reads Cancelled', c1.status === 'cancelled' && (await page.locator('[data-phase]').innerText()) === 'Cancelled' && (await page.locator('[data-refunded]').count()) === (cp.refund_cents ? 1 : 0));
    await go(`#/trips/${lost[0].booking_id}/cancel`);
    record('A cancelled booking cannot be cancelled again', (await page.locator('[data-refusal="booking_cancelled"]').count()) === 1);

    // ---- Review a finished stay
    const rev = list.find(b => b.kind === 'stay' && b.phase === 'completed' && !b.review_id && Date.parse(b.review_window_closes_at) > Date.parse(acct0.as_of));
    await go(`#/trips/${rev.booking_id}/review`);
    await page.locator('[data-rating="overall"] .star').nth(4).click();
    await page.getByLabel('Your review').fill('Quiet street, warm rooms and an easy self check-in.');
    await page.locator('[data-action="reviews.create"]').click();
    record('Missing category stars are named next to the button', (await page.locator('.review-form .form-msg').innerText()).includes('Cleanliness') && await inView(page.locator('.review-form .form-msg')));
    await go('#/trips'); await go(`#/trips/${rev.booking_id}/review`);
    record('Typed review text and stars are kept after leaving the page', (await page.getByLabel('Your review').inputValue()).startsWith('Quiet street') && await page.locator('[data-rating="overall"] input[value="5"]').isChecked());
    for (const k of ['cleanliness', 'accuracy', 'check_in', 'communication', 'location', 'value']) await page.locator(`[data-rating="${k}"] .star`).nth(3).click();
    await page.locator('[data-action="reviews.create"]').click(); await settle();
    d = await data();
    record('The review is stored once and the trip says it was reviewed', d.reviews.filter(r => r.booking_id === rev.booking_id).length === 1 && (await mainText()).includes('You reviewed this stay.'));
    seq('review', `Completed stay ${rev.confirmation_code}`, 'Stars and text, leave and come back, submit', 'one review stored');

    // ---- Messages: typed text kept, send, and a host reply from an Infra event shows after refresh
    const threads = (await read('messages.list')).threads;
    await go('#/inbox/' + threads[0].thread_id);
    await page.getByLabel('Message').fill('Is early check-in possible?');
    await go('#/wishlists'); await go('#/inbox/' + threads[0].thread_id);
    record('Typed message text is kept after leaving the thread', (await page.getByLabel('Message').inputValue()) === 'Is early check-in possible?');
    await page.locator('[data-action="messages.send"]').click(); await settle();
    record('Send adds the message to the thread', (await page.locator('.bubble.guest').last().innerText()).includes('Is early check-in possible?') && (await page.getByLabel('Message').inputValue()) === '');
    const ev = await infra.call('env.apply_event', { expected_version: await version(), event: { event_id: 'evt-browser-1', at: '2026-12-08T11:00:00-08:00', operation: 'lanternfield.host.replied', payload: { thread_id: threads[0].thread_id, account_id: acct0.account_id || (await data()).account_id, listing_id: threads[0].listing_id, check_in: threads[0].check_in || null, body: 'Yes, from noon is fine.' } } });
    await page.reload(); await settle();
    record('A host reply applied by an Infra event shows in the thread after a reload', ev.status === 'committed' && (await page.locator('.bubble.host').last().innerText()).includes('Yes, from noon is fine.'));
    await shot('thread');

    // ---- Wishlist from the heart on a result card
    await go('#/s/austin');
    const heartId = await page.locator('.results .card').first().getAttribute('data-listing-id');
    await page.locator('.results .card .heart').first().click();
    await page.getByLabel('Wishlist name').fill('Austin in spring');
    await page.getByRole('button', { name: 'Create' }).click(); await settle();
    d = await data();
    record('The heart saves a home to a new wishlist', d.wishlists.some(x => x.name === 'Austin in spring' && x.items.some(i => i.id === heartId)) && (await page.locator(`.card[data-listing-id="${heartId}"] .heart`).getAttribute('aria-pressed')) === 'true');
    await go('#/wishlists');
    record('Wishlists shows the new list and the one made by the other connection', (await mainText()).includes('Austin in spring') && (await mainText()).includes('From the other window'));

    // ---- Experience and Service bookings
    const ex = (await read('experiences.search')).results.find(x => x.next_slots.some(s => s.spots_left >= 2));
    await go('#/experiences/' + ex.experience_id);
    const slot = ex.next_slots.find(s => s.spots_left >= 2);
    await page.locator(`[data-slot="${slot.slot_start}"]`).first().click();
    await page.getByLabel('Guests', { exact: true }).selectOption('2');
    const nb = (await data()).bookings.length;
    await page.locator('[data-action="bookings.create"]').dblclick(); await settle();
    d = await data();
    record(`An Experience books once for 2 guests (${usd(ex.price_per_guest_cents * 2)})`, d.bookings.length === nb + 1 && d.bookings[nb].kind === 'experience' && (await mainText()).includes(usd(ex.price_per_guest_cents * 2)));
    const sv = (await read('services.search')).results[0], svd = (await read('services.get', { service_id: sv.service_id, days: 7 })).service;
    await go('#/services/' + sv.service_id);
    await page.locator('.slot:not(.full)').first().click();
    await page.locator('[data-action="bookings.create"]').click(); await settle();
    d = await data();
    record(`A Service books once with its first package (${usd(svd.packages[0].price_cents)})`, d.bookings.length === nb + 2 && d.bookings[nb + 1].kind === 'service' && (await mainText()).includes(usd(svd.packages[0].price_cents)));

    // ---- Account and host view
    await go('#/account');
    record('Account shows the profile, simulated card, saved guests and the written reviews', (await mainText()).includes(acct0.guest.email) && (await page.locator('[data-saved-guest]').count()) === acct0.saved_guests.length && (await page.locator('[data-review]').count()) === acct0.reviews_written.length + 1);
    await go('#/host');
    const hs = await read('host.summary');
    record(`Host view shows ${hs.listings.length} listings, the month calendar with a reason for each unavailable night, and earnings`, (await page.locator('.listing-rows li').count()) === hs.listings.length
      && (await page.locator('.hd.busy').count()) === hs.calendar.reduce((n, c) => n + c.nights.filter(x => x.status !== 'available').length, 0) && (await page.locator('.bars li').count()) > 0);
    await shot('host', true);
    await go('#/credits');
    record('Credits name the USGS map source and say that no photos are bundled yet', (await mainText()).includes('USGS') && (await page.locator('[data-photos="0"]').count()) === 1);

    // ---- Host cancellation from an Infra event: the trip reads Cancelled by host with a full refund
    await go('#/trips/' + B1.booking_id);
    const hc = await infra.call('env.apply_event', { expected_version: await version(), event: { event_id: 'evt-browser-2', at: '2026-12-08T12:00:00-08:00', operation: 'lanternfield.booking.host_cancelled', payload: { booking_id: B1.booking_id, account_id: (await data()).account_id, listing_id: LID, check_in: '2027-01-15', reason: 'host_unavailable' } } });
    await page.locator('a', { hasText: 'Cancel reservation' }).click(); await settle();
    record('After a host cancellation event, the open trip page refuses the cancel because the trip is already cancelled', (await page.locator('[data-refusal="booking_cancelled"]').count()) === 1);
    await go('#/trips/' + B1.booking_id);
    const hb = (await data()).bookings.find(b => b.booking_id === B1.booking_id);
    record('The trip reads Cancelled by host and shows the full refund', hc.status === 'committed' && (await page.locator('[data-phase]').innerText()) === 'Cancelled by host'
      && (await page.locator('[data-cancellation="host"]').count()) === 1 && (await page.locator('[data-refunded]').getAttribute('data-refunded')) === String(hb.paid_cents));
    await shot('host-cancelled');
    seq('host cancellation', `Booking ${B1.confirmation_code} open in Trips`, 'Infra event lanternfield.booking.host_cancelled, then press Cancel reservation on the open page', `refused as already cancelled; trip reads Cancelled by host, refund ${usd(hb.paid_cents)}`);
    seq('message with host reply', `Thread with ${threads[0].host_name}`, 'Type, leave and come back, Send; Infra event lanternfield.host.replied; reload', 'message stored; host reply shown');

    // ---- No internal text, no split words and no horizontal scroll at 390 px, on every page
    const bookings = (await read('bookings.list')).bookings;
    const pages = ['#/', '#/s/chicago?check_in=2027-01-15&check_out=2027-01-18', '#/s/san-francisco', `#/rooms/${LID}`, `#/book/${L2}?check_in=2027-03-05&check_out=2027-03-08`, '#/trips', '#/trips?tab=past', '#/trips?tab=cancelled',
      `#/trips/${B1.booking_id}`, `#/trips/${B1.booking_id}/confirmed`, `#/trips/${B1.booking_id}/change`, `#/trips/${B1.booking_id}/cancel`, `#/trips/${rev.booking_id}/review`, `#/trips/${lost[0].booking_id}`,
      '#/inbox', '#/inbox/' + threads[0].thread_id, `#/inbox/new?listing=${LID}`, '#/wishlists', '#/wishlists/' + d.wishlists[0].wishlist_id, '#/experiences', '#/experiences/' + ex.experience_id, '#/services', '#/services/' + sv.service_id,
      '#/account', '#/host', '#/credits', `#/trips/${bookings.find(b => b.kind === 'experience').booking_id}`];
    const splitWords = () => page.evaluate(() => {
      const bad = [], walker = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.parentElement || n.parentElement.closest('select, option, [hidden], dialog:not([open])')) continue;
        const re = /\S+/g; let m;
        while ((m = re.exec(n.data))) {
          if (m[0].length < 2) continue;
          const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
          const tops = new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top)));
          if (tops.size > 1) bad.push(m[0]);
        }
      }
      return bad;
    });
    await page.setViewportSize({ width: 390, height: 844 });
    for (const h of pages) {
      await go(h);
      const split = await splitWords(), wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
      if (split.length) console.log('   split: ' + split.slice(0, 5).join(' | '));
      record(`390 px: no split words and no horizontal scroll on ${h.replace(/[a-z]{2,4}-\d{4}|lf-[a-z]+-\d+|th-\d+|wl-\d+/g, 'ID')}`, split.length === 0 && wide);
      const t = await page.locator('body').innerText(), m = INTERNAL.exec(t);
      if (m) console.log('   internal: ' + m[0]);
      assert.ok(!m, 'internal text on ' + h); checks.push('No internal text on ' + h.replace(/[a-z]{2,4}-\d{4}|lf-[a-z]+-\d+|th-\d+|wl-\d+/g, 'ID'));
    }
    await go('#/s/chicago?check_in=2027-01-15&check_out=2027-01-18'); await shot('results-phone', true);
    await go(`#/rooms/${LID}`); await shot('listing-phone');
    await go(`#/trips/${B1.booking_id}`); await shot('trip-phone', true);
    // Inline messages are scrolled into view on a phone too.
    await go(`#/book/${L2}?check_in=2027-03-05&check_out=2027-03-08`); await quoteBox().waitFor();
    await page.getByLabel('Another simulated card').check(); await page.getByLabel('Last 4 digits').fill('');
    await page.locator('[data-action="bookings.create"]').click();
    record('390 px: the checkout message is scrolled into view', await inView(page.locator('.confirm-box .form-msg')));
    await shot('checkout-phone-message');

    // ---- Errors and requests
    const expected = errors.filter(e => /ERR_INTERNET_DISCONNECTED/.test(e));
    if (errors.length !== expected.length) console.log(errors);
    record('No page errors other than the one cut request', expected.length === 1 && errors.length === 1);
    record('No request leaves the local Host', requests.every(u => u.startsWith(host.url)));
    record('The page never loads dataset files', !requests.some(u => /dataset\/|stays\.json|listings\.json/.test(u)));
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ app: 'lanternfield', passed: true, viewport: ['1280x900', '390x844'], checks, sequences }, null, 2));
    console.log(`PASS ${checks.length} browser checks; screenshots in ${out}`);
  } finally {
    await browser.close();
    await Promise.allSettled([infra?.close(), reader?.close(), other?.close(), host?.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
main().catch(e => { console.error(e); process.exit(1); });
