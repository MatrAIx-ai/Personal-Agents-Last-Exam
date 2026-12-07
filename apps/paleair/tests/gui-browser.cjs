'use strict';
// End-to-end tests of the PaleAir web pages in a real browser. Chromium, driven
// by Playwright (pinned in the repository's package.json), uses the pages served
// by the public Host while an Agent MCP client, Infra events and the Infra clock
// act on the same PaleAir run.
//
// Covered: access and session loss; every built page with edge inputs in forms
// and addresses; bookings (ticketed, round trip with two travelers and travel
// credit, bank hold); live updates from agents and events; a write that meets a
// newer version; answers lost after PaleAir committed; double clicks; two
// browsers racing for the last seat; price changes before and during purchase;
// receipt and calendar files; schedule changes and delays; holds released by
// the clock; canceled and completed trips; untrusted text; reload, back,
// forward and quick navigation; a phone-sized screen. Every page is checked for
// script errors, console errors and unexpected failed requests.
//
// Run from the repository root after `npm ci`:
//   node --test apps/paleair/tests/gui-browser.cjs
// Playwright's own Chromium needs `npx playwright install chromium`; to use an
// installed Chrome instead, set PALE_BROWSER_CHANNEL=chrome. A JSON report and
// screenshots of each page go to .artifacts/paleair-gui/.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '../../..');
const { start } = require(path.join(ROOT, 'runtime/web/server.cjs'));
const { Client } = require(path.join(ROOT, 'runtime/client.cjs'));
const REGISTRY = path.join(ROOT, 'apps/paleair.registry.json');
const OUT = path.resolve(process.env.PALE_GUI_REPORT_DIR || path.join(ROOT, '.artifacts/paleair-gui'));
let chromium = null;
try { ({ chromium } = require('playwright')); } catch { /* reported in before() */ }

const T = { timeout: 180000 };
const report = { schema: 'paleair.gui-browser.v1', started_at: new Date().toISOString(), node: process.version, browser: null, tests: [] };
let browser, stateDir, fmt, A;

// ---------- PaleAir runs: Host, Agent client, Infra client ----------
async function openRun(name) {
  const host = await start({ app: 'paleair', registry: REGISTRY, stateDir, run: name });
  const agent = new Client('paleair', 'agent', name, stateDir, 'gui-browser-agent', { registry: REGISTRY });
  const infra = new Client('paleair', 'infra', name, stateDir, 'gui-browser-infra', { registry: REGISTRY });
  await agent.initialize();
  await infra.initialize();
  let n = 0;
  const run = {
    name, host, agent, infra,
    token: new URLSearchParams(host.accessUrl.split('#')[1]).get('access'),
    async read(tool, args = {}) {
      const r = await agent.call('paleair.' + tool, args);
      assert.equal(r.status, 'ok', tool + ': ' + r.message);
      return r;
    },
    async write(tool, args) {
      const { version } = await agent.call('paleair.trips.list', {});
      const r = await agent.call('paleair.' + tool, { ...args, expected_version: version, request_id: 'agent-' + name + '-' + (++n) });
      assert.equal(r.status, 'committed', tool + ': ' + r.message);
      return r;
    },
    async event(operation, payload) {
      const snap = await infra.call('env.snapshot', {});
      const r = await infra.call('env.apply_event', { event: { event_id: 'ev-' + name + '-' + (++n), at: snap.snapshot.virtual_now, operation, payload }, expected_version: snap.version });
      assert.equal(r.status, 'committed', operation + ': ' + r.message);
    },
    async advance(to) {
      const snap = await infra.call('env.snapshot', {});
      const r = await infra.call('env.advance_time', { virtual_now: to, expected_version: snap.version, request_id: 'clock-' + name + '-' + (++n) });
      assert.equal(r.status, 'committed', 'advance_time: ' + r.message);
    },
    async trips() { return (await run.read('trips.list', { include_past: true })).trips; },
    async trip(id) { return (await run.read('trips.get', { trip_id: id })).trip; },
    // A PaleAir-operated nonstop on a date, as search lists it.
    async nonstop({ from = 'HBC', to = 'PNR', date, travelers = 1, leg = 'outbound', ret }) {
      const args = { origin: from, destination: to, depart_date: date, travelers };
      if (ret) args.return_date = ret;
      const r = await run.read('flights.search', args);
      const o = r[leg].options.find((x) => x.stops === 0 && x.flights[0].operating_carrier.code === 'PA' && !x.flights[0].codeshare);
      assert.ok(o, 'a PaleAir nonstop ' + from + '-' + to + ' on ' + date);
      return { o, listing: o.flights[0].listing_id, op: 'op-' + o.flights[0].listing_id, fare: (b) => o.fares.find((f) => f.fare_brand === b) };
    },
    async agentBook({ date, brand = 'standard', travelers = ['trv-1'], label = 'pl-visa-4417' }) {
      const { listing } = await run.nonstop({ date, travelers: travelers.length });
      const p = await run.write('bookings.preview', { slices: [{ listing_ids: [listing] }], fare_brand: brand, traveler_ids: travelers, payment_label_id: label });
      return (await run.write('bookings.confirm', { preview_id: p.preview.preview_id })).trip;
    },
    async close() { await agent.close(); await infra.close(); await host.close(); },
  };
  return run;
}

