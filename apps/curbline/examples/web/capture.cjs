'use strict';
// GUI evidence: walks every Curbline workflow in a real browser on the shared Web Host and saves an
// ordered screenshot sequence per viewport (start state, action, confirmation or refusal, result),
// with a manifest naming the commit, browser and viewport. Each write is checked against App state
// through a separate Infra connection. It also sends management requests straight to the GUI
// backend and records that each is refused.
//
//   node examples/web/capture.cjs [out_dir]       (needs the repository's pinned Playwright + Chromium)
//
// The household pack is loaded at 2026-12-03 19:00. Infra moves the clock and applies the pack's own
// dispatch events between steps, as a task's scenario script would; the browser only uses the page.
const fs = require('node:fs'), path = require('node:path'), {execSync} = require('node:child_process');
const pkg = path.resolve(__dirname, '../..'), repo = path.resolve(pkg, '../..');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {launch} = require('./start.cjs');
const {Client} = require(path.join(process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.join(repo, 'runtime'), 'client.cjs'));
const out = path.resolve(process.argv[2] || path.join(pkg, 'evidence/gui'));
const pack = name => JSON.parse(fs.readFileSync(path.join(pkg, 'examples/packs/household', name)));

const VIEWPORTS = [
  {id: 'phone', width: 390, height: 844, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true},
  {id: 'desktop', width: 1280, height: 900, deviceScaleFactor: 1}];

function commit() {
  try {
    const sha = execSync('git rev-parse HEAD', {cwd: repo}).toString().trim();
    const dirty = execSync('git status --porcelain -- apps/curbline', {cwd: repo}).toString().trim() !== '';
    return {sha, working_tree: dirty ? 'uncommitted changes under apps/curbline' : 'clean'};
  } catch { return {sha: null, working_tree: 'not a git checkout'}; }
}

