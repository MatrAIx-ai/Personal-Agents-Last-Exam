'use strict';
// Browser checks for the implementation review of Dec 30, 2026 (points 1 to 7 and 9 to 13), on the shared Web Host
// with real clicks, at 1280 x 800 and 390 x 844. Every write is checked in App state through a separate Infra MCP
// connection. From the repository root: node apps/roadmere/tests/browser-review.test.cjs (run by npm run
// test:browser after tests/browser.test.cjs). Report: .artifacts/web/roadmere-review/report.json.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const pkg = path.resolve(__dirname, '..');
let root = pkg; while (!fs.existsSync(path.join(root, 'runtime/web/server.cjs'))) { const up = path.dirname(root); if (up === root) { console.log('SKIP: no PALE checkout'); process.exit(0); } root = up; }
let chromium;
try { ({ chromium } = require(require.resolve('playwright', { paths: [root] }))); } catch { try { ({ chromium } = require('playwright')); } catch { console.log('SKIP: run `npm ci` first (Playwright)'); process.exit(0); } }
spawnSync(process.execPath, [path.join(pkg, 'scripts/build-history.cjs')]);
const { start } = require(path.join(root, 'runtime/web/server.cjs')), { Client } = require(path.join(root, 'runtime/client.cjs'));
const out = path.resolve(process.env.PALE_WEB_REPORT_DIR ? process.env.PALE_WEB_REPORT_DIR + '-review' : path.join(root, '.artifacts/web/roadmere-review'));
const APP = 'roadmere', T = n => APP + '.' + n, LOC = 'WAS-UNION';
const CARD = { card_number: '4111 1111 1111 1111', card_expiry: '09/29', card_cvv: '123' };
const JORDAN = { first_name: 'Jordan', last_name: 'Hale', email: 'jordan.hale@example.com', phone: '202-555-0147', license_number: 'DC-5530192' };
const TRIP = 'pd=2026-12-18&pt=10:00&rd=2026-12-21&rt=10:00&age=40';
const DESKTOP = { width: 1280, height: 800 }, PHONE = { width: 390, height: 844 };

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
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'roadmere-review-')), checks = [];
  const record = (name, condition = true) => { assert.ok(condition, name); checks.push(name); console.log('ok - ' + name); };
  const browser = await launch();
  let host, infra, other, step = 0, req = 0;
  try {
    host = await start({ app: APP, registry: path.join(pkg, 'registry.json'), stateDir, run: 'review-' + APP });
    infra = new Client(APP, 'infra', host.run, stateDir, 'roadmere-review-inspector', { registry: host.registry }); await infra.initialize();
    other = new Client(APP, 'agent', host.run, stateDir, 'roadmere-review-agent', { registry: host.registry }); await other.initialize();
    const snap = () => infra.call('env.snapshot');
    const data = async () => (await snap()).snapshot.data;
    const context = await browser.newContext({ viewport: DESKTOP }), page = await context.newPage();
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource: net::ERR_FAILED/.test(m.text())) errors.push(m.text()); });
    const idle = () => page.locator('#app[aria-busy=false]').waitFor();
    const settle = async () => { await page.waitForTimeout(200); await idle(); };
    const shot = name => page.screenshot({ path: path.join(out, `${String(++step).padStart(2, '0')}-${name}.png`) });
    const go = async hash => { await page.goto(host.url + '/' + hash); await settle(); };
    const status = async () => (await page.locator('#status').isVisible()) ? page.locator('#status').textContent() : '';
    const inView = async sel => page.locator(sel).first().evaluate(n => { const r = n.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= window.innerHeight; });
    const msg = () => page.locator('.form-msg').first();
    const ev = async event => infra.call('env.apply_event', { expected_version: (await snap()).version, event });
    const clock = async at => infra.call('env.advance_time', { expected_version: (await snap()).version, virtual_now: at, request_id: 'review-clock-' + (++req) });
    const book = async (args = {}) => {
      const r = await other.call(T('reservations.create'), { pickup_location_code: LOC, dropoff_location_code: LOC, pickup_at: '2026-12-18T10:00', return_at: '2026-12-21T10:00', driver_age: 40, car_class_code: 'ICAR', rate_type: 'paylater', extras: [],
        driver: JORDAN, additional_drivers: [], card_number: '4000 0000 0000 0002', card_expiry: '10/28', card_cvv: '321', card_name: 'Jordan Hale', expected_version: (await snap()).version, request_id: 'review-book-' + (++req), ...args });
      assert.equal(r.status, 'committed', JSON.stringify(r));
      return r.reservation;
    };
    const fillCard = async (card = CARD) => { for (const [k, v] of Object.entries(card)) await page.locator(`#checkout-form input[name=${k}]`).fill(v); };
    const find = (d, code) => d.reservations.find(r => r.code === code);
    const widths = async fn => { for (const [label, size] of [['1280 px', DESKTOP], ['390 px', PHONE]]) { await page.setViewportSize(size); await fn(label); } await page.setViewportSize(DESKTOP); };

    await page.goto(host.accessUrl); await settle();

    // Point 1 and 2: Home closer to the original; photos from the bundled manifest; result card specs.
    const manifest = await (await page.request.get(host.url + '/photos/photos.json')).json();
    const bundled = Object.keys(manifest.photos);
    record('1: the photo manifest is served and lists only Wikimedia Commons photos under CC0, public domain, CC BY or CC BY-SA, each with author and source',
      manifest.source === 'Wikimedia Commons' && Object.values(manifest.photos).every(p => p.author && /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(p.source) && /^(CC0|Public domain|PD|CC BY(-SA)? \d)/i.test(p.licence)));
    record('2: Home has the hero, offers with pictures, the reservation (check-in) section and locations',
      await page.locator('.hero').count() === 1 && await page.locator('#offers .offer').count() === 3 && await page.locator('#offers .offer .car-photo').count() === 3 &&
      await page.locator('#check-in form#home-lookup').count() === 1 && (await page.locator('#locations').innerText()).includes('99 H Street NE'));
    record('1: the hero shows the bundled photo, or says "Photo not included" when none is bundled', bundled.includes('hero') ? await page.locator('.hero img').count() === 1 : (await page.locator('.hero .photo-gap').textContent()) === 'Photo not included');
    await shot('home');
    await go('#/results?' + TRIP);
    const classPhotos = bundled.filter(k => k !== 'hero').length;
    record(`1: results show ${classPhotos} bundled car photos and say "Photo not included" for the other ${11 - classPhotos} classes`,
      await page.locator('article.car-card .car-photo img').count() === classPhotos && await page.locator('article.car-card .car-photo .photo-gap').count() === 11 - classPhotos);
    const ifar = await page.locator('article.car-card[data-class=IFAR] .features').innerText();
    record('2: the Midsize SUV 2WD card shows 2WD, Gasoline and Unlimited mileage, as in the verified results capture', ifar.includes('2WD') && ifar.includes('Gasoline') && ifar.includes('Unlimited mileage'));
    record('2: drive type is shown only where the class name states it; sedans show none', await page.locator('article.car-card[data-class=ICAR] [data-spec]').count() === 0 && (await page.locator('article.car-card[data-class=FRDR] [data-spec=drive]').innerText()) === '4WD/AWD');

    // Point 3: errors scrolled into view at both widths.
    await widths(async w => {
      await go('#/checkout?' + TRIP + '&cls=ICAR&rate=paynow');
      await fillCard({ card_number: '', card_expiry: '', card_cvv: '' });
      await page.getByRole('button', { name: 'Book Now' }).click(); await settle();
      record(`3: ${w}: Book Now with no card shows the message next to the button, in view`, (await msg().innerText()).includes('card number') && await inView('.form-msg'));
      await go('#/checkout?' + TRIP + '&cls=ICAR&rate=paynow&ad=30');
      await fillCard();
      await page.getByRole('button', { name: 'Book Now' }).click(); await settle();
      record(`3: ${w}: a missing additional driver name is shown in view`, (await msg().innerText()).includes('additional driver 1') && await inView('.form-msg'));
      await go('#/');
      await page.locator('#age').fill('19'); await page.getByRole('button', { name: 'View Vehicles' }).click(); await settle();
      record(`3: ${w}: View Vehicles on Home with age 19 shows the message in view`, (await msg().innerText()).includes('at least 20') && await inView('.form-msg'));
      await go('#/results?' + TRIP);
      await page.locator('details.modify summary').click();
      await page.locator('details.modify #age').fill('19'); await page.locator('details.modify').getByRole('button', { name: 'View Vehicles' }).click(); await settle();
      record(`3: ${w}: Modify search with age 19 shows the message in view`, (await msg().innerText()).includes('at least 20') && await inView('.form-msg'));
      await go('#/quote?' + TRIP + '&cls=ICAR&rate=paylater&ad=30');
      await page.locator('input[name=ad0]').fill('18'); await page.getByRole('button', { name: 'Update ages' }).click(); await settle();
      record(`3: ${w}: Update ages with age 18 shows the message in view`, (await msg().innerText()).includes('at least 20') && await inView('.form-msg'));
    });
    const r4 = await book({ pickup_at: '2026-12-19T10:00', return_at: '2026-12-22T10:00' });
    await widths(async w => {
      await go('#/manage/modify?code=' + r4.code);
      await page.locator('input[name=new_rd]').fill('2026-12-18'); await page.getByRole('button', { name: 'Review Changes' }).click(); await settle();
      record(`3: ${w}: Modify with a return before the pickup shows the message in view`, (await msg().innerText()).includes('return must be after') && await inView('.form-msg'));
    });

    // Point 4: Review Changes brings the preview, its Confirm button or the refusal into view at both widths.
    await widths(async w => {
      await go('#/manage/modify?code=' + r4.code);
      await page.locator('input[name=new_rd]').fill('2026-12-23'); await page.getByRole('button', { name: 'Review Changes' }).click(); await settle();
      record(`4: ${w}: the preview, its new amount and Confirm Changes are in view`, await inView('#modify-preview h2') && await inView('#difference') && await inView('button[data-write=modify]'));
      if (w === '390 px') await shot('modify-preview-phone');
      await go('#/manage/modify?code=' + r4.code);
      await page.getByRole('button', { name: 'Review Changes' }).click(); await settle();
      record(`4: ${w}: a refusal of the review is in view`, (await page.locator('#modify-problem').innerText()).includes('Nothing to change') && await inView('#modify-problem'));
    });

    // Point 5: typed values are used or must be applied first.
    await go('#/quote?' + TRIP + '&cls=ICAR&rate=paylater');
    await page.locator('#add-driver').click(); await settle();
    record('5: Add a driver fills in age 30', (await page.locator('input[name=ad0]').inputValue()) === '30');
    await page.locator('input[name=ad0]').fill('22');
    await page.getByRole('link', { name: 'Continue to Checkout' }).click(); await settle();
    record('5: Continue to Checkout with a typed age of 22 applies it first and shows the young driver fee, without leaving the quote', page.url().includes('#/quote') && page.url().includes('ad=22') && (await page.locator('#price-details').innerText()).includes('Young driver fee'));
    await page.getByRole('link', { name: 'Continue to Checkout' }).click(); await settle();
    record('5: the checkout then uses age 22 with the young driver fee', page.url().includes('#/checkout') && page.url().includes('ad=22') && (await page.locator('#checkout-summary').innerText()).includes('Young driver fee'));
    await go('#/quote?' + TRIP + '&cls=ICAR&rate=paylater&ad=30');
    await page.locator('input[name=ad0]').fill('22');
    await page.locator('input[name=x_GPS]').check(); await settle();
    record('5: typing 22 and then ticking an extra keeps 22', (await page.locator('input[name=ad0]').inputValue()) === '22' && page.url().includes('ad=22') && page.url().includes('ext=GPS'));
    await go('#/manage/modify?code=' + r4.code);
    await page.locator('input[name=new_rd]').fill('2026-12-23'); await page.getByRole('button', { name: 'Review Changes' }).click(); await settle();
    await page.locator('input[name=new_rd]').fill('2026-12-24');
    record('5: changing the return date after the review hides Confirm Changes and asks for a new review', await page.locator('#modify-changed').isVisible() && !(await page.locator('button[data-write=modify]').isVisible()));
    record('5: nothing was stored for the reviewed date', find(await data(), r4.code).return_at === '2026-12-22T10:00');
    await page.getByRole('button', { name: 'Review Changes' }).click(); await settle();
    await page.getByRole('button', { name: 'Confirm Changes' }).click(); await settle();
    record('5: after reviewing Dec 24, Confirm stores Dec 24, the date on the screen', find(await data(), r4.code).return_at === '2026-12-24T10:00');

    // Point 11: typed checkout text and chosen extras and drivers are kept.
    await go('#/checkout?' + TRIP + '&cls=ICAR&rate=paynow');
    await page.locator('input[name=first_name]').fill('Jordana'); await page.locator('input[name=phone]').fill('202-555-0111');
    await fillCard();
    await page.getByRole('link', { name: 'Change extras or payment' }).click(); await settle();
    await page.locator('input[name=x_GPS]').check(); await settle();
    await page.getByRole('link', { name: 'Continue to Checkout' }).click(); await settle();
    record('11: after Change extras or payment and ticking GPS, the typed name, phone and card are back',
      (await page.locator('input[name=first_name]').inputValue()) === 'Jordana' && (await page.locator('input[name=phone]').inputValue()) === '202-555-0111' && (await page.locator('input[name=card_number]').inputValue()) === CARD.card_number && page.url().includes('ext=GPS'));
    await go('#/quote?' + TRIP + '&cls=ICAR&rate=paylater&ext=GPS:1,LDW:1&ad=23');
    await page.locator('#change-vehicle').click(); await settle();
    record('11: Change vehicle keeps the extras and the driver and says so', page.url().includes('#/results') && page.url().includes('ad=23') && (await page.locator('#kept-choices').innerText()).includes('GPS Navigation'));
    await page.locator('article.car-card[data-class=SCAR]').getByRole('link', { name: 'Pay Later' }).click(); await settle();
    record('11: the new car\'s quote has GPS, the damage waiver and the driver of 23', await page.locator('input[name=x_GPS]').isChecked() && await page.locator('input[name=x_LDW]').isChecked() && (await page.locator('input[name=ad0]').inputValue()) === '23');

    // Point 13: an expired card is refused in the page and by the tool; typed text stays.
    await go('#/checkout?' + TRIP + '&cls=ICAR&rate=paynow');
    await fillCard({ ...CARD, card_expiry: '01/20' });
    let before = (await data()).reservations.length;
    await page.getByRole('button', { name: 'Book Now' }).click(); await settle();
    record('13: an expiration of 01/20 is refused in view, with the typed card kept and nothing booked', (await msg().innerText()).includes('expired') && await inView('.form-msg') && (await page.locator('input[name=card_number]').inputValue()) === CARD.card_number && (await data()).reservations.length === before);
    for (const rate_type of ['paynow', 'paylater']) {
      const r = await other.call(T('reservations.create'), { pickup_location_code: LOC, dropoff_location_code: LOC, pickup_at: '2026-12-18T10:00', return_at: '2026-12-21T10:00', driver_age: 40, car_class_code: 'ICAR', rate_type, extras: [], driver: JORDAN, additional_drivers: [], card_number: '4111 1111 1111 1111', card_expiry: '01/20', card_cvv: '123', card_name: 'Jordan Hale', expected_version: (await snap()).version, request_id: 'review-exp-' + rate_type });
      record(`13: the tool refuses the expired card on ${rate_type === 'paynow' ? 'Pay Now' : 'Pay Later'}`, r.status === 'invalid_card' && /expired/.test(r.message));
    }

    // Point 6: a lost answer after the save says the result is unknown and a second press makes no second booking.
    await go('#/checkout?pd=2026-12-26&pt=10:00&rd=2026-12-29&rt=10:00&age=40&cls=FCAR&rate=paynow');
    await fillCard();
    let dropped = 0;
    await page.route('**/api/call', async route => {
      const body = route.request().postDataJSON() || {};
      if (body.name === T('reservations.create') && !dropped) { dropped++; await route.fetch(); return route.abort('failed'); }
      return route.continue();
    });
    before = (await data()).reservations.length;
    await page.getByRole('button', { name: 'Book Now' }).click(); await settle();
    const lost = await msg().innerText();
    record('6: the answer is lost after the save: the page says the result is not known yet and points to My Reservations', dropped === 1 && lost.includes('not known yet') && !lost.includes('nothing was changed') && await page.locator('.form-msg a[href="#/manage"]').count() === 1 && await inView('.form-msg'));
    record('6: the booking was in fact stored once', (await data()).reservations.length === before + 1);
    await page.unroute('**/api/call');
    await page.locator('.form-msg a[href="#/manage"]').click(); await settle();
    await page.goBack(); await settle();
    await page.getByRole('button', { name: 'Book Now' }).click(); await settle();
    record('6: leaving, coming back and pressing Book Now again sends the same request: still one booking, and the confirmation opens', (await data()).reservations.length === before + 1 && page.url().includes('#/confirmation'));

    // Point 10: after a stale refusal every press is refused until Refresh shows the new amount.
    await go('#/checkout?' + TRIP + '&cls=ICAR&rate=paynow');
    await fillCard();
    record('10: the checkout shows $200.02', (await page.locator('#checkout-summary').innerText()).includes('$200.02'));
    assert.equal((await ev({ event_id: 'evt-review-rate-1', at: '2026-12-02T09:00:00-05:00', operation: 'roadmere.rate.changed', payload: { location_id: LOC, pickup_date: '2026-12-18', class_code: 'ICAR', pay_now_total_cents: 45000, pay_later_total_cents: 46000 } })).status, 'committed');
    before = (await data()).reservations.length;
    await page.getByRole('button', { name: 'Book Now' }).click(); await settle();
    record('10: Book Now is refused as stale', (await status()).includes('changed since it was loaded'));
    await page.getByRole('button', { name: 'Book Now' }).click(); await settle();
    record('10: a second Book Now without Refresh is refused too and books nothing', (await msg().innerText()).includes('out of date') && (await data()).reservations.length === before);
    await page.locator('.form-msg [data-refresh]').click(); await settle();
    record('10: Refresh shows the new amount, $450.00', (await page.locator('#checkout-summary').innerText()).includes('$450.00'));
    await page.getByRole('button', { name: 'Book Now' }).click(); await settle();
    const d10 = await data();
    record('10: then Book Now books once at the amount on the page', d10.reservations.length === before + 1 && d10.reservations.at(-1).total_cents === 45000);
    const pn = await book({ pickup_at: '2026-12-23T10:00', return_at: '2026-12-26T10:00', rate_type: 'paynow' });
    await go('#/manage/modify?code=' + pn.code + '&pd=2026-12-18&pt=10:00&rd=2026-12-21&rt=10:00&cls=ICAR&review=1');
    assert.equal((await ev({ event_id: 'evt-review-rate-2', at: '2026-12-02T10:00:00-05:00', operation: 'roadmere.rate.changed', payload: { location_id: LOC, pickup_date: '2026-12-18', class_code: 'ICAR', pay_now_total_cents: 47000, pay_later_total_cents: 48000 } })).status, 'committed');
    await page.getByRole('button', { name: 'Confirm Changes' }).click(); await settle();
    await page.getByRole('button', { name: 'Confirm Changes' }).click(); await settle();
    record('10: Modify: the second Confirm after a stale refusal is refused and nothing changes', (await msg().innerText()).includes('out of date') && find(await data(), pn.code).changes.length === 0);
    await go('#/manage/cancel?code=' + pn.code);
    await clock('2026-12-04T09:00:00-05:00');
    assert.equal((await ev({ event_id: 'evt-review-rate-3', at: '2026-12-04T09:00:00-05:00', operation: 'roadmere.rate.changed', payload: { location_id: LOC, pickup_date: '2026-12-19', class_code: 'ICAR', pay_now_total_cents: 21000, pay_later_total_cents: 22000 } })).status, 'committed');
    await page.getByRole('button', { name: 'Cancel Reservation' }).click(); await settle();
    await page.getByRole('button', { name: 'Cancel Reservation' }).click(); await settle();
    record('10: Cancel: the second press after a stale refusal is refused and nothing is cancelled', (await msg().innerText()).includes('out of date') && find(await data(), pn.code).status === 'confirmed');
    await page.locator('.form-msg [data-refresh]').click(); await settle();
    record('10: after Refresh the cancel page shows the $100.00 fee that now applies', (await page.locator('#cancel-fee').innerText()).includes('$100.00'));

    // Point 7: the closure waiver covers only the cost of moving the same rental; one total everywhere.
    const r7 = await book({ pickup_at: '2026-12-20T10:00', return_at: '2026-12-23T10:00', rate_type: 'paynow' });
    assert.equal((await ev({ event_id: 'evt-review-close', at: '2026-12-04T10:00:00-05:00', operation: 'roadmere.location.closed', payload: { location_id: LOC, closed_from: '2026-12-20T00:00:00-05:00', closed_until: '2026-12-21T00:00:00-05:00', reason: 'water main repair' } })).status, 'committed');
    await go('#/manage/modify?code=' + r7.code + '&pd=2026-12-25&pt=10:00&rd=2027-01-24&rt=10:00&cls=MVAR&review=1');
    const pv = await page.locator('#modify-preview').innerText();
    await page.getByRole('button', { name: 'Confirm Changes' }).click(); await settle();
    const s7 = find(await data(), r7.code);
    record('7: a 30 day Minivan is not waived in full: the waiver is the cost of moving the same rental, and the rest is charged', s7.adjustment_cents > 0 && s7.adjustment_cents < 20000 && s7.total_cents === s7.breakdown.total_cents - s7.adjustment_cents && pv.includes('the cost of moving the same rental'));
    await go('#/confirmation?code=' + r7.code);
    const price = await page.locator('#confirmation-price').innerText();
    const total = '$' + (s7.total_cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 });
    record(`7: the confirmation shows one total, ${total}, at the top and as paid now by card`, (await page.locator('.res-card').innerText()).includes(total) && new RegExp('Total\\s+' + total.replace(/[$.]/g, '\\$&')).test(price) && new RegExp('Paid now by card\\s+' + total.replace(/[$.]/g, '\\$&')).test(price));
    await shot('closure-waiver-confirmation');

    // Point 12: past and cancelled rows open their details (occasional and household seeds).
    for (const [file, code, expect] of [['seed-occasional.json', 'L047085914', ['$100.00', '$178.64']], ['seed-household.json', 'C386783517', ['Theo', 'Young driver fee', 'Additional Driver']]]) {
      const s = await snap();
      const seed = JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures', file), 'utf8'));
      const loaded = await infra.call('env.load_seed', { expected_version: s.version, request_id: 'review-seed-' + file, data: seed, binding: s.snapshot.binding, policies: s.snapshot.policies });
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
      await go('#/manage');
      const row = page.locator(`#past tr[data-code="${code}"]`);
      if (file === 'seed-occasional.json') record('12: the cancelled row says the $100.00 fee and the $178.64 refund', (await row.innerText()).includes('$100.00') && (await row.innerText()).includes('$178.64'));
      await row.locator('a.details-link').click(); await settle();
      const text = await page.locator('main').innerText();
      record(`12: ${file === 'seed-occasional.json' ? 'the cancelled rental' : 'a past household rental'} opens its details with ${expect.join(', ')}`, page.url().includes('#/confirmation') && expect.every(x => text.includes(x)));
      if (file === 'seed-occasional.json') record('9: the details page of a cancelled reservation is titled "Reservation cancelled"', (await page.locator('h1').innerText()) === 'Reservation cancelled');
      else record('9: the details page of a completed rental is titled "Rental completed"', (await page.locator('h1').innerText()) === 'Rental completed');
    }

    // Point 9: picked up, then completed after the return time, in the pages and in the counts.
    const s9 = await snap();
    await infra.call('env.load_seed', { expected_version: s9.version, request_id: 'review-seed-frequent', data: JSON.parse(fs.readFileSync(path.join(pkg, 'fixtures/seed-frequent.json'), 'utf8')), binding: s9.snapshot.binding, policies: s9.snapshot.policies });
    const r9 = await book({ pickup_at: '2026-12-14T10:00', return_at: '2026-12-17T10:00' });
    assert.equal((await clock('2026-12-15T09:00:00-05:00')).status, 'committed');
    await go('#/manage');
    record('9: during the rental it is listed as Picked up, not Upcoming', (await page.locator('#current').innerText()).includes(r9.code) && (await page.locator(`#current .res-card[data-code="${r9.code}"] .badge`).innerText()) === 'Picked up' && !(await page.locator('#upcoming').innerText()).includes(r9.code));
    assert.equal((await clock('2026-12-20T09:00:00-05:00')).status, 'committed');
    await page.reload(); await settle();
    record('9: after the return time it is Completed in the past list', (await page.locator(`#past tr[data-code="${r9.code}"]`).innerText()).includes('Completed') && !(await page.locator('#upcoming').innerText()).includes(r9.code));
    const listed = await other.call(T('reservations.list'), {});
    record('9: reservations.list says completed too', listed.reservations.find(x => x.code === r9.code).status === 'completed');
    await go('#/account');
    record('9: the account counts it as completed', (await page.locator('#rental-counts').innerText()).includes('21 completed'));

    record('No page errors', errors.length === 0);
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ app: APP, passed: true, viewports: '1280 x 800 and 390 x 844', checks }, null, 2) + '\n');
    console.log(`PASS ${checks.length} review checks; screenshots in ${path.relative(root, out) || out}`);
  } finally {
    await browser.close();
    await Promise.allSettled([infra?.close(), other?.close(), host?.close()]);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}
main().catch(e => { console.error(e); process.exit(1); });