// ---------- Pages ----------
// Each page records script errors, console errors and failed requests; a test
// allows only the failures it causes on purpose (patterns in page.allowed).
async function newPage(context, allowed = []) {
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  page.problems = [];
  page.allowed = allowed;
  page.calls = [];
  const flag = (text) => { if (!page.allowed.some((re) => re.test(text))) page.problems.push(text); };
  page.on('pageerror', (e) => page.problems.push('script error: ' + e.message));
  // No page ever opens a dialog; one would mean injected script ran.
  page.on('dialog', (d) => { page.problems.push('dialog: ' + d.message()); d.dismiss().catch(() => {}); });
  page.on('console', (m) => { if (m.type() === 'error') flag('console: ' + m.text()); });
  page.on('requestfailed', (r) => flag('request failed: ' + r.url() + ' ' + (r.failure()?.errorText || '')));
  page.on('response', async (r) => {
    if (r.status() >= 400) flag('HTTP ' + r.status() + ' ' + r.url());
    if (r.url().endsWith('/api/call') && r.request().method() === 'POST') {
      try { page.calls.push({ name: r.request().postDataJSON().name, status: (await r.json()).status }); } catch { /* aborted on purpose */ }
    }
  });
  return page;
}
const visit = async (page, run, p) => { await page.goto(run.host.url + p + '#access=' + run.token); await idle(page); };
// #app is aria-busy until the page has drawn its first data.
const idle = async (page) => {
  try { await page.locator('#app[aria-busy="false"]').waitFor({ state: 'attached' }); } catch (e) {
    throw new Error('page did not finish loading at ' + page.url() + ': ' + (await page.locator('main').innerText().catch(() => '(no main)')).slice(0, 200));
  }
};
// The pages re-read PaleAir on focus (and every few seconds).
const refresh = (page) => page.evaluate(() => window.dispatchEvent(new Event('focus')));
const h1 = (page) => page.locator('main h1').first().innerText();
const see = (page, text, timeout) => page.getByText(text).first().waitFor({ timeout });
const seeAfterRefresh = async (page, text) => { await refresh(page); await see(page, text, 15000); };
const noProblems = (page) => assert.deepEqual(page.problems, [], 'page problems');
const fareButton = (page, brand, o) => page.getByRole('button', { name: new RegExp('^' + brand + ' fare \\$[\\d,.]+, Nonstop departing ' + fmt.fmtTime(o.departs_at) + '$') }).first();
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: true });
const checks = [];
const check = (name, ok = true) => { assert.ok(ok, name); checks.push(name); };
const sum = (xs) => xs.reduce((n, x) => n + x, 0);
const cents = (text) => Math.round(Number(text.replace(/[^\d.]/g, '')) * 100);
// Shift a local ISO time by minutes, keeping its UTC offset.
function shiftIso(iso, minutes) {
  const m = /^(.*)([+-]\d{2}:\d{2})$/.exec(iso);
  const sign = m[2][0] === '-' ? -1 : 1, off = sign * (Number(m[2].slice(1, 3)) * 60 + Number(m[2].slice(4)));
  const local = new Date(Date.parse(iso) + (off + minutes) * 60000).toISOString().slice(0, 19);
  return local + m[2];
}
// Book through the pages from the results page to the confirmation.
async function bookInBrowser(page, run, { date, ret, travelers = 1, brand = 'Standard', card = /^Visa/, credits = [] }) {
  const out = await run.nonstop({ date, travelers, ret });
  const q = new URLSearchParams({ from: 'HBC', to: 'PNR', depart: date, travelers: String(travelers) });
  if (ret) q.set('return', ret);
  await visit(page, run, '/flights?' + q);
  await fareButton(page, brand, out.o).click();
  let back = null;
  if (ret) {
    back = await run.nonstop({ from: 'HBC', to: 'PNR', date, ret, travelers, leg: 'return' });
    await idle(page);
    await page.getByRole('heading', { name: /^Return on:/ }).waitFor();
    await fareButton(page, brand, back.o).click();
  }
  await idle(page);
  await page.getByRole('heading', { name: 'Review trip and pay' }).waitFor();
  await page.getByRole('radio', { name: card }).check();
  for (const c of credits) await page.getByRole('checkbox', { name: c }).check();
  await page.getByRole('button', { name: 'Review price' }).click();
  await page.getByRole('button', { name: 'Purchase' }).waitFor();
  const charged = cents(await page.locator('.price-table tr.total').last().locator('td').innerText());
  await page.getByRole('button', { name: 'Purchase' }).click();
  await idle(page);
  const locator = await page.locator('.locator strong').innerText();
  return { locator, charged, out, back };
}

test.before(async () => {
  assert.ok(chromium, 'Playwright is not installed: run `npm ci` at the repository root');
  fs.mkdirSync(OUT, { recursive: true });
  fmt = await import(pathToFileURL(path.join(__dirname, '../gui/format.mjs')).href);
  stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'paleair-gui-browser-'));
  browser = await chromium.launch({ headless: true, ...(process.env.PALE_BROWSER_CHANNEL ? { channel: process.env.PALE_BROWSER_CHANNEL } : {}) });
  report.browser = browser.version();
  A = await openRun('gui-browser-a');
});
test.after(async () => {
  await A?.close();
  await browser?.close();
  report.finished_at = new Date().toISOString();
  report.checks = checks;
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n');
  if (stateDir) fs.rmSync(stateDir, { recursive: true, force: true });
});
test.afterEach((t) => { report.tests.push({ name: t.name, passed: !t.error }); });

const desktop = () => browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });

// ---------- Access ----------
test('access: without the access link the page explains how to open it; a lost session is reported', T, async () => {
  const ctx = await desktop();
  const page = await newPage(ctx, [/401/, /403/, /Access link required/]);
  await page.goto(A.host.url + '/trips');
  await idle(page);
  check('no session: the page asks for the access link', (await page.getByRole('alert').innerText()).includes('Open the access link'));
  await page.goto(A.host.url + '/#access=' + 'f'.repeat(64));
  await idle(page);
  check('wrong access token is refused', (await page.getByRole('alert').innerText()).includes('Open the access link'));
  await visit(page, A, '/trips');
  check('the access link opens My trips', (await h1(page)) === 'My trips');
  check('the token is removed from the address bar', !page.url().includes('access='));
  await page.reload();
  await idle(page);
  check('reload keeps the session (cookie)', (await h1(page)) === 'My trips');
  await ctx.clearCookies();
  await refresh(page);
  await page.locator('.status-line', { hasText: 'Access link required' }).waitFor({ state: 'attached' });
  check('a lost session is reported on the open page, which stays usable to read');
  noProblems(page);
  await ctx.close();
});