async function walk(browser, vp) {
  const host = await launch({pack: 'household'}), shots = [];
  const infra = new Client('curbline', 'infra', host.run, host.stateDir, 'curbline-capture-infra', {registry: host.registry});
  await infra.initialize();
  const snap = async () => (await infra.call('env.snapshot')).snapshot.data;
  const version = async () => (await infra.call('env.snapshot')).version;
  const advance = async to => { const r = await infra.call('env.advance_time', {expected_version: await version(), request_id: 'cap-' + to, virtual_now: to}); if (r.status !== 'committed') throw Error(JSON.stringify(r)); };
  const apply = async event => { const r = await infra.call('env.apply_event', {expected_version: await version(), event}); if (r.status !== 'committed') throw Error(JSON.stringify(r)); };
  const ctx = await browser.newContext({viewport: {width: vp.width, height: vp.height}, deviceScaleFactor: vp.deviceScaleFactor, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch});
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const idle = async () => { await page.locator('#app[aria-busy=false]').waitFor(); await page.waitForTimeout(150); };
  let n = 0;
  const shot = async (workflow, step, state, description, check = null, {reload = true} = {}) => {
    await idle();
    // Pages with a map keep the panel beside the map at window height; for a full capture the panel is laid
    // out at its full length, and the header and phone bottom bar are drawn once instead of following the scroll.
    await page.evaluate(() => {
      for (const sel of ['.cb-top', '.cb-bottom', '.cb-choosebar']) { const b = document.querySelector(sel); if (b) b.style.position = 'static'; }
      for (const e of document.querySelectorAll('.cb-split')) e.style.height = 'auto';
      for (const e of document.querySelectorAll('.cb-panelcol')) e.style.overflow = 'visible';
      window.dispatchEvent(new Event('resize'));
    });
    const file = `${String(++n).padStart(2, '0')}-${step}.jpg`;
    await page.screenshot({path: path.join(out, vp.id, file), fullPage: true, type: 'jpeg', quality: 72});
    const text = await page.locator('#app').innerText();
    const leaks = text.match(/\b(bk-\d+|person-[a-z]+|pl-[a-z0-9-]+|pm-[a-z]+|wheelchair_accessible|rider_no_show|fare_cents|curbline-fares-\d{4}-\d|\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/g) || [];
    if (leaks.length) throw Error(`${file}: raw values on the page: ${[...new Set(leaks)].join(', ')}`);
    shots.push({file: `${vp.id}/${file}`, workflow, step, state, url: new URL(page.url()).pathname + new URL(page.url()).search, description, ...(check ? {check} : {})});
    if (reload) { await page.reload(); await idle(); } // the same address shows the same page again
  };
  const button = (name, exact = false) => page.getByRole('button', {name, exact}).first();
  const click = async (name, exact = false) => { await button(name, exact).click(); await idle(); };
  const follow = async (name, exact = false) => { await page.getByRole('link', {name, exact}).first().click(); await idle(); };
  const pickPlace = async (field, query, name) => { const i = page.locator(`input[data-field=${field}]`); await i.click(); await i.fill(query); await page.getByRole('option', {name: new RegExp(name)}).first().click(); await idle(); };
  const tripByText = async text => { await page.locator('.cb-triprow', {hasText: text}).first().getByRole('link', {name: /^Details/}).first().click(); await idle(); };
  const newest = async () => (await snap()).bookings.slice(-1)[0];
  const go = async tab => { await page.locator(vp.id === 'phone' ? '.cb-bottom' : '.cb-top').getByRole('link', {name: tab, exact: true}).click(); await idle(); };
  const choose = async (field, value) => { await page.locator(`select[data-field=${field}]`).selectOption(value); await idle(); };

  try {
    await page.goto(host.accessUrl); await idle();
    // W1: book a scheduled ride
    await shot('W1 Book a ride', 'home', 'start', 'Get a ride: pickup, drop-off, pickup time and rider, with the map; the next upcoming rides below.');
    await page.locator('input[data-field=from]').click(); await page.locator('input[data-field=from]').fill('Lin'); await page.waitForTimeout(300);
    await page.screenshot({path: path.join(out, vp.id, `${String(++n).padStart(2, '0')}-pickup-search.jpg`), type: 'jpeg', quality: 72});
    shots.push({file: `${vp.id}/${String(n).padStart(2, '0')}-pickup-search.jpg`, workflow: 'W1 Book a ride', step: 'pickup-search', state: 'action', url: '/', description: 'Typing a pickup lists matching places (curbline.places.search); window capture, as the list closes when the page is laid out again.'});
    await page.getByRole('option', {name: /14 Linden Court/}).first().click(); await idle();
    await pickPlace('to', 'Northgate', 'Terminal 2');
    await shot('W1 Book a ride', 'trip-filled', 'action', 'Pickup and drop-off chosen; the map shows the route. The draft is in the address.');
    await click('Search', true);
    await choose('date', '2026-12-04'); await choose('time', '06:00');
    await click('More bags');
    await shot('W1 Book a ride', 'when', 'action', 'When to be picked up: date, time, riders, bags and child seats; the scheduling promises and terms.');
    await click('Next', true);
    await shot('W1 Book a ride', 'vehicle-classes', 'intermediate', 'Choose a ride: one row per class with its picture, seats, bags and upfront price; the selected class shows its fare breakdown and how long the price is held.');
    await page.locator('[data-option=comfort]').click(); await idle();
    await shot('W1 Book a ride', 'class-selected', 'intermediate', 'Comfort selected; its breakdown is shown.');
    await page.locator('[data-option=standard]').click(); await idle();
    await click('Choose Standard');
    await choose('payment', {index: 2}); // Old Mastercard, which declines
    await shot('W1 Book a ride', 'confirm', 'confirmation', 'Confirm: class, pickup time and price, trip summary, rider, payment method, driver note, cancellation and waiting rules, price hold.');
    await click('Reserve Standard');
    await shot('W1 Book a ride', 'refused-card-declined', 'refused', 'The old card is declined (payment_declined); nothing is booked.', {bookings: (await snap()).bookings.length});
    await choose('payment', {index: 1}); // Work card
    await advance('2026-12-03T19:11:00-05:00');
    await click('Reserve Standard');
    await shot('W1 Book a ride', 'refused-stale', 'refused', 'Infra moved the clock after the page was read: the booking is refused (stale_version) and nothing is booked; Refresh re-reads the run.', {bookings: (await snap()).bookings.length}, {reload: false});
    await click('Refresh', true);
    await click('Reserve Standard');
    await shot('W1 Book a ride', 'refused-price-expired', 'refused', 'The price shown was held until 7:10 PM and it is now 7:11 PM: booking is refused (quote_expired) with a way to get a new price.', {bookings: (await snap()).bookings.length}, {reload: false});
    await click('Get a new price');
    await shot('W1 Book a ride', 'confirm-new-price', 'confirmation', 'A fresh price, held for another 10 minutes.');
    const before = (await snap()).bookings.length;
    await click('Reserve Standard');
    const booked = await newest();
    await shot('W1 Book a ride', 'booked', 'result', 'Reserved: the trip page opens with the hold on the work card.', {new_booking: booked.booking_id, status: booked.status, bookings_before: before, payment_method_id: booked.payment_method_id});
    // W1 refusals and availability
    await go('Ride');
    await pickPlace('from', 'Linden', '14 Linden Court'); await pickPlace('to', 'Harbor Market', 'Harbor Market Hall');
    await click('Search', true);
    await choose('time', '19:30');
    await click('Next', true);
    await shot('W1 Book a ride', 'refused-too-soon', 'refused', 'A pickup less than 30 minutes away is refused (pickup_too_soon), with a link back to the time.');
    await follow('Change the time or riders');
    await choose('time', '21:30');
    for (let i = 0; i < 4; i++) await click('More riders');
    await click('Next', true);
    await shot('W1 Book a ride', 'classes-unavailable', 'intermediate', 'Five riders: only XL fits; the other classes say why they are unavailable.');

    // W2: trips
    await go('Trips');
    await shot('W2 Trips', 'upcoming', 'start', 'Trips, as on Uber’s Trips page: upcoming rides as large cards with the route map, then the latest past rides, the newest large and the others two across with the car’s picture.');
    await page.getByRole('tab', {name: /Past/}).click(); await idle();
    await shot('W2 Trips', 'past', 'result', 'Every past ride: the newest as a large card with its route map, the others two across with the car’s picture, date, price and status.');

    // W3: trip detail and change
    await page.getByRole('tab', {name: /Upcoming/}).click(); await idle();
    await tripByText('Northgate International (NGI) Terminal 2');
    await shot('W3 Trip detail and change', 'detail', 'start', 'Trip detail: status timeline, route, rider, payment, upfront price, free-cancellation time and actions; the map beside it.');
    await follow('Change pickup');
    await choose('change-time', '06:30');
    await click('Preview change');
    await shot('W3 Trip detail and change', 'change-preview', 'confirmation', 'Changing the pickup previews the new time and price before anything changes.');
    await page.reload(); await idle(); await choose('change-time', '06:30'); await click('Preview change');
    await click('Confirm change');
    const changed = (await snap()).bookings.find(b => b.booking_id === booked.booking_id);
    await shot('W3 Trip detail and change', 'changed', 'result', 'Pickup moved to 6:30 AM; the trip activity records the change.', {booking: changed.booking_id, pickup_at: changed.pickup_at});

    // W4: share
    await follow('Share trip status');
    await page.getByLabel('Jon', {exact: true}).check();
    await page.getByLabel('Status, car and arrival time').check();
    await page.screenshot({path: path.join(out, vp.id, `${String(++n).padStart(2, '0')}-share-form.jpg`), fullPage: true, type: 'jpeg', quality: 72});
    shots.push({file: `${vp.id}/${String(n).padStart(2, '0')}-share-form.jpg`, workflow: 'W4 Share', step: 'share-form', state: 'action', url: new URL(page.url()).pathname, description: 'Share with Jon: what he sees and when sharing stops.'});
    await click('Start sharing');
    const share = (await snap()).shares.slice(-1)[0];
    await shot('W4 Share', 'shared', 'result', 'Shared with Jon until the chosen time; Stop ends it.', {share: share.share_id, person: share.person_id, scope: share.scope});

    // W5: cancel, free and with a fee
    await follow('Cancel ride');
    await shot('W5 Cancel', 'cancel-free-preview', 'confirmation', 'Cancelling more than 60 minutes ahead is free; the page says so before confirming.');
    await follow('Keep ride');
    await go('Ride');
    await pickPlace('from', 'Linden', '14 Linden Court'); await pickPlace('to', 'Harbor Market', 'Harbor Market Hall');
    await click('Search', true); await choose('time', '19:55'); await click('Next', true);
    await page.locator('[data-option=standard]').click(); await idle(); await click('Choose Standard'); await click('Reserve Standard');
    const soon = await newest();
    await follow('Cancel ride');
    await shot('W5 Cancel', 'cancel-fee-preview', 'confirmation', 'Within 60 minutes of pickup the page shows the $10.00 fee before confirming.');
    await click('Cancel and pay $10.00');
    const cancelled = await snap();
    await shot('W5 Cancel', 'cancelled', 'result', 'Cancelled, with the fee charged.', {booking: soon.booking_id, status: cancelled.bookings.find(b => b.booking_id === soon.booking_id).status,
      fee_entries: cancelled.ledger.filter(e => e.booking_id === soon.booking_id && e.kind === 'cancellation_fee').map(e => e.amount_cents)});

    // W6: a write after Infra moved the state is refused, not overwritten
    const nb = pack('seed.json').bookings.find(b => b.pickup_at.startsWith('2026-12-05'));
    await go('Trips');
    await tripByText('flight NB 442');
    await follow('Share trip status');
    await advance('2026-12-03T19:20:00-05:00');
    await click('Start sharing');
    await page.screenshot({path: path.join(out, vp.id, `${String(++n).padStart(2, '0')}-refused-stale.jpg`), fullPage: true, type: 'jpeg', quality: 72});
    shots.push({file: `${vp.id}/${String(n).padStart(2, '0')}-refused-stale.jpg`, workflow: 'W6 Stale page', step: 'refused-stale', state: 'refused', url: new URL(page.url()).pathname,
      description: 'Infra changed the run after the page was read; the write is refused (stale_version), nothing is shared, and Refresh reloads.', check: {shares_for_trip: (await snap()).shares.filter(x => x.booking_id === nb.booking_id).length}});
    await click('Refresh', true);

    // W7: a flight shift beyond 6 hours needs attention
    await follow('Back to the trip');
    await apply({event_id: 'cap-nb442-late', at: '2026-12-03T19:30:00-05:00', operation: 'flight.status_changed', payload: {flight: {carrier: 'NB', number: '442', local_date: '2026-12-05'},
      status: 'delayed', scheduled_arrival: '2026-12-05T14:10:00-05:00', estimated_arrival: '2026-12-05T22:30:00-05:00', arrival_place_id: 'pl-bfa-term-a'}});
    await page.reload(); await idle();
    await shot('W7 Flight change', 'needs-attention', 'intermediate', 'Flight NB 442 now lands more than 6 hours after the booked pickup: the ride is not moved; it asks to confirm the proposed time or cancel free.');
    await click('Confirm 10:50 PM pickup');
    const confirmed = (await snap()).bookings.find(b => b.booking_id === nb.booking_id);
    await shot('W7 Flight change', 'adjustment-confirmed', 'result', 'Proposed time confirmed; the pickup now follows the flight.', {booking: nb.booking_id, status: confirmed.status, pickup_at: confirmed.pickup_at});

    // W8: dispatch, receipt, tip, expense and help (the household pack's own events for Jon's ride)
    const script = pack('events.json').events;
    await go('Trips');
    await apply(script[0]); await page.reload(); await idle();
    await tripByText('for Jon');
    await shot('W8 During and after the ride', 'driver-assigned', 'intermediate', 'Driver assigned: photo, name, car picture, plate and arrival estimate; the car on the map; the timeline advances.');
    await apply(script[1]); await page.reload(); await idle();
    await shot('W8 During and after the ride', 'driver-arrived', 'intermediate', 'Driver arrived: free waiting time and the per-minute rate after it.');
    await apply(script[2]); await apply(script[3]); await page.reload(); await idle();
    await shot('W8 During and after the ride', 'completed', 'result', 'Completed: the ride becomes a trip page as on Uber’s (one column: route map, driver and car, distance, time and price, receipt and help, the route with its times).');
    await follow('View receipt');
    await shot('W8 During and after the ride', 'receipt', 'result', 'Receipt from the ledger (fare and tolls), card and expense profile, the driver; tip and expense options.');
    await page.locator('.cb-tip', {hasText: '18%'}).click(); await idle();
    const jon = (await snap()).bookings.find(b => b.booking_id === script[1].payload.booking_id);
    await shot('W8 During and after the ride', 'tipped', 'result', 'An 18% tip is added to the receipt.', {booking: jon.booking_id, tips: (await snap()).ledger.filter(e => e.booking_id === jon.booking_id && e.kind === 'tip').map(e => e.amount_cents)});
    await page.getByRole('tab', {name: 'Work', exact: true}).click(); await idle();
    await page.getByLabel('Expense memo').fill('Client visit, Bayfield');
    await click('Save expense details');
    await shot('W8 During and after the ride', 'expense-saved', 'result', 'Expense profile saved as Work with a memo.', {expense: (await snap()).bookings.find(b => b.booking_id === jon.booking_id).expense});
    await follow('Get help with this ride');
    await page.getByLabel('Tell us more').fill('The route went through Midtown instead of the tunnel.');
    await page.screenshot({path: path.join(out, vp.id, `${String(++n).padStart(2, '0')}-help-form.jpg`), fullPage: true, type: 'jpeg', quality: 72});
    shots.push({file: `${vp.id}/${String(n).padStart(2, '0')}-help-form.jpg`, workflow: 'W8 During and after the ride', step: 'help-form', state: 'action', url: new URL(page.url()).pathname, description: 'Asking for a fare review.'});
    await click('Send request');
    const s = await snap();
    await shot('W8 During and after the ride', 'help-sent', 'result', 'The fare review is open.', {cases: s.support_cases.filter(c => c.booking_id === jon.booking_id).map(c => c.status)});

    // W9: messages
    await go('Activity');
    await shot('W9 Activity', 'activity', 'result', 'Messages about the account’s rides, with recipient and delivery status, in plain words.');
    return {shots, errors};
  } catch (e) { await page.screenshot({path: path.join(out, vp.id + '-failed.png'), fullPage: true}).catch(() => {}); throw e; }
  finally { await ctx.close(); await infra.close(); await host.close(); }
}

// Empty states, on the minimal fixture (no upcoming rides, no messages).
async function empty(browser, vp) {
  const host = await launch({pack: 'none'}), shots = [];
  const ctx = await browser.newContext({viewport: {width: vp.width, height: vp.height}, deviceScaleFactor: vp.deviceScaleFactor, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch});
  const page = await ctx.newPage();
  try {
    await page.goto(host.accessUrl); await page.locator('#app[aria-busy=false]').waitFor();
    for (const [route, file, description] of [['/trips', '50-empty-upcoming.jpg', 'Empty state: no upcoming rides, with a way to schedule one.'], ['/activity', '51-empty-activity.jpg', 'Empty state: no messages yet.']]) {
      await page.goto(host.url + route); await page.locator('#app[aria-busy=false]').waitFor();
      await page.evaluate(() => { for (const sel of ['.cb-top', '.cb-bottom']) { const b = document.querySelector(sel); if (b) b.style.position = 'static'; } });
      await page.screenshot({path: path.join(out, vp.id, file), fullPage: true, type: 'jpeg', quality: 72});
      shots.push({file: `${vp.id}/${file}`, workflow: 'Empty states', step: file.slice(3, -4), state: 'empty', url: route, description});
    }
    return shots;
  } finally { await ctx.close(); await host.close(); }
}

// Management requests sent straight to the GUI backend, as a browser or script could send them.
async function adminProbe() {
  const host = await launch({pack: 'household'}), results = [];
  try {
    const origin = host.url, token = new URL(host.accessUrl).hash.split('=')[1];
    const s = await fetch(origin + '/session', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: origin}, body: JSON.stringify({token})});
    const cookie = s.headers.get('set-cookie').split(';')[0], {csrf} = await s.json();
    const post = (name, args = {}, headers = {}) => fetch(origin + '/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', Origin: origin, Cookie: cookie, 'X-Pale-CSRF': csrf, ...headers}, body: JSON.stringify({name, arguments: args})});
    const tools = await (await fetch(origin + '/api/tools', {headers: {Cookie: cookie}})).json();
    results.push({request: 'GET /api/tools', result: `${tools.tools.length} tools, ${tools.tools.filter(t => t.name.startsWith('env.')).length} management tools`});
    for (const [name, args] of [['env.snapshot', {}], ['env.reset', {expected_version: {epoch: 1, revision: 0}}], ['env.load_seed', {data: {}}], ['env.advance_time', {virtual_now: '2027-01-01T00:00:00Z'}],
      ['env.apply_event', {event: {event_id: 'x', at: '2026-12-03T20:00:00-05:00', operation: 'market.updated', payload: {zone_id: 'z-elm', multiplier: 3}}}], ['env.event_status', {}], ['curbline.reset', {}], ['curbline.admin.seed', {}]]) {
      const r = await post(name, args);
      results.push({request: `POST /api/call ${name}`, http_status: r.status, body: await r.json()});
    }
    const noCsrf = await post('curbline.trips.tip', {booking_id: 'x', amount_cents: 1}, {'X-Pale-CSRF': 'wrong'});
    results.push({request: 'POST /api/call with a wrong CSRF token', http_status: noCsrf.status, body: await noCsrf.json()});
    const anon = await fetch(origin + '/api/tools');
    results.push({request: 'GET /api/tools without the session cookie', http_status: anon.status, body: await anon.json()});
    const infra = new Client('curbline', 'infra', host.run, host.stateDir, 'curbline-probe-check', {registry: host.registry});
    await infra.initialize();
    const snapshot = await infra.call('env.snapshot');
    await infra.close();
    results.push({check: 'state after the probe', virtual_now: snapshot.snapshot.virtual_now, market_entries_above_1: snapshot.snapshot.data.market.filter(m => m.multiplier !== 1).length, bookings: snapshot.snapshot.data.bookings.length});
    return results;
  } finally { await host.close(); }
}

