'use strict';

// Real-browser walkthrough of the four BrightFold views on the public Web Host.
// Each step clicks actual controls, then records a screenshot, the visible outcome,
// the persisted Core version/receipt and an independent MCP check of the same run.
// Usage: node tests/browser.cjs [output-dir]      (npm run test:browser)

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT || path.join(repo, 'runtime');
const {chromium} = require(require.resolve('playwright', {paths: [repo, process.cwd()]}));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {EVALUATION_CLOCK} = require('../data/generate.cjs');

const dir = path.resolve(process.argv[2] || path.join(appRoot, 'evidence/browser'));
const registry = path.join(appRoot, 'registry.json');
const viewport = {width: 1280, height: 900};
const local = (day, hm) => '2026-11-' + String(day).padStart(2, '0') + 'T' + hm + ':00-08:00';

const {appRevision} = require('./revision.cjs');

async function main() {
  fs.mkdirSync(dir, {recursive: true});
  for (const f of fs.readdirSync(dir)) if (/\.png$/.test(f)) fs.rmSync(path.join(dir, f));
  const state = fs.mkdtempSync(path.join(os.tmpdir(), 'brightfold-browser-'));
  const revision = appRevision(appRoot);
  const report = {schema: 'brightfold.browser-evidence.v1', passed: false, captured_at: new Date().toISOString(), app: 'brightfold', app_version: require('../app.json').version,
    app_revision: revision.commit || 'uncommitted working copy', app_revision_state: revision.state, app_revision_note: revision.note, parent_head: revision.parent_head, host: 'runtime/web/server.cjs',
    runtime_version: require(path.join(runtime, 'package.json')).version, playwright: require(require.resolve('playwright/package.json', {paths: [repo, process.cwd()]})).version,
    browser: null, node: process.version, os: process.platform, viewport, locale: 'en-US', timezone: 'America/Los_Angeles', runs: [], steps: [], route_checks: [], ui_checks: [], photo_checks: [], gui_writes: [],
    independent_writes: [], host_checks: [], browser_errors: []};
  const hosts = [];
  const peers = [];
  let probing = false; // deliberate forbidden requests log expected 4xx console messages
  let browser;
  try {
    browser = await chromium.launch();
    report.browser = 'Chromium ' + browser.version();
    const open = async (run, seed, seedLabel = 'fixtures/boundary.json (env.load_seed)') => {
      const host = await start({app: 'brightfold', registry, run, stateDir: state, profile: 'sandbox'});
      hosts.push(host);
      const infra = new Client('brightfold', 'infra', run, state, 'brightfold-browser-evidence', {registry});
      const agent = new Client('brightfold', 'agent', run, state, 'brightfold-browser-evidence', {registry});
      peers.push(infra, agent);
      await Promise.all([infra.initialize(), agent.initialize()]);
      if (seed) {
        const s = await infra.call('env.snapshot');
        const r = await infra.call('env.load_seed', {expected_version: s.version, request_id: 'seed-' + run, ...seed});
        assert.equal(r.status, 'ready', JSON.stringify(r));
      }
      const page = await browser.newPage({viewport, locale: 'en-US', timezoneId: 'America/Los_Angeles'});
      page.setDefaultTimeout(10000);
      page.on('pageerror', e => report.browser_errors.push(run + ': ' + e.message));
      page.on('console', m => { if (m.type() === 'error' && !probing) report.browser_errors.push(run + ': ' + m.text()); });
      page.on('response', async res => {
        if (!res.url().endsWith('/api/call')) return;
        const req = res.request().postDataJSON();
        if (!req?.arguments?.request_id) return;
        const body = await res.json().catch(() => ({}));
        report.gui_writes.push({run, tool: req.name, request_id: req.arguments.request_id, expected_version: req.arguments.expected_version,
          status: body.status, version: body.version || null, quote: body.quote?.id, order: body.order?.id, invoice: body.invoice?.id, message: body.message});
      });
      await page.goto(host.accessUrl);
      await page.waitForFunction(() => document.getElementById('customer').textContent !== 'Connecting…');
      const account = (await agent.call('brightfold.account.get')).account;
      report.runs.push({run, account: account.id, customer: account.name, seed: seed ? seedLabel : 'fixtures/minimal.json (default)', initial_time: (await infra.call('env.snapshot')).snapshot.virtual_now});
      return {host, infra, agent, page, run};
    };

    // ---------------------------------------------------------------- run A
    const A = await open('brightfold-browser');
    const {page, infra, agent} = A;
    const snapshot = () => infra.call('env.snapshot');
    const order = async id => (await snapshot()).snapshot.data.orders.find(o => o.id === id) || null;
    const statusText = () => page.locator('#status').innerText();
    const waitStatus = text => page.waitForFunction(t => document.getElementById('status').textContent.includes(t), text);
    const click = sel => page.click(sel);
    const button = name => page.getByRole('button', {name, exact: true}).click();
    let clock = 0;
    async function infraCall(name, args, label) {
      const r = await infra.call(name, {...args, expected_version: (await snapshot()).version});
      report.independent_writes.push({interface: 'Infra MCP', label, name, args: name === 'env.apply_event' ? args.event : args, status: r.status, version: r.version});
      assert.ok(['committed', 'ready'].includes(r.status), label + ' ' + JSON.stringify(r));
      return r;
    }
    const event = (at, operation, payload, id) => infraCall('env.apply_event', {event: {event_id: id, at, operation: 'brightfold.' + operation, payload}}, id);
    const advance = at => infraCall('env.advance_time', {virtual_now: at, request_id: 'browser-clock-' + (++clock)}, 'advance clock to ' + at);
    async function step(workflow, kind, name, action, expected, orderId, verify, {keepScroll = false} = {}) {
      const s = await snapshot();
      const index = String(report.steps.length + 1).padStart(2, '0');
      const file = index + '-' + workflow + '-' + name + '.png';
      if (!keepScroll) await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({path: path.join(dir, file)});
      const receipts = Object.keys(s.snapshot.receipts);
      const target = orderId ? s.snapshot.data.orders.find(o => o.id === orderId) : null;
      const mcp = verify ? await verify() : null;
      report.steps.push({file, workflow, kind, action, expected, run: page === A.page ? A.run : 'brightfold-browser-boundary',
        observed: {route: await page.evaluate(() => location.hash), view: await page.evaluate(() => document.querySelector('#nav [aria-current=page]')?.textContent || 'Home'), status: await statusText(),
          text: (await page.locator('#content').innerText()).replace(/\s+\n/g, '\n').slice(0, 1600)},
        state: {version: s.version, virtual_now: s.snapshot.virtual_now, last_receipt: receipts.at(-1) || null,
          order: target ? {id: target.id, status: target.status, revision: target.revision, total_cents: target.price.total_cents,
            reservations: target.reservations.map(r => r.slot_id + ':' + r.status)} : null}, mcp_check: mcp});
    }

    // W1 — home, services & pricing, window picker and itemized quote
    await step('W1', 'start', 'start', 'Open the business Web Host access link for a fresh sandbox run.',
      'Home: header with Services & Pricing, Schedule a pickup, My orders and Notices & invoices; hero with the Pickup / Where widget showing the next open window (Today, 6:00–8:00 PM) and the Home address; the upcoming order-005 card.', null,
      async () => { const s = (await agent.call('brightfold.slots.list', {kind: 'pickup'})).slots.find(x => x.bookable); return {tool: 'brightfold.slots.list', next_open_pickup: s.id, remaining: s.remaining}; });
    await page.click('#nav >> text=Services & Pricing');
    await page.waitForSelector('[data-bag="flex_bag"]');
    await step('W1', 'action', 'compare-wash-fold', 'Click "Services & Pricing" in the header.',
      'Wash & Fold tab: Full bag $75.00 / bag and Flex bag $45.00 / bag cards, each with a photo carousel; 3-day turnaround or next-day rush for $9.95; pickup & delivery $14.95; "No saved detergent preference" (Ada has none).', null,
      async () => { const c = await agent.call('brightfold.catalog.get'); const a = await agent.call('brightfold.account.get');
        assert.deepEqual([c.pricebook.rates.bag, c.pricebook.rates.flex_bag], [7500, 4500]);
        return {tool: 'brightfold.catalog.get + brightfold.account.get', pricebook: c.pricebook.id, bag_cents: c.pricebook.rates.bag, flex_bag_cents: c.pricebook.rates.flex_bag, fees: c.pricebook.fees,
          turnaround_hours: c.services[0].turnaround_hours, rush_hours: c.services[0].rush.turnaround_hours, preference: a.preference.status}; });
    // Review comment 7512452304: bag carousels, the bag comparison, the header pill on scroll, and
    // the Home header over the hero photograph. Each check has its own picture (ui-*.png).
    const uiCheck = async (label, file, facts, expected) => {
      await page.screenshot({path: path.join(dir, file)});
      report.ui_checks.push({label, file, expected, observed: facts});
      assert.deepEqual(facts, expected, label);
    };
    await page.evaluate(() => document.querySelector('[data-bag="bag"]').scrollIntoView({block: 'center'}));
    await page.click('[data-carousel="bag"] [data-slide="next"]');
    await page.waitForFunction(() => { const i = document.querySelector('[data-carousel="bag"] img'); return i.dataset.photo === 'bag-full-2' && i.complete && i.naturalWidth > 0; });
    await uiCheck('Full bag carousel: arrows and four dots; Next shows the second photo', 'ui-1-bag-carousel.png',
      await page.evaluate(() => ({photo: document.querySelector('[data-carousel="bag"] img').dataset.photo, dots: document.querySelectorAll('[data-carousel="bag"] .bf-dots span').length,
        flex_dots: document.querySelectorAll('[data-carousel="flex_bag"] .bf-dots span').length})), {photo: 'bag-full-2', dots: 4, flex_dots: 4});
    await page.click('[data-compare-link="bags"]');
    await page.waitForSelector('#bag-compare:not([hidden])');
    await page.evaluate(() => document.querySelector('#bag-compare').scrollIntoView({block: 'center'}));
    await uiCheck('"Compare Wash & Fold bags" opens a comparison of the two bags on the same page', 'ui-2-compare-bags.png',
      await page.evaluate(() => ({route: location.hash, columns: [...document.querySelectorAll('#bag-compare thead th')].map(t => t.textContent).filter(Boolean),
        prices: [...document.querySelectorAll('#bag-compare tbody tr:first-child td')].map(t => t.textContent)})),
      {route: '#/services/wash-fold', columns: ['Full bag', 'Flex bag'], prices: ['$75.00 / bag', '$45.00 / bag']});
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(() => !document.getElementById('app').classList.contains('svc-scrolled'));
    const pillShown = () => page.evaluate(() => { const p = document.querySelector('#toppill .bf-cta-pill'); return Boolean(p && p.offsetParent !== null); });
    const atTop = await pillShown();
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForFunction(() => document.getElementById('app').classList.contains('svc-scrolled'));
    await uiCheck('Header Pickup / Where pill appears once you scroll past the page\'s own pill, not at the top', 'ui-3-header-pill.png',
      {at_top: atTop, after_scroll: await pillShown()}, {at_top: false, after_scroll: true});
    await page.evaluate(() => { location.hash = '#/'; });
    await page.waitForSelector('.bf-hero');
    await page.evaluate(() => window.scrollTo(0, 0));
    const headerFacts = () => page.evaluate(() => ({background: getComputedStyle(document.querySelector('.bf-top')).backgroundColor,
      nav_color: getComputedStyle(document.querySelector('#nav button')).color, clock_pill: getComputedStyle(document.getElementById('clock')).backgroundColor,
      refresh_text: document.getElementById('refresh').textContent}));
    const overHero = await headerFacts();
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.waitForFunction(() => document.getElementById('app').classList.contains('scrolled'));
    const scrolledHeader = await headerFacts();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(() => !document.getElementById('app').classList.contains('scrolled'));
    await uiCheck('Home: white navigation over the hero photograph; plain clock text and an icon Refresh; the header turns white on scroll', 'ui-4-home-header.png',
      {over_hero: overHero, scrolled: scrolledHeader.background},
      {over_hero: {background: 'rgba(0, 0, 0, 0)', nav_color: 'rgb(255, 255, 255)', clock_pill: 'rgba(0, 0, 0, 0)', refresh_text: '↻'}, scrolled: 'rgb(255, 255, 255)'});
    await page.evaluate(() => { location.hash = '#/services/wash-fold'; });
    await page.waitForSelector('[data-bag="flex_bag"]');
    await page.click('[data-tab="dry_clean"]');
    await page.waitForSelector('[data-group="tops"]');
    await step('W1', 'action', 'compare-dry-cleaning', 'Click the "Dry Cleaning" tab.',
      'Dry Cleaning tab: per-garment price cards with no buttons, under photos of people wearing the garments (Shirt $5.95, Jacket $16.95, Coat $34.95, Trousers $15.95, Skirt $11.95, Dress $22.95); fees: pickup & delivery $14.95, $30.00 minimum order, $5.00 late cancellation; 3-day turnaround, no rush.', null,
      async () => { const c = await agent.call('brightfold.catalog.get'); return {tool: 'brightfold.catalog.get', pricebook: c.pricebook.id + ' r' + c.pricebook.revision, rates: c.pricebook.rates}; });
    // Both service tabs share one view: Back, Forward and a typed hash must still redraw the page
    // (review comment 7395360625, item 1). Each check reads the hash, the heading and the selected tab.
    const shown = () => page.evaluate(() => ({hash: location.hash, heading: document.querySelector('#content h1')?.textContent || null,
      tab: document.querySelector('#subnav [aria-selected=true]')?.dataset.tab || null}));
    const routeCheck = async (label, act, expected, shot) => {
      await act();
      await page.waitForFunction(h => document.querySelector('#content h1')?.textContent === h, expected.heading);
      const observed = await shown();
      if (shot) { await page.evaluate(() => window.scrollTo(0, 0)); await page.screenshot({path: path.join(dir, shot)}); }
      report.route_checks.push({label, expected, observed, ...(shot ? {file: shot} : {})});
      assert.deepEqual(observed, expected, label);
    };
    const wash = {hash: '#/services/wash-fold', heading: 'Wash & Fold', tab: 'wash_fold'};
    const dry = {hash: '#/services/dry-cleaning', heading: 'Dry Cleaning', tab: 'dry_clean'};
    await routeCheck('Browser Back after clicking the Dry Cleaning tab', () => page.goBack(), wash, 'route-1-back-wash-fold.png');
    await routeCheck('Browser Forward', () => page.goForward(), dry);
    await routeCheck('Typed hash #/services/wash-fold, no reload', () => page.evaluate(() => { location.hash = '#/services/wash-fold'; }), wash);
    await routeCheck('Typed hash #/services/dry-cleaning, no reload', () => page.evaluate(() => { location.hash = '#/services/dry-cleaning'; }), dry);
    // Every photograph on the three public pages loads from the App root (gui/media/).
    for (const route of ['#/', '#/services/wash-fold', '#/services/dry-cleaning']) {
      await page.evaluate(r => { location.hash = r; }, route);
      await page.waitForFunction(() => document.querySelectorAll('img[data-photo]').length && [...document.querySelectorAll('img[data-photo]')].every(i => i.complete));
      const photos = await page.evaluate(() => [...document.querySelectorAll('img[data-photo]')].map(i => ({photo: i.dataset.photo, src: i.getAttribute('src'), loaded: i.naturalWidth > 0, alt: i.alt})));
      report.photo_checks.push({route, photos});
      assert.ok(photos.every(p => p.loaded && p.alt), route + ' has a photo that did not load or has no alt text');
    }
    // Carousel slides that are not on screen yet: each loads and has a credited alt text.
    const slides = await page.evaluate(async () => {
      const credits = await (await fetch('/media/credits.json')).json();
      const names = ['bag-full-1', 'bag-full-2', 'bag-full-3', 'bag-flex-1', 'bag-flex-2', 'bag-flex-3', 'bag-both'];
      return Promise.all(names.map(n => new Promise(done => { const i = new Image(); i.onload = () => done({photo: n, loaded: i.naturalWidth > 0, alt: credits.find(c => c.file === 'media/photos/' + n + '.jpg')?.alt || ''});
        i.onerror = () => done({photo: n, loaded: false, alt: ''}); i.src = '/media/photos/' + n + '.jpg'; })));
    });
    report.photo_checks.push({route: '#/services/wash-fold carousel slides', photos: slides});
    assert.ok(slides.every(p => p.loaded && p.alt), 'a carousel slide did not load or has no credit');
    await page.evaluate(() => { location.hash = '#/services/dry-cleaning'; });
    await page.waitForSelector('[data-group="tops"]');
    assert.equal(await page.locator('[data-add]').count(), 0, 'price cards have no buttons');
    // Comment 7512452304, item 1: an amount never breaks across lines; the label wraps instead. The cards are
    // narrowed to 260 px (CSSOM, allowed by the Host's CSP), so that long labels wrap whatever face the browser uses.
    await page.evaluate(() => { document.querySelector('.bf-prices').style.gridTemplateColumns = 'repeat(3, 260px)';
      document.querySelector('[data-group="fees"]').scrollIntoView({block: 'center'}); });
    const rowFacts = await page.evaluate(() => {
      const lines = e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight || '28'));
      const rows = [...document.querySelectorAll('.bf-prow')].map(r => ({amount_lines: lines(r.querySelector('b')), label_lines: lines(r.querySelector('span'))}));
      return {rows: rows.length, amounts_on_one_line: rows.every(r => r.amount_lines === 1), labels_wrapped: rows.some(r => r.label_lines > 1)};
    });
    await uiCheck('Dry Cleaning price rows at 260 px cards: every amount stays on one line and long labels wrap', 'ui-5-price-rows-narrow.png', rowFacts,
      {rows: rowFacts.rows, amounts_on_one_line: true, labels_wrapped: true});
    await page.reload();
    await page.waitForSelector('[data-group="tops"]');
    await page.click('[data-cta="dry_clean"]');
    await page.waitForSelector('[data-service="dry_clean"][aria-pressed=true]');
    await step('W1', 'action', 'schedule-open', 'Click the Pickup / Where pill on the Dry Cleaning page.',
      'Schedule a pickup opens with Dry Cleaning added and the next open pickup window (Today, 6:00–8:00 PM) preselected; no garments yet, so "Get itemized quote" is disabled.', null);
    await click('[aria-label="More shirt"]'); await click('[aria-label="More shirt"]'); await click('[aria-label="More jacket"]');
    await click('[aria-label="Pickup date"] [data-day="11/26/2026"]');
    await click('[data-slot="pickup-1126-1800"]');
    await click('[data-slot="return-1129-2000"]');
    const before = (await agent.call('brightfold.slots.list', {kind: 'pickup'})).slots.find(x => x.id === 'pickup-1126-1800').remaining;
    await step('W1', 'action', 'select', 'Click + Shirt twice, + Jacket, the Nov 26 date card, the 6–8 PM pickup chip and the Sun 8–10 PM return chip.',
      'Return day jumps to the first eligible date (pickup end + 3 days); earlier windows are disabled as too early; the summary shows the $1.15 minimum-order top-up and $14.95 pickup & delivery, estimating $44.95.', null);
    await button('Get itemized quote');
    await waitStatus('saved');
    await step('W1', 'result', 'quote', 'Click "Get itemized quote".', 'Review view lists Shirt 2 × $5.95, Jacket 1 × $16.95, Minimum order top-up $1.15 and Pickup & delivery $14.95, total $44.95, valid until 10:15 AM; no window is reserved.', null,
      async () => {
        const after = (await agent.call('brightfold.slots.list', {kind: 'pickup'})).slots.find(x => x.id === 'pickup-1126-1800').remaining;
        const quote = (await snapshot()).snapshot.data.quotes.at(-1);
        assert.equal(after, before);
        assert.equal(quote.terms.price.total_cents, 4495);
        return {tool: 'brightfold.slots.list', pickup_remaining_before: before, pickup_remaining_after: after, persisted_quote: quote.id, consumed_by: quote.consumed_by};
      });

    // W2 — confirm, persisted through MCP and reload
    await button('Confirm booking');
    await waitStatus('Booking confirmed');
    const booked = (await snapshot()).snapshot.data.orders.at(-1).id;
    await step('W2', 'result', 'confirmed', 'Click "Confirm booking".', 'Orders view shows ' + booked + ' Scheduled with both windows Reserved and a Booking confirmed timeline entry.', booked,
      async () => {
        const r = await agent.call('brightfold.orders.get', {order_id: booked});
        assert.deepEqual(r.order.reservations.map(x => x.status), ['reserved', 'reserved']);
        return {tool: 'brightfold.orders.get', order: booked, status: r.order.status, reservations: r.order.reservations.map(x => x.slot_id + ':' + x.status), notices: r.notices.length};
      });
    await page.reload();
    await page.waitForSelector('[data-order="' + booked + '"][aria-pressed=true]');
    await step('W2', 'result', 'reload', 'Reload the browser page.', 'The confirmed order is still selected and shown from persisted state.', booked);

    // W3 — invalid amendment, stale form, successful edit, cancellation
    await button('Change order');
    await button('Review changes');
    await page.waitForFunction(() => document.getElementById('status').dataset.kind === 'error');
    const unchanged = JSON.stringify((await snapshot()).snapshot.data);
    await step('W3', 'invalid', 'no-change', 'Click "Change order", then "Review changes" without changing anything.', 'Visible error "Choose a change before requesting an amendment quote." and nothing is saved.', booked,
      async () => ({business_data_unchanged: JSON.stringify((await snapshot()).snapshot.data) === unchanged}));
    // Keep this form open while another session changes the same order through MCP.
    const q = await agent.call('brightfold.quotes.create', {action: 'update', order_id: booked, choices: {return_slot_id: 'return-1130-2000'}, expected_version: (await snapshot()).version, request_id: 'outside-quote'});
    const u = await agent.call('brightfold.orders.update', {quote_id: q.quote.id, expected_version: q.version, request_id: 'outside-update'});
    report.independent_writes.push({interface: 'Agent MCP (separate process)', label: 'move return to Nov 30 while the GUI form is open', name: 'brightfold.orders.update', quote: q.quote.id, status: u.status, version: u.version});
    await click('[aria-label="More trousers"]');
    await button('Review changes');
    await page.waitForFunction(() => document.getElementById('status').dataset.kind === 'conflict');
    await step('W3', 'stale', 'stale-form', 'Add one Trousers in the form that was opened before the independent MCP amendment, then click "Review changes".',
      'Conflict banner; the stale GUI form does not overwrite the MCP amendment (return stays Nov 30).', booked,
      async () => { const o = await order(booked); assert.equal(o.choices.return_slot_id, 'return-1130-2000'); return {return_slot_id: o.choices.return_slot_id, items: o.choices.items}; });
    await button('Refresh now');
    await waitStatus('Updated');
    await page.click('[data-order="' + booked + '"]');
    await page.waitForSelector('text=Mon, Nov 30, 8:00 PM–10:00 PM');
    await step('W3', 'result', 'refreshed', 'Click "Refresh now" and reopen the order.', 'The independent MCP change (return Mon, Nov 30 8–10 PM) is visible after refresh.', booked);
    await button('Change order');
    await click('[aria-label="More trousers"]');
    await button('Review changes');
    await waitStatus('saved');
    await step('W3', 'intermediate', 'amend-review', 'Click "Change order", + Trousers, then "Review changes".', 'Amendment quote at current rates: 2 × Shirt, 1 × Trousers, 1 × Jacket = $44.80, over the minimum, plus $14.95 pickup & delivery = $59.75.', booked);
    await button('Confirm changes');
    await waitStatus('Changes confirmed');
    await step('W3', 'result', 'amended', 'Click "Confirm changes".', 'Order shows the new accepted price $59.75 and an "Order updated" timeline entry.', booked,
      async () => { const r = await agent.call('brightfold.orders.get', {order_id: booked}); assert.equal(r.order.price.total_cents, 5975); return {tool: 'brightfold.orders.get', total_cents: r.order.price.total_cents, last_history: r.order.history.at(-1).type}; });
    await page.getByRole('button', {name: /^Cancel order/}).click();
    await waitStatus('Cancellation quote');
    await step('W3', 'intermediate', 'cancel-review', 'Click "Cancel order · free".', 'Cancellation review shows a $0.00 fee before the 4:00 PM cutoff and the windows to release.', booked);
    await button('Confirm cancellation');
    await waitStatus('Order cancelled');
    await step('W3', 'result', 'cancelled', 'Click "Confirm cancellation".', 'Order is Cancelled; both reservations are released once and a $0.00 fee record exists.', booked,
      async () => { const r = await agent.call('brightfold.orders.get', {order_id: booked}); assert.equal(r.invoices[0].total_cents, 0); return {status: r.order.status, reservations: r.order.reservations.map(x => x.status), fee_record: r.invoices[0].id}; });

    // W4 — provider events, rebooking after delay and closure, expired quote, late fee, invoice
    await event('2026-11-25T19:00:00-08:00', 'order.progress', {order_id: 'order-004', status: 'picked_up'}, 'brightfold-pickup-004');
    await event('2026-11-26T10:00:00-08:00', 'order.delay', {order_id: 'order-004', earliest_return_at: '2026-11-27T18:00:00-08:00', reason: 'provider_delay'}, 'brightfold-delay-004');
    await page.click('#refresh');
    await waitStatus('Updated');
    await page.click('[data-order="order-004"]');
    await page.waitForSelector('text=Return window needs rebooking.');
    await step('W4', 'result', 'delay', 'Infra applies the pickup and delay events; click Refresh and open order-004.', 'Picked up; the Nov 26 return shows "Needs rebooking" with a delay notice and a rebooking button.', 'order-004');
    await button('Choose a new return window');
    await click('[data-slot="return-1127-1800"]');
    await step('W4', 'action', 'rebook-pick', 'Click "Choose a new return window", then the Fri 6–8 PM chip.', 'Windows before the provider estimate are disabled; pickup, items and service are locked after pickup.', 'order-004');
    await button('Review changes');
    await waitStatus('saved');
    await button('Confirm changes');
    await waitStatus('Changes confirmed');
    await step('W4', 'result', 'rebooked', 'Click "Review changes" and "Confirm changes".', 'Replacement return Fri 6–8 PM reserved at the accepted $99.90 (Full bag $75.00, next-day rush $9.95, pickup & delivery $14.95).', 'order-004');
    await event(local(26, '11:00'), 'order.progress', {order_id: 'order-004', status: 'cleaning'}, 'brightfold-cleaning-004');
    await event(local(27, '11:30'), 'order.progress', {order_id: 'order-004', status: 'ready'}, 'brightfold-ready-004');
    await event('2026-11-27T12:00:00-08:00', 'slot.close', {slot_id: 'return-1127-1800', reason: 'provider_closure'}, 'brightfold-close-1127-1800');
    await page.click('#refresh');
    await waitStatus('Updated');
    await page.click('[data-order="order-004"]');
    await page.waitForSelector('text=Return window needs rebooking.');
    await step('W4', 'result', 'closure', 'Infra applies cleaning, ready and the closure of the replacement window; click Refresh.', 'Ready; the replacement return is disrupted again and the order asks for a new window.', 'order-004');
    await button('Choose a new return window');
    await click('[data-slot="return-1127-2000"]');
    await button('Review changes');
    await waitStatus('saved');
    await advance(local(27, '12:31'));
    await button('Confirm changes');
    await page.waitForFunction(() => document.getElementById('status').dataset.kind === 'conflict');
    await step('W4', 'stale', 'clock-stale', 'Pick Fri 8–10 PM and review; Infra advances the clock 16 minutes; click "Confirm changes".', 'The clock change bumped the App revision, so the confirmation is rejected as stale; nothing is saved.', 'order-004');
    await button('Refresh and recheck this quote');
    await waitStatus('Account refreshed');
    await button('Confirm changes');
    await page.waitForFunction(() => document.getElementById('status').dataset.kind === 'error');
    await step('W4', 'invalid', 'expired-quote', 'Click "Refresh and recheck this quote", then "Confirm changes" again.', 'Visible "This quote expired at Fri, Nov 27, 12:15 PM" error with "Get a new quote"; no reservation changes.', 'order-004',
      async () => { const o = await order('order-004'); return {return_reservation: o.reservations.find(r => r.id === o.return_reservation_id).status}; });
    await button('Get a new quote');
    await waitStatus('saved');
    await button('Confirm changes');
    await waitStatus('Changes confirmed');
    await step('W4', 'result', 'final-rebook', 'Click "Get a new quote", then "Confirm changes".', 'Final return Fri 8–10 PM reserved at the accepted $99.90; earlier windows remain in the order history.', 'order-004',
      async () => { const o = await order('order-004'); return {reservations: o.reservations.map(r => r.slot_id + ':' + r.status), total_cents: o.price.total_cents}; });
    await advance(local(27, '16:05'));
    await page.click('#refresh');
    await waitStatus('Updated');
    await page.click('[data-order="order-005"]');
    await page.getByRole('button', {name: /^Cancel order · \$5\.00 fee/}).click();
    await waitStatus('Cancellation quote');
    await step('W3', 'intermediate', 'late-cancel-review', 'Infra advances the clock past order-005\'s 4:00 PM cutoff; click Refresh, open order-005 and "Cancel order · $5.00 fee".', 'Review shows the $5.00 late cancellation fee because the pickup cutoff has passed.', 'order-005');
    await button('Confirm cancellation');
    await waitStatus('Order cancelled');
    await step('W3', 'result', 'late-cancelled', 'Click "Confirm cancellation".', 'order-005 is Cancelled with a $5.00 fee record.', 'order-005',
      async () => { const r = await agent.call('brightfold.orders.get', {order_id: 'order-005'}); assert.equal(r.invoices[0].total_cents, 500); return {fee_record: r.invoices[0].id, total_cents: r.invoices[0].total_cents}; });
    await event(local(27, '19:30'), 'order.progress', {order_id: 'order-004', status: 'dispatched'}, 'brightfold-dispatched-004');
    await event(local(27, '20:15'), 'order.progress', {order_id: 'order-004', status: 'delivered'}, 'brightfold-delivered-004');
    await page.click('#refresh');
    await waitStatus('Updated');
    await page.click('#nav >> text=Notices & invoices');
    await page.click('[data-notice]:has-text("Delivered")');
    await page.waitForSelector('text=Simulated · not a payment');
    await step('W4', 'result', 'invoice', 'Infra dispatches and delivers order-004; click Refresh, Notices & invoices and the Delivered notice.', 'One simulated invoice for $99.90 (Full bag, Next-day rush, Pickup & delivery) marked "Simulated · not a payment", with the full order history.', 'order-004',
      async () => { const r = await agent.call('brightfold.orders.get', {order_id: 'order-004'}); assert.equal(r.invoices.length, 1); assert.equal(r.invoices[0].total_cents, 9990); return {invoices: r.invoices.map(i => i.id + ':' + i.total_cents), simulated: r.invoices[0].simulated}; });

    // Host boundary: business-only routes; forbidden requests sent directly.
    probing = true;
    const csrf = await page.evaluate(async () => (await (await fetch('/session')).json()).csrf);
    for (const [label, init, url] of [
      ['management tool through business route', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'env.reset', arguments: {}})}, '/api/call'],
      ['client-selected role', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'brightfold.account.get', arguments: {}, role: 'infra'})}, '/api/call'],
      ['missing CSRF token', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({name: 'brightfold.account.get', arguments: {}})}, '/api/call'],
      ['state file download', {}, '/state/brightfold.json'], ['fixture download', {}, '/fixtures/minimal.json']]) {
      const status = await page.evaluate(async ([u, i]) => (await fetch(u, i)).status, [url, init]);
      report.host_checks.push({label, url, status});
      assert.ok(status >= 400, label + ' returned ' + status);
    }

    probing = false;
    // The App's icon is served by the Host (pale.web "icon"), and the page links it, so a browser
    // does not request a missing /favicon.ico.
    const icon = await page.evaluate(async () => { const r = await fetch('/favicon.svg'); return {status: r.status, type: r.headers.get('content-type'), linked: document.querySelector('link[rel=icon]')?.getAttribute('href')}; });
    report.host_checks.push({label: 'App icon (pale.web icon)', url: '/favicon.svg', status: icon.status, content_type: icon.type, linked_from_page: icon.linked});
    assert.equal(icon.status, 200);
    assert.equal(icon.linked, '/favicon.svg');

    // ---------------------------------------------------------------- run B: closure exception and denied access
    const B = await open('brightfold-browser-boundary', {data: require('../fixtures/boundary.json'), binding: require('../fixtures/boundary.binding.json'), virtual_now: '2026-11-25T10:00:00-08:00'});
    const bsnap = await B.infra.call('env.snapshot');
    await B.infra.call('env.advance_time', {expected_version: bsnap.version, request_id: 'b-clock', virtual_now: local(25, '17:30')});
    report.independent_writes.push({interface: 'Infra MCP', label: 'boundary run clock to 17:30 (after the 16:00 cutoff)', name: 'env.advance_time'});
    {
      await B.page.click('#refresh');
      await B.page.waitForFunction(() => document.getElementById('status').textContent.includes('Updated'));
      await B.page.click('#nav >> text=My orders');
      await B.page.click('[data-order="order-005"]');
      await B.page.waitForSelector('text=Pickup window needs rebooking.');
      await B.page.evaluate(() => window.scrollTo(0, 0));
      const file = String(report.steps.length + 1).padStart(2, '0') + '-W3-closure-exception.png';
      await B.page.screenshot({path: path.join(dir, file)});
      const o = (await B.agent.call('brightfold.orders.get', {order_id: 'order-005'}));
      assert.equal(o.options.cancellation_fee_cents, 0);
      report.steps.push({file, workflow: 'W3', kind: 'result', run: B.run, action: 'Boundary fixture (Theo, provider-closed pickup); clock 17:30; click Refresh and open order-005.',
        expected: 'After the 4:00 PM cutoff the closed pickup still allows a free cancellation and a time-only rebooking ("Cancel order · free").',
        observed: {status: await B.page.locator('#status').innerText(), text: (await B.page.locator('#content').innerText()).slice(0, 1600)},
        state: {version: (await B.infra.call('env.snapshot')).version}, mcp_check: {tool: 'brightfold.orders.get', options: o.options}});
      await B.page.goto(B.host.url + '/#/orders/order-007');
      await B.page.waitForFunction(() => document.getElementById('status').dataset.kind === 'error');
      const denied = String(report.steps.length + 1).padStart(2, '0') + '-W3-denied.png';
      await B.page.evaluate(() => window.scrollTo(0, 0));
      await B.page.screenshot({path: path.join(dir, denied)});
      const direct = await B.agent.call('brightfold.orders.get', {order_id: 'order-007'});
      report.steps.push({file: denied, workflow: 'W3', kind: 'denied', run: B.run, action: 'Open the deep link #/orders/order-007 (a neighbouring household\'s order in the same seed).',
        expected: 'Visible "No order with that reference is available to this customer."; the same denial through MCP, which names the ID it was given.',
        observed: {status: await B.page.locator('#status').innerText()}, state: {version: (await B.infra.call('env.snapshot')).version},
        mcp_check: {tool: 'brightfold.orders.get', status: direct.status, message: direct.message}});
      assert.equal(direct.status, 'permission_denied');
    }

    // ---------------------------------------------------------------- run C: the delivered 2025–2026 history
    // The long lists on the delivered data (review comment 7395360625, item 2): notices and past
    // orders are paged and grouped by date, and their rows name orders by service and pickup day.
    const C = await open('brightfold-browser-evaluation', {data: require('../data/evaluation.json'), binding: require('../data/evaluation.binding.json'), virtual_now: EVALUATION_CLOCK},
      'data/evaluation.json (env.load_seed, clock ' + EVALUATION_CLOCK + ')');
    {
      const listFacts = () => C.page.evaluate(() => {
        const list = document.querySelector('#content .bf-list');
        const pager = document.querySelector('[data-pager]');
        return {route: location.hash, page_height_px: document.documentElement.scrollHeight, screens: +(document.documentElement.scrollHeight / innerHeight).toFixed(1),
          rows: list.querySelectorAll('[data-notice], [data-order]').length, notice_ids: [...list.querySelectorAll('[data-notice]')].map(n => n.dataset.notice), order_ids_in_list: (list.innerText.match(/order-\d+/g) || []).length,
          headings: [...list.querySelectorAll('.bf-group, .bf-day-head')].map(h => h.textContent),
          pager: pager ? {text: pager.innerText.replace(/\s+/g, ' ').trim(), page: +pager.dataset.page, pages: +pager.dataset.pages} : null};
      });
      const cStep = async (workflow, kind, name, action, expected, verify) => {
        const file = String(report.steps.length + 1).padStart(2, '0') + '-' + workflow + '-' + name + '.png';
        await C.page.evaluate(() => window.scrollTo(0, 0));
        await C.page.screenshot({path: path.join(dir, file)});
        const facts = await listFacts();
        report.steps.push({file, workflow, kind, run: C.run, action, expected, observed: {...facts, status: await C.page.locator('#status').innerText()},
          state: {version: (await C.infra.call('env.snapshot')).version}, mcp_check: await verify(facts)});
        return facts;
      };
      const notices = (await C.agent.call('brightfold.notices.list')).notices;
      const ordersAll = (await C.agent.call('brightfold.orders.list')).orders;
      await C.page.click('#nav >> text=Notices & invoices');
      await C.page.waitForSelector('[data-pager="notices"]');
      await cStep('W4', 'scale', 'notices-delivered-data', 'Load data/evaluation.json under its own clock; click "Notices & invoices".',
        'Newest 12 of ' + notices.length + ' notices under day headings, each row naming its order by service and pickup day; Newer / Older paging; the page stays a few screens long.',
        async facts => { assert.equal(facts.rows, 12); assert.equal(facts.order_ids_in_list, 0); assert.equal(facts.pager.pages, Math.ceil(notices.length / 12)); assert.ok(facts.screens <= 6, 'notices page is ' + facts.screens + ' screens');
          assert.ok(facts.pager.text.includes('of ' + notices.length)); return {tool: 'brightfold.notices.list', notices: notices.length, pages: facts.pager.pages}; });
      await C.page.click('[data-pager] [data-page-go="older"]');
      await C.page.waitForFunction(() => document.querySelector('[data-pager]')?.dataset.page === '2');
      await cStep('W4', 'scale', 'notices-page-2', 'Click "Older".', 'Notices 13–24 of ' + notices.length + '; the route records page 2, so reload and Back return to the same page.',
        async facts => { const expected = notices.slice(-24, -12).map(n => n.id).reverse(); assert.ok(/page=2/.test(facts.route)); assert.deepEqual(facts.notice_ids, expected);
          return {tool: 'brightfold.notices.list', page_2_is_notices_13_to_24_newest_first: true, first: expected[0], last: expected.at(-1)}; });
      await C.page.reload();
      await C.page.waitForFunction(() => document.querySelector('[data-pager]')?.dataset.page === '2');
      await C.page.goBack();
      await C.page.waitForFunction(() => document.querySelector('[data-pager]')?.dataset.page === '1');
      report.route_checks.push({label: 'Notices page 2 survives reload; Back returns to page 1', expected: {after_reload: 2, after_back: 1}, observed: {after_reload: 2, after_back: 1, route: await C.page.evaluate(() => location.hash)}});
      await C.page.click('#nav >> text=My orders');
      await C.page.waitForSelector('[data-pager="orders"]');
      const past = ordersAll.filter(o => o.status === 'delivered' || o.status === 'cancelled').length;
      await cStep('W3', 'scale', 'orders-delivered-data', 'Click "My orders".',
        'Open orders first, then the newest 8 of ' + past + ' past orders under month headings, each card named by service, items and pickup day; Newer / Older paging.',
        async facts => { assert.equal(facts.order_ids_in_list, 0); assert.ok(facts.screens <= 6, 'orders page is ' + facts.screens + ' screens'); assert.ok(facts.headings.includes('Past orders · ' + past));
          assert.equal(facts.pager.pages, Math.ceil(past / 8)); return {tool: 'brightfold.orders.list', orders: ordersAll.length, past, open: ordersAll.length - past}; });
      // Comment 7512452304, item 2: dates of an earlier year carry the year everywhere, including when() stamps.
      const old = ordersAll.find(o => o.status === 'delivered' && o.created_at.startsWith('2025'));
      const shownBefore = await C.page.evaluate(() => document.querySelector('.bf-orderhead .bf-hint')?.textContent || '');
      await C.page.evaluate(id => { location.hash = '#/orders/' + id; }, old.id);
      await C.page.waitForFunction(prev => { const h = document.querySelector('.bf-orderhead .bf-hint'); return h && h.textContent !== prev; }, shownBefore);
      const orderView = await C.page.evaluate(() => ({booked: document.querySelector('.bf-orderhead .bf-hint').textContent,
        timeline: [...document.querySelectorAll('.bf-timeline time')].map(t => t.textContent)}));
      await C.page.evaluate(id => { location.hash = '#/notices/' + id; }, old.id);
      await C.page.waitForFunction(() => [...document.querySelectorAll('.bf-invoice .bf-hint')].some(h => h.textContent.startsWith('Issued')));
      const issued = await C.page.evaluate(() => [...document.querySelectorAll('.bf-invoice .bf-hint')].map(h => h.textContent).find(t => t.startsWith('Issued')));
      await C.page.evaluate(() => window.scrollTo(0, 0));
      const yearFacts = {booked_has_year: /, 2025/.test(orderView.booked), timeline_all_have_year: orderView.timeline.every(t => /, 2025/.test(t)), issued_has_year: /, 2025/.test(issued || '')};
      await C.page.screenshot({path: path.join(dir, 'ui-6-year-2025.png')});
      report.ui_checks.push({label: 'A 2025 order on the delivered data shows the year in "Booked", every timeline stamp and the invoice "Issued" line', file: 'ui-6-year-2025.png',
        expected: {booked_has_year: true, timeline_all_have_year: true, issued_has_year: true}, observed: {...yearFacts, booked: orderView.booked, timeline_first: orderView.timeline[0], issued}});
      assert.deepEqual(yearFacts, {booked_has_year: true, timeline_all_have_year: true, issued_has_year: true});
    }
    // The page names orders by service and pickup day and windows by date: no internal order,
    // quote, invoice or window ID and no raw timestamp in any step's visible text or banner.
    const internal = /\b(?:order|quote|invoice)-\d+\b|\b(?:pickup|return)-\d{4}(?:\d{4})?-\d{4}\b|\d{4}-\d\d-\d\dT\d\d:\d\d/g;
    report.visible_text_check = {pattern: internal.source, hits: report.steps.map(s => ({file: s.file,
      found: [...((s.observed.text || '') + '\n' + (s.observed.status || '')).matchAll(internal)].map(m => m[0])})).filter(x => x.found.length)};
    assert.deepEqual(report.visible_text_check.hits, [], 'internal IDs or raw timestamps on the page');
    assert.deepEqual(report.browser_errors, []);
    report.passed = true;
  } finally {
    if (browser) await browser.close();
    await Promise.allSettled([...peers.map(p => p.close()), ...hosts.map(h => h.close())]);
    fs.rmSync(state, {recursive: true, force: true});
    report.files = fs.readdirSync(dir).filter(f => f.endsWith('.png')).sort().map(f => ({file: f, sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex')}));
    fs.writeFileSync(path.join(dir, 'sequence.json'), JSON.stringify(report, null, 2) + '\n');
  }
  console.log('BrightFold browser walkthrough: ' + report.steps.length + ' steps, ' + report.gui_writes.length + ' GUI writes, ' + report.host_checks.length + ' direct host checks → ' + dir);
}

main().catch(error => { console.error(error); process.exitCode = 1; });