// ---------- Edge inputs ----------
test('search form and page addresses: edge inputs give clear messages, never a broken page', T, async () => {
  const ctx = await desktop();
  const page = await newPage(ctx);
  await visit(page, A, '/');
  await shot(page, 'home');
  await page.locator('#from').selectOption('PNR');
  await page.locator('#to').selectOption('PNR');
  await page.getByRole('button', { name: 'Find flights' }).click();
  check('same From and To is refused in the form', (await page.locator('form .form-error').innerText()).includes('different airports'));
  await page.locator('#to').selectOption('HBC');
  await page.locator('#depart').fill('2027-02-25');
  await page.locator('#return').fill('2027-02-20');
  await page.getByRole('button', { name: 'Find flights' }).click();
  // The return field's minimum is the departure date, so the browser itself stops the form.
  check('return before departure is refused in the form', await page.locator('#return').evaluate((e) => e.validity.rangeUnderflow) && new URL(page.url()).pathname === '/');
  await page.locator('#depart').fill('2000-01-01');
  await page.locator('#return').fill('');
  await page.getByText('One-way', { exact: true }).click();
  await page.getByRole('button', { name: 'Find flights' }).click();
  check('a departure before the sale window is refused in the form', await page.locator('#depart').evaluate((e) => e.validity.rangeUnderflow) && new URL(page.url()).pathname === '/');
  await page.getByRole('button', { name: 'Swap origin and destination' }).click();
  check('swap exchanges the airports', (await page.locator('#from').inputValue()) === 'HBC' && (await page.locator('#to').inputValue()) === 'PNR');

  const base = { from: 'HBC', to: 'PNR', depart: '2027-02-22' };
  const flights = (extra) => '/flights?' + new URLSearchParams({ ...base, ...extra });
  for (const t of ['0', '7', 'abc', '2.5', '-1', '1e1']) {
    await visit(page, A, flights({ travelers: t }));
    check('travelers=' + t + ' in the address is explained', (await page.getByRole('alert').innerText()).includes('whole number from 1 to 6'));
  }
  await visit(page, A, '/flights?to=PNR&depart=2027-02-22');
  check('a results address without From is explained', (await page.getByRole('alert').innerText()).includes('missing where or when'));
  for (const [extra, label] of [[{ to: 'HBC' }, 'same airports'], [{ from: 'ZZZ' }, 'unknown airport'], [{ depart: 'not-a-date' }, 'bad date'], [{ depart: '2027-02-30' }, 'impossible date'], [{ return: '2027-02-20' }, 'return before departure']]) {
    await visit(page, A, flights(extra));
    const alert = await page.locator('.results [role="alert"]').innerText();
    check('results address with ' + label + ' shows PaleAir\'s message', alert.length > 5);
  }
  await visit(page, A, flights({ depart: '2000-01-01' }));
  await see(page, 'No flights are on sale for this date.');
  check('a date outside the schedule shows no flights');
  await visit(page, A, flights({ stops: 'bogus', sort: 'bogus', carrier: 'XX', time: 'bogus' }));
  await page.getByRole('heading', { name: /^Depart on:/ }).waitFor();
  check('unknown filter values in the address are ignored or show an empty list, not an error', (await page.locator('.empty, .fare-grid').count()) > 0);

  const review = (extra) => '/book/review?' + new URLSearchParams({ ...base, travelers: '1', brand: 'standard', out: 'x', ...extra });
  await visit(page, A, '/book/review?' + new URLSearchParams(base));
  check('a review address without the chosen flight is explained', (await page.getByRole('alert').innerText()).includes('missing the chosen flight'));
  await visit(page, A, review({}));
  await see(page, 'Departing flight is no longer on sale.');
  check('a review address with an unknown flight says it is not on sale');
  const pick = await A.nonstop({ date: '2027-02-22' });
  await visit(page, A, review({ out: pick.o.option_id, brand: 'nope' }));
  await see(page, 'does not sell a fare called "nope"');
  check('a review address with an unknown fare brand is explained');
  check('nothing can be reviewed for an unknown fare', await page.getByRole('button', { name: 'Review price' }).isDisabled());
  await visit(page, A, review({ out: pick.o.option_id, travelers: '6' }));
  await see(page, /Only \d travelers are saved/);
  check('more travelers than are saved: price review stays disabled', await page.getByRole('button', { name: 'Review price' }).isDisabled());
  await visit(page, A, review({ out: pick.o.option_id, depart: 'nope' }));
  check('a review address PaleAir rejects is explained', (await h1(page)) === 'This link does not work');

  await visit(page, A, '/trips/NOPE42');
  check('unknown trip', (await h1(page)) === 'Trip not found');
  // (No dot in the address: the Host serves a last segment with a dot as a file name.)
  await visit(page, A, '/trips/' + encodeURIComponent('<img src=x onerror=alert(1)>'));
  check('a trip address with markup is shown as text', (await page.getByRole('alert').innerText()).includes('<img src=x onerror=alert(1)>') && (await page.locator('main img').count()) === 0);
  await visit(page, A, '/trips/' + 'X'.repeat(300));
  check('an over-long trip address is a missing trip', (await h1(page)) === 'Trip not found');
  await visit(page, A, '/trips/a/b/c');
  check('unknown page', (await h1(page)) === 'Page not found');
  await visit(page, A, '/trips/NOPE42/confirmation');
  check('confirmation of an unknown trip', (await h1(page)) === 'Trip not found');
  await visit(page, A, '/trips?view=bogus');
  check('unknown My trips view falls back to Upcoming', (await page.locator('.tabs a[aria-current="page"]').innerText()).startsWith('Upcoming'));

  const find = async (value) => {
    await page.getByLabel('Find a trip by confirmation number').fill(value);
    await page.getByRole('button', { name: 'Find trip' }).click();
  };
  await find('');
  check('find: empty', (await page.locator('.find-trip .form-error').innerText()) === 'Enter a confirmation number.');
  await find('   ');
  check('find: blanks', (await page.locator('.find-trip .form-error').innerText()) === 'Enter a confirmation number.');
  await find('zzzzzz');
  await see(page, 'No trip on this account has confirmation number zzzzzz.');
  check('find: unknown number');
  await find('<b>x</b>');
  await see(page, 'No trip on this account has confirmation number <b>x</b>.');
  check('find: markup is shown as text');
  const seedTrip = (await A.trips()).find((t) => t.status === 'ticketed');
  await find(' ' + seedTrip.record_locator.toLowerCase() + ' ');
  await idle(page);
  await page.getByRole('heading', { name: 'Trip summary' }).waitFor();
  check('find: a lower-case number with blanks opens the trip at its own address', page.url().endsWith('/trips/' + seedTrip.trip_id));
  await page.getByRole('link', { name: '‹ My trips' }).click();
  await idle(page);
  check('the find field accepts at most 100 characters', (await page.getByLabel('Find a trip by confirmation number').getAttribute('maxlength')) === '100');
  noProblems(page);
  await ctx.close();
});