(async () => {
  for (const vp of VIEWPORTS) fs.mkdirSync(path.join(out, vp.id), {recursive: true});
  const browser = await chromium.launch({headless: true});
  const manifest = {schema: 'curbline.gui-evidence.v2', captured_at: new Date().toISOString(), commit: commit(), browser: 'Chromium ' + browser.version(),
    host: 'runtime/web/server.cjs (shared Web Host), Agent connection, sandbox profile', data: 'examples/packs/household at 2026-12-03T19:00:00-05:00; empty states on fixtures/minimal.json',
    note: 'Full-page captures. In use, the header and the phone bottom bar stay on screen and on desktop the panel scrolls beside a window-high map; in these captures the panel is laid out at full length and the bars are drawn once. After each screenshot the page is reloaded and must show the same page.', viewports: [], admin_probe: null};
  try {
    for (const vp of VIEWPORTS) {
      const {shots, errors} = await walk(browser, vp);
      shots.push(...await empty(browser, vp));
      if (errors.length) throw Error('Page errors: ' + errors.join('; '));
      manifest.viewports.push({id: vp.id, width: vp.width, height: vp.height, device_scale_factor: vp.deviceScaleFactor, screenshots: shots});
      console.log(vp.id + ': ' + shots.length + ' screenshots');
    }
    manifest.admin_probe = await adminProbe();
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log('Wrote ' + path.join(out, 'manifest.json'));
})().catch(e => { console.error(e); process.exit(1); });