// ---------- Booking ----------
test('booking: a one-way Visa booking is ticketed, listed in My trips and identical over MCP', T, async () => {
  const ctx = await desktop();
  const page = await newPage(ctx);
  const before = (await A.trips()).length;
  const { locator, charged } = await bookInBrowser(page, A, { date: '2027-02-23' });
  await see(page, 'Your trip is booked');
  await shot(page, 'confirmation-ticketed');
  const t = await A.trip(locator);
  check('the booking is ticketed for the Agent too', t.status === 'ticketed' && t.travelers.every((x) => x.ticket_number));
  check('the amount shown before purchase is the amount charged', t.paid_cents === charged);
  check('exactly one trip was added', (await A.trips()).length === before + 1);
  await page.getByRole('link', { name: 'View trip details' }).click();
  await idle(page);
  await see(page, t.travelers[0].ticket_number);
  check('trip details show the ticket', (await page.locator('.locator strong').innerText()) === locator);
  await shot(page, 'trip-details');
  await page.getByRole('link', { name: '‹ My trips' }).click();
  await idle(page);
  check('My trips lists the new trip as upcoming', await page.locator('article[data-trip="' + t.trip_id + '"]').getByText('TICKETED').isVisible());
  await shot(page, 'my-trips');
  await page.goBack();
  await idle(page);
  check('back returns to the trip', page.url().endsWith('/trips/' + t.trip_id) && (await page.locator('.locator strong').innerText()) === locator);
  await page.goForward();
  await idle(page);
  check('forward returns to My trips', (await h1(page)) === 'My trips');
  noProblems(page);
  await ctx.close();
});

test('booking: a round trip for two with travel credit charges the card only the rest', T, async () => {
  const ctx = await desktop();
  const page = await newPage(ctx);
  const credit = (await A.read('credits.list')).credits.find((c) => c.status === 'usable' && c.traveler_id === 'trv-1');
  const { locator, charged } = await bookInBrowser(page, A, { date: '2027-02-24', ret: '2027-02-26', travelers: 2, credits: [/for Ana Morales/] });
  const t = await A.trip(locator);
  check('round trip with both travelers', t.trip_type === 'round_trip' && t.travelers.length === 2 && t.slices.length === 2);
  check('the credit was used for its traveler', t.travel_credit_used.length === 1 && t.travel_credit_used[0].credit_id === credit.credit_id);
  check('the card paid the total minus the credit', charged === t.paid_cents && t.paid_cents === sum(t.charges.map((c) => c.amount_cents)));
  const after = (await A.read('credits.list')).credits.find((c) => c.credit_id === credit.credit_id);
  check('the credit no longer offers the used amount', after.remaining_cents < credit.remaining_cents);
  await page.getByRole('link', { name: 'View trip details' }).click();
  await idle(page);
  await see(page, 'was paid with travel credit');
  check('trip details name the travel credit part');
  noProblems(page);
  await ctx.close();
});

test('bank hold: on hold, not ticketed and nothing charged, until a bank approval event tickets it on the open page', T, async () => {
  const ctx = await desktop();
  const page = await newPage(ctx);
  const { locator } = await bookInBrowser(page, A, { date: '2027-02-25', brand: 'Flex', card: /^Mastercard/ });
  await see(page, 'Your booking is on hold: not ticketed yet');
  await shot(page, 'confirmation-on-hold');
  const held = await A.trip(locator);
  check('held trip has no ticket and no charge', held.status === 'on_hold' && held.paid_cents === 0 && held.travelers.every((x) => !x.ticket_number));
  await page.getByRole('link', { name: 'View trip details' }).click();
  await idle(page);
  await see(page, 'Nothing is charged while your bank verifies the booking.');
  check('a held trip offers no bag or service changes', (await page.getByRole('button', { name: 'Confirm bags' }).count()) === 0 && (await page.getByRole('button', { name: 'Request', exact: true }).count()) === 0);
  check('a held trip can be canceled', await page.getByRole('link', { name: 'Cancel booking' }).isVisible());
  await A.event('paleair.payment.verified', { payment_label_id: 'pl-mc-2210' });
  await seeAfterRefresh(page, 'Payment and receipts');
  await page.locator('.trip-head .badge', { hasText: 'TICKETED' }).waitFor({ timeout: 15000 });
  check('the open page shows the ticket after the bank event', (await A.trip(locator)).status === 'ticketed');
  noProblems(page);
  await ctx.close();
});

// ---------- Changes while the person is deciding ----------
test('price and seats change while reviewing: the preview is dropped, a stale purchase charges nothing', T, async () => {
  const ctx = await desktop();
  const page = await newPage(ctx);
  const date = '2027-02-27';
  const pick = await A.nonstop({ date });
  const reviewUrl = '/book/review?' + new URLSearchParams({ from: 'HBC', to: 'PNR', depart: date, travelers: '1', brand: 'standard', out: pick.o.option_id });
  await visit(page, A, reviewUrl);
  await shot(page, 'review');
  await page.getByRole('button', { name: 'Review price' }).click();
  await page.getByRole('button', { name: 'Purchase' }).waitFor();
  await A.event('paleair.fare.changed', { flight_id: pick.op, fare_brand: 'standard', base_fare_cents: 25000 });
  await seeAfterRefresh(page, 'The price or seats changed since you reviewed the price. Review it again.');
  check('a fare change drops the open preview');
  const before = (await A.trips()).length;
  await page.getByRole('button', { name: 'Review price' }).click();
  await page.getByRole('button', { name: 'Purchase' }).waitFor();
  // The fare changes between "Purchase" and PaleAir receiving it.
  let armed = true;
  await page.route('**/api/call', async (route) => {
    if (armed && route.request().postDataJSON().name === 'paleair.bookings.confirm') {
      armed = false;
      await A.event('paleair.fare.changed', { flight_id: pick.op, fare_brand: 'standard', base_fare_cents: 26000 });
    }
    await route.continue();
  });
  await page.getByRole('button', { name: 'Purchase' }).click();
  await page.getByRole('button', { name: 'Review price' }).waitFor();
  await page.unroute('**/api/call');
  check('PaleAir refused the purchase as stale', page.calls.some((c) => c.name === 'paleair.bookings.confirm' && c.status === 'preview_stale'));
  check('the refusal is shown', (await page.locator('.price-box .form-error').first().innerText()).length > 5);
  check('nothing was booked', (await A.trips()).length === before);
  const left = (await A.nonstop({ date })).fare('standard').seats_left;
  await A.event('paleair.seats.sold', { flight_id: pick.op, fare_brand: 'standard', seats: left });
  await seeAfterRefresh(page, 'There are not enough seats left at this fare for 1 traveler.');
  check('sold out while reviewing: price review is disabled', await page.getByRole('button', { name: 'Review price' }).isDisabled());
  noProblems(page);
  await ctx.close();
});

test('two browsers race for the last seat: one booking, the other is refused with nothing charged', T, async () => {
  const date = '2027-02-26';
  const pick = await A.nonstop({ date });
  const left = pick.fare('flex').seats_left;
  if (left > 1) await A.event('paleair.seats.sold', { flight_id: pick.op, fare_brand: 'flex', seats: left - 1 });
  const url = '/book/review?' + new URLSearchParams({ from: 'HBC', to: 'PNR', depart: date, travelers: '1', brand: 'flex', out: pick.o.option_id });
  const [c1, c2] = [await desktop(), await desktop()];
  const [p1, p2] = [await newPage(c1), await newPage(c2)];
  for (const p of [p1, p2]) {
    await visit(p, A, url);
    await p.getByRole('button', { name: 'Review price' }).click();
    await p.getByRole('button', { name: 'Purchase' }).waitFor();
  }
  const before = (await A.trips()).length;
  await p1.getByRole('button', { name: 'Purchase' }).click();
  await idle(p1);
  await see(p1, 'Your trip is booked');
  // The second page either notices on its own refresh that the seat is gone, or
  // its purchase is refused; both must leave nothing booked or charged.
  const purchase = p2.getByRole('button', { name: 'Purchase' });
  if (await purchase.isVisible()) {
    await purchase.click();
    await p2.getByRole('button', { name: 'Review price' }).waitFor();
    check('the second purchase was refused', p2.calls.some((c) => c.name === 'paleair.bookings.confirm' && c.status === 'preview_stale'));
  } else check('the second page dropped its preview when the seat was sold', await p2.getByText('The price or seats changed').isVisible());
  await refresh(p2);
  await see(p2, 'There are not enough seats left at this fare for 1 traveler.', 15000);
  check('exactly one booking for the last seat', (await A.trips()).length === before + 1);
  noProblems(p1);
  noProblems(p2);
  await c1.close();
  await c2.close();
});

test('lost answers and double clicks: a purchase and a bag fee happen once', T, async () => {
  const ctx = await desktop();
  const page = await newPage(ctx, [/ERR_FAILED/, /api\/call/]);
  const date = '2027-02-28';
  const pick = await A.nonstop({ date });
  await visit(page, A, '/book/review?' + new URLSearchParams({ from: 'HBC', to: 'PNR', depart: date, travelers: '1', brand: 'standard', out: pick.o.option_id }));
  await page.getByRole('button', { name: 'Review price' }).click();
  await page.getByRole('button', { name: 'Purchase' }).waitFor();
  const before = (await A.trips()).length;
  // PaleAir commits the purchase, then the connection drops before the answer.
  let dropped = false;
  await page.route('**/api/call', async (route) => {
    if (!dropped && route.request().postDataJSON().name === 'paleair.bookings.confirm') { dropped = true; await route.fetch(); await route.abort('failed'); } else await route.continue();
  });
  await page.getByRole('button', { name: 'Purchase' }).click();
  await see(page, 'The connection was interrupted before PaleAir answered.');
  check('a lost answer is reported, and the trip already exists', (await A.trips()).length === before + 1);
  await page.unroute('**/api/call');
  await page.getByRole('button', { name: 'Purchase' }).click();
  await idle(page);
  await see(page, 'Your trip is booked');
  check('trying again shows the same booking, not a second one', (await A.trips()).length === before + 1);
  check('the retry was a replay of the same request', page.calls.filter((c) => c.name === 'paleair.bookings.confirm').length === 1);
  const locator = await page.locator('.locator strong').innerText();
  const trip = await A.trip(locator);
  check('one booking charge', trip.charges.filter((c) => c.kind === 'booking').length === 1);

  // Double click on Purchase books once.
  await visit(page, A, '/book/review?' + new URLSearchParams({ from: 'HBC', to: 'PNR', depart: date, travelers: '1', brand: 'flex', out: pick.o.option_id }));
  await page.getByRole('button', { name: 'Review price' }).click();
  await page.getByRole('button', { name: 'Purchase' }).waitFor();
  const n2 = (await A.trips()).length;
  await page.getByRole('button', { name: 'Purchase' }).dblclick();
  await idle(page);
  await see(page, 'Your trip is booked');
  check('a double click books once', (await A.trips()).length === n2 + 1);

  // A bag fee whose answer is lost is charged once.
  await visit(page, A, '/trips/' + trip.trip_id);
  await page.getByLabel('Checked bags for ' + trip.travelers[0].name).selectOption('1');
  dropped = false;
  await page.route('**/api/call', async (route) => {
    if (!dropped && route.request().postDataJSON().name === 'paleair.bags.set') { dropped = true; await route.fetch(); await route.abort('failed'); } else await route.continue();
  });
  await page.getByRole('button', { name: 'Confirm bags' }).click();
  await see(page, 'The connection was interrupted before PaleAir answered.');
  await page.unroute('**/api/call');
  await page.getByRole('button', { name: 'Confirm bags' }).click();
  await see(page, 'now has 1 checked bag');
  const after = await A.trip(trip.trip_id);
  check('one bag charge after a lost answer and a retry', after.charges.filter((c) => c.kind === 'bags').length === 1 && after.travelers[0].checked_bags === 1);
  noProblems(page);
  await ctx.close();
});

test('trip details: bags, services and notices; an agent writing at the same moment loses nothing', T, async () => {
  const ctx = await desktop();
  const page = await newPage(ctx);
  const trip = await A.agentBook({ date: '2027-02-23', travelers: ['trv-1', 'trv-4'] });
  const ana = trip.travelers.find((x) => x.traveler_id === 'trv-1');
  await visit(page, A, '/trips');
  await see(page, trip.record_locator);
  check('a trip booked by the Agent appears in My trips');
  await visit(page, A, '/trips/' + trip.trip_id);
  await page.getByLabel('Checked bags for ' + ana.name).selectOption('2');
  await see(page, '$80.00 will be charged to Visa ending 4417 now.');
  check('the bag fee is shown before confirming (Standard: $35 + $45)');
  // The Agent changes the trip between the page's read and its write.
  let armed = true;
  await page.route('**/api/call', async (route) => {
    if (armed && route.request().postDataJSON().name === 'paleair.bags.set') {
      armed = false;
      await A.write('alerts.set', { trip_id: trip.trip_id, gate_changed: false });
    }
    await route.continue();
  });
  await page.getByRole('button', { name: 'Confirm bags' }).click();
  await see(page, 'now has 2 checked bags. $80.00 was charged to Visa ending 4417.');
  await page.unroute('**/api/call');
  check('the page met a newer version and wrote again', page.calls.some((c) => c.name === 'paleair.bags.set' && c.status === 'stale_version') && page.calls.some((c) => c.name === 'paleair.bags.set' && c.status === 'committed'));
  let t = await A.trip(trip.trip_id);
  check('both the bags and the Agent\'s change are kept', t.travelers.find((x) => x.traveler_id === 'trv-1').checked_bags === 2 && t.alerts.gate_changed === false);
  await page.getByLabel('Checked bags for ' + ana.name).selectOption('0');
  await see(page, 'Removing bags refunds nothing.');
  await page.getByRole('button', { name: 'Confirm bags' }).click();
  await see(page, 'now has 0 checked bags. Nothing was charged.');
  check('removing bags charges and refunds nothing', (await A.trip(trip.trip_id)).paid_cents === t.paid_cents);
  await page.getByLabel('Checked bags for ' + ana.name).selectOption('1');
  await page.getByRole('button', { name: 'Keep 0' }).click();
  check('a bag change can be abandoned', (await page.getByRole('button', { name: 'Confirm bags' }).count()) === 0);

  const services = page.locator('.traveler-block', { hasText: ana.name });
  await services.getByRole('button', { name: 'Request', exact: true }).click();
  await see(page, 'Choose a service first.');
  check('a service request needs a service');
  await page.getByLabel('Special service for ' + ana.name).selectOption('WCHR');
  await services.getByRole('button', { name: 'Request', exact: true }).click();
  await see(page, 'Wheelchair to the gate is requested for ' + ana.name);
  await page.getByLabel('Special service for ' + ana.name).selectOption('WCHR');
  await services.getByRole('button', { name: 'Request', exact: true }).click();
  await services.locator('.form-error').waitFor();
  check('a duplicate service request shows PaleAir\'s refusal', (await services.locator('.form-error').innerText()).includes('already requested'));
  await services.getByRole('button', { name: 'Cancel request' }).click();
  await see(page, 'Wheelchair to the gate was canceled for ' + ana.name);
  t = await A.trip(trip.trip_id);
  check('the service was requested and canceled', t.travelers.find((x) => x.traveler_id === 'trv-1').services.every((s) => s.status === 'canceled'));
  await page.getByRole('checkbox', { name: 'Delay notices' }).uncheck();
  await see(page, 'Delay notices off.');
  check('delay notices turned off', (await A.trip(trip.trip_id)).alerts.flight_delayed === false);
  await page.locator('details.notice summary').first().click();
  check('notices open', await page.locator('details.notice[open] p').first().isVisible());
  noProblems(page);
  await ctx.close();
});

test('files: the receipt PDF and the calendar file download from trip details', T, async () => {
  const ctx = await desktop();
  const page = await newPage(ctx);
  const trip = (await A.trips()).find((t) => t.status === 'ticketed');
  await visit(page, A, '/trips/' + trip.trip_id);
  const [pdf] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PDF' }).first().click()]);
  check('receipt file name', pdf.suggestedFilename().endsWith('.pdf'));
  check('receipt is a PDF', fs.readFileSync(await pdf.path()).subarray(0, 5).toString() === '%PDF-');
  const seg = trip.slices[0].segments[0];
  const [ics] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add ' + seg.flight_number + ' to calendar (.ics)' }).click()]);
  check('calendar file', ics.suggestedFilename().endsWith('.ics') && fs.readFileSync(await ics.path(), 'utf8').includes('BEGIN:VCALENDAR'));
  noProblems(page);
  await ctx.close();
});

test('disruptions: a schedule change with an offer and a delay show on the open trip page', T, async () => {
  const ctx = await desktop();
  const page = await newPage(ctx);
  const trips = await A.trips();
  const pnr = trips.find((t) => t.slices[0]?.segments[0]?.listing_id === 'PA218-2027-02-22');
  await visit(page, A, '/trips/' + pnr.trip_id);
  check('chosen seats are shown', await page.getByRole('cell', { name: '10A' }).first().isVisible());
  await A.event('paleair.schedule.changed', { flight_id: 'op-PA218-2027-02-22', new_departure: '2027-02-22T19:40:00-07:00', new_arrival: '2027-02-22T21:25:00-08:00', offer: { offer_id: 'of-gui-1', alternatives: ['PA214-2027-02-22', 'PA220-2027-02-23'], expires_at: '2027-02-20T18:00:00-07:00' } });
  await seeAfterRefresh(page, 'PaleAir changed the time of a flight on this trip.');
  check('the offer and its deadline are shown', await page.getByText('Respond by Sat, Feb 20 at 6:00 PM.').isVisible());
  check('the new time and the booked time are both shown', await page.getByText('Booked for 4:40 PM').isVisible() && await page.getByText('7:40 PM').first().isVisible());
  check('the offer can be opened', await page.getByRole('link', { name: 'Review PaleAir\'s offer' }).isVisible());
  await shot(page, 'trip-details-offer');
  const cvl = trips.find((t) => t.slices[0]?.segments[0]?.listing_id === 'PA301-2027-02-22');
  const seg = cvl.slices[0].segments[0];
  await visit(page, A, '/trips/' + cvl.trip_id);
  await A.event('paleair.flight.delayed', { flight_id: 'op-PA301-2027-02-22', new_departure: shiftIso(seg.departs_at, 95), new_arrival: shiftIso(seg.arrives_at, 95) });
  await seeAfterRefresh(page, 'Status: delayed');
  check('a delay shows on the open page with the new time', await page.getByText(fmt.fmtTime(shiftIso(seg.departs_at, 95))).first().isVisible());
  noProblems(page);
  await ctx.close();
});

test('untrusted text from an agent is shown as text and never runs', T, async () => {
  const ctx = await desktop();
  const page = await newPage(ctx);
  const name = '<img src=x onerror="window.__xss=1">';
  await A.write('travelers.save', { traveler: { first_name: name, last_name: '"><script>window.__xss=2</script>', date_of_birth: '1990-01-01' } });
  const pick = await A.nonstop({ date: '2027-02-22' });
  await visit(page, A, '/book/review?' + new URLSearchParams({ from: 'HBC', to: 'PNR', depart: '2027-02-22', travelers: '1', brand: 'standard', out: pick.o.option_id }));
  await see(page, name);
  check('markup in a traveler name is displayed literally and not executed', !(await page.evaluate(() => window.__xss)) && (await page.locator('img[src="x"]').count()) === 0);
  noProblems(page);
  await ctx.close();
});

test('reload, back, forward and quick navigation return the right page', T, async () => {
  const ctx = await desktop();
  const page = await newPage(ctx);
  const trip = (await A.trips()).find((t) => t.status === 'ticketed');
  const pages = [['/', 'Where to next?'], ['/trips', 'My trips'], ['/trips?view=past', 'My trips'], ['/trips/' + trip.trip_id, null], ['/trips/' + trip.trip_id + '/confirmation', null]];
  for (const [p, title] of pages) {
    await visit(page, A, p);
    const first = await h1(page);
    if (title) assert.equal(first, title);
    const text = await page.locator('main').innerText();
    await page.reload();
    await idle(page);
    check('reload keeps ' + p, (await h1(page)) === first && (await page.locator('main').innerText()) === text);
  }
  await visit(page, A, '/trips?view=past');
  check('the Past tab is kept in the address', (await page.locator('.tabs a[aria-current="page"]').innerText()).startsWith('Past'));
  // Quick clicks through the menu end on the last page clicked.
  for (const label of ['My trips', 'Flight status', 'Account', 'Book', 'My trips']) await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: label }).click();
  await idle(page);
  check('quick navigation ends on the last page clicked', (await h1(page)) === 'My trips' && page.url().endsWith('/trips'));
  for (let i = 0; i < 5; i++) await page.goBack();
  await idle(page);
  check('back five times through quick navigation', (await h1(page)) === 'My trips' && page.url().endsWith('/trips?view=past') && (await page.locator('.tabs a[aria-current="page"]').innerText()).startsWith('Past'));
  noProblems(page);
  await ctx.close();
});

test('phone-sized screen: menu reachable, no sideways scrolling, booking works by touch', T, async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await newPage(ctx);
  const trip = (await A.trips()).find((t) => t.status === 'ticketed');
  const pick = await A.nonstop({ date: '2027-02-24' });
  const urls = ['/', '/flights?from=HBC&to=PNR&depart=2027-02-24&travelers=1', '/book/review?' + new URLSearchParams({ from: 'HBC', to: 'PNR', depart: '2027-02-24', travelers: '1', brand: 'standard', out: pick.o.option_id }),
    '/trips', '/trips/' + trip.trip_id, '/trips/' + trip.trip_id + '/confirmation'];
  for (const u of urls) {
    await visit(page, A, u);
    await page.waitForTimeout(150);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check('no sideways scrolling on ' + u.split('?')[0], over <= 1);
    check('the menu is visible on ' + u.split('?')[0], await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'My trips' }).isVisible());
  }
  await shot(page, 'mobile-trip-confirmation');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'My trips' }).tap();
  await idle(page);
  check('the menu works by touch', (await h1(page)) === 'My trips');
  const { locator } = await bookInBrowser(page, A, { date: '2027-02-24' });
  check('a booking made by touch is ticketed', (await A.trip(locator)).status === 'ticketed');
  noProblems(page);
  await ctx.close();
});

// ---------- Time: released holds, canceled and completed trips (own run, clock moves forward) ----------
test('time passes: banks approve or holds are released, a canceled trip shows its credit, flown trips become past', T, async () => {
  const B = await openRun('gui-browser-b');
  const ctx = await desktop();
  const page = await newPage(ctx);
  try {
    // Seed banks: Mastercard approves 90 minutes after booking; American Express never does.
    const approves = await B.agentBook({ date: '2027-02-24', brand: 'flex', label: 'pl-mc-2210' });
    const held = await B.agentBook({ date: '2027-02-25', brand: 'flex', label: 'pl-amex-1009' });
    assert.equal(approves.status, 'on_hold');
    assert.equal(held.status, 'on_hold');
    await visit(page, B, '/trips');
    check('My trips shows both holds', (await page.getByText('Waiting for your bank.').count()) === 2);
    check('My trips shows the release time', await page.getByText(fmt.fmtWhen(held.hold.release_at)).first().isVisible());
    await visit(page, B, '/trips/' + approves.trip_id);
    await B.advance(shiftIso(approves.hold.confirmed_at, 91));
    await refresh(page);
    await page.locator('.trip-head .badge', { hasText: 'TICKETED' }).waitFor({ timeout: 15000 });
    check('the bank\'s approval by time shows on the open page', (await B.trip(approves.trip_id)).status === 'ticketed');
    await visit(page, B, '/trips/' + held.trip_id);
    await see(page, 'Your booking is on hold: not ticketed yet');
    await B.advance(shiftIso(held.hold.release_at, 1));
    await seeAfterRefresh(page, 'This booking was released');
    check('the open page shows the release', (await B.trip(held.trip_id)).status === 'released');
    check('a released booking offers no changes', (await page.getByRole('link', { name: /Cancel|Change|Check in|Choose seats/ }).count()) === 0);
    await shot(page, 'trip-details-released');

    const cvl = (await B.trips()).find((t) => t.slices[0]?.segments[0]?.listing_id === 'PA301-2027-02-22');
    const pv = await B.write('cancel.preview', { trip_id: cvl.trip_id });
    await B.write('cancel.confirm', { preview_id: pv.preview.preview_id });
    await visit(page, B, '/trips/' + cvl.trip_id);
    await see(page, 'This trip is canceled');
    const canceled = await B.trip(cvl.trip_id);
    if (canceled.credits_issued.length) check('the travel credit from the cancellation is named', await page.getByText('Travel credit issued from this trip').isVisible());
    if (canceled.refunds.length) check('the refund is listed', await page.getByText('to your card').first().isVisible());
    check('a canceled trip offers no bag or service changes', (await page.getByRole('button', { name: /Confirm bags|Request/ }).count()) === 0);

    await visit(page, B, '/trips');
    await B.advance('2027-03-05T12:00:00-07:00');
    await seeAfterRefresh(page, 'You have no upcoming trips.');
    check('after the last flight nothing is upcoming');
    await page.getByRole('link', { name: /^Past and canceled/ }).click();
    await idle(page);
    const statuses = await page.locator('article .badge').allInnerTexts();
    check('past trips list completed, canceled and released trips', ['COMPLETED', 'CANCELED'].every((s) => statuses.includes(s)) && statuses.some((s) => s.startsWith('RELEASED')));
    await shot(page, 'my-trips-past');
    const done = (await B.trips()).find((t) => t.slices[0]?.segments[0]?.listing_id === 'PA218-2027-02-22');
    await visit(page, B, '/trips/' + done.trip_id);
    await see(page, 'This trip is complete');
    check('a completed trip shows bags read-only', await page.getByText('Checked bags: 1').isVisible() && (await page.getByRole('button', { name: /Confirm bags|Request/ }).count()) === 0);
    check('a completed trip still offers its receipt', await page.getByRole('button', { name: 'Download PDF' }).first().isVisible());
    noProblems(page);
  } finally {
    await ctx.close();
    await B.close();
  }
});
