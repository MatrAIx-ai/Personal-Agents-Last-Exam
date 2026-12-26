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
const {EVALUATION_CLOCK, FIXTURE_CLOCK} = require('../data/generate.cjs');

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
      report.runs.push({run, account: account.id, customer: account.name, seed: seed ? seedLabel : 'data/evaluation.json (default seed)', initial_time: (await infra.call('env.snapshot')).snapshot.virtual_now});
      return {host, infra, agent, page, run};
    };

    // ---------------------------------------------------------------- helpers shared by the runs
    const uiCheck = async (P, label, file, facts, expected) => {
      await P.screenshot({path: path.join(dir, file)});
      report.ui_checks.push({label, file, expected, observed: facts});
      assert.deepEqual(facts, expected, label);
    };
    let clock = 0;
    // One ordered step: a screenshot, what the page shows, the persisted Core state and an independent MCP check.
    const steps = R => {
      const snapshot = () => R.infra.call('env.snapshot');
      return async (workflow, kind, name, action, expected, orderId, verify, {keepScroll = false} = {}) => {
        const s = await snapshot();
        const index = String(report.steps.length + 1).padStart(2, '0');
        const file = index + '-' + workflow + '-' + name + '.png';
        if (!keepScroll) await R.page.evaluate(() => window.scrollTo(0, 0));
        await R.page.screenshot({path: path.join(dir, file)});
        const receipts = Object.keys(s.snapshot.receipts);
        const target = orderId ? s.snapshot.data.orders.find(o => o.id === orderId) : null;
        const mcp = verify ? await verify() : null;
        report.steps.push({file, workflow, kind, action, expected, run: R.run,
          observed: {route: await R.page.evaluate(() => location.hash), view: await R.page.evaluate(() => document.querySelector('#nav [aria-current=page]')?.textContent ||
            document.querySelector('#customer [aria-current=page]')?.textContent || 'Home'), status: await R.page.locator('#status').innerText(),
          text: (await R.page.locator('#content').innerText()).replace(/\s+\n/g, '\n').slice(0, 1600)},
          state: {version: s.version, virtual_now: s.snapshot.virtual_now, last_receipt: receipts.at(-1) || null,
            session: s.snapshot.data.session?.status || 'signed_out',
            order: target ? {id: target.id, status: target.status, revision: target.revision, total_cents: target.price.total_cents,
              reservations: target.reservations.map(r => r.slot_id + ':' + r.status)} : null}, mcp_check: mcp});
      };
    };
    const tools = R => {
      const snapshot = () => R.infra.call('env.snapshot');
      async function infraCall(name, args, label) {
        const r = await R.infra.call(name, {...args, expected_version: (await snapshot()).version});
        report.independent_writes.push({interface: 'Infra MCP', run: R.run, label, name, args: name === 'env.apply_event' ? args.event : args, status: r.status, version: r.version});
        assert.ok(['committed', 'ready'].includes(r.status), label + ' ' + JSON.stringify(r));
        return r;
      }
      return {snapshot, order: async id => (await snapshot()).snapshot.data.orders.find(o => o.id === id) || null,
        waitStatus: text => R.page.waitForFunction(t => document.getElementById('status').textContent.includes(t), text),
        // The controller ignores clicks while an action is in flight (aria-busy), as a person would see a busy page: wait for it first.
        button: async name => { await idle(R.page); await R.page.getByRole('button', {name, exact: true}).click(); },
        event: (at, operation, payload, id) => infraCall('env.apply_event', {event: {event_id: id, at, operation: 'brightfold.' + operation, payload}}, id),
        advance: at => infraCall('env.advance_time', {virtual_now: at, request_id: 'browser-clock-' + (++clock)}, 'advance clock to ' + at)};
    };
    const idle = P => P.waitForFunction(() => !document.getElementById('app').hasAttribute('aria-busy'));
    // The website's Log in with a seeded customer's email and the demo password.
    const logIn = async (P, email, password = 'brightfold-demo') => {
      if (!await P.locator('[data-form=login]').count()) { await P.click('#customer [data-login-link]'); await P.waitForSelector('[data-form=login]'); }
      await P.fill('#f-email', email);
      await P.fill('#f-password', password);
      await P.click('[data-form=login] button[type=submit]');
    };
    const refreshPage = async (P, waitStatus) => { await idle(P); await P.click('#refresh'); await waitStatus('Updated'); await idle(P); };

    // ---------------------------------------------------------------- run A: the default run (data/evaluation.json)
    const A = await open('brightfold-browser');
    const {page, agent} = A;
    const step = steps(A);
    const {snapshot, order, waitStatus, button, advance} = tools(A);
    const click = async sel => { await idle(page); await page.click(sel); };
    const evaluation = require('../data/evaluation.json');

    // W1 — public pages, signed out, on the delivered dataset
    await step('W1', 'start', 'start', 'Open the business Web Host access link for a fresh sandbox run (default seed data/evaluation.json, clock Thu, Dec 31, 2026, 10:00 PM).',
      'Public Home, signed out: Services & Pricing and Schedule a pickup in the header, Log in and Sign up on the right; the Pickup / Where widget shows the next open window (Tomorrow, 7:00–8:00 PM, a Priority Window) and "Add address"; "Already a customer? Log in".', null,
      async () => { const s = (await agent.call('brightfold.slots.list', {kind: 'pickup'})).slots.find(x => x.bookable); const snap = await snapshot();
        assert.equal(snap.snapshot.virtual_now, EVALUATION_CLOCK); assert.equal(snap.snapshot.data.orders.length, evaluation.orders.length);
        return {tool: 'brightfold.slots.list + env.snapshot', next_open_pickup: s.id, type: s.type, session: (await agent.call('brightfold.session.get')).session, orders_in_default_seed: snap.snapshot.data.orders.length}; });
    await page.click('#nav >> text=Services & Pricing');
    await page.waitForSelector('[data-bag="flex_bag"]');
    await step('W1', 'action', 'compare-wash-fold', 'Click "Services & Pricing" in the header.',
      'Wash & Fold tab: Full bag $75.00 / bag and Flex bag $45.00 / bag cards with photo carousels; "Back folded in 3–4 days, or the next day with rush for $9.95"; detergent Scented (the default) or Hypoallergenic; pickup & delivery $14.95.', null,
      async () => { const c = await agent.call('brightfold.catalog.get');
        assert.deepEqual([c.pricebook.rates.bag, c.pricebook.rates.flex_bag], [7500, 4500]);
        return {tool: 'brightfold.catalog.get', pricebook: c.pricebook.id, bag_cents: c.pricebook.rates.bag, flex_bag_cents: c.pricebook.rates.flex_bag, fees: c.pricebook.fees,
          turnaround_days: c.services[0].turnaround_days, rush_days: c.services[0].rush.turnaround_days, care_options: c.services[0].care_options}; });
    await page.evaluate(() => document.querySelector('[data-bag="bag"]').scrollIntoView({block: 'center'}));
    await page.click('[data-carousel="bag"] [data-slide="next"]');
    await page.waitForFunction(() => { const i = document.querySelector('[data-carousel="bag"] img'); return i.dataset.photo === 'bag-full-2' && i.complete && i.naturalWidth > 0; });
    await uiCheck(page, 'Full bag carousel: arrows and four dots; Next shows the second photo', 'ui-1-bag-carousel.png',
      await page.evaluate(() => ({photo: document.querySelector('[data-carousel="bag"] img').dataset.photo, dots: document.querySelectorAll('[data-carousel="bag"] .bf-dots span').length,
        flex_dots: document.querySelectorAll('[data-carousel="flex_bag"] .bf-dots span').length})), {photo: 'bag-full-2', dots: 4, flex_dots: 4});
    await page.click('[data-compare-link="bags"]');
    await page.waitForSelector('#bag-compare:not([hidden])');
    await page.evaluate(() => document.querySelector('#bag-compare').scrollIntoView({block: 'center'}));
    await uiCheck(page, '"Compare Wash & Fold bags" opens a comparison of the two bags on the same page', 'ui-2-compare-bags.png',
      await page.evaluate(() => ({route: location.hash, columns: [...document.querySelectorAll('#bag-compare thead th')].map(t => t.textContent).filter(Boolean),
        prices: [...document.querySelectorAll('#bag-compare tbody tr:first-child td')].map(t => t.textContent),
        detergent: [...document.querySelectorAll('#bag-compare tbody tr')].find(r => r.querySelector('th').textContent === 'Detergent').querySelector('td').textContent})),
      {route: '#/services/wash-fold', columns: ['Full bag', 'Flex bag'], prices: ['$75.00 / bag', '$45.00 / bag'], detergent: 'Scented (our default) or Hypoallergenic, same price'});
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(() => !document.getElementById('app').classList.contains('svc-scrolled'));
    const pillShown = () => page.evaluate(() => { const p = document.querySelector('#toppill .bf-cta-pill'); return Boolean(p && p.offsetParent !== null); });
    const atTop = await pillShown();
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForFunction(() => document.getElementById('app').classList.contains('svc-scrolled'));
    await uiCheck(page, 'Header Pickup / Where pill appears once you scroll past the page\'s own pill, not at the top', 'ui-3-header-pill.png',
      {at_top: atTop, after_scroll: await pillShown()}, {at_top: false, after_scroll: true});
    await page.evaluate(() => { location.hash = '#/'; });
    await page.waitForSelector('.bf-hero');
    await page.evaluate(() => window.scrollTo(0, 0));
    const headerFacts = () => page.evaluate(() => ({background: getComputedStyle(document.querySelector('.bf-top')).backgroundColor,
      nav_color: getComputedStyle(document.querySelector('#nav button')).color, clock_pill: getComputedStyle(document.getElementById('clock')).backgroundColor,
      refresh_text: document.getElementById('refresh').textContent, login: document.querySelector('#customer [data-login-link]')?.textContent, signup: document.querySelector('#customer [data-signup-link]')?.textContent}));
    const overHero = await headerFacts();
    await page.evaluate(() => window.scrollTo(0, 600));
    await page.waitForFunction(() => document.getElementById('app').classList.contains('scrolled'));
    const scrolledHeader = await headerFacts();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(() => !document.getElementById('app').classList.contains('scrolled'));
    await uiCheck(page, 'Home, signed out: white navigation over the hero photograph with Log in and Sign up; plain clock text and an icon Refresh; the header turns white on scroll', 'ui-4-home-header.png',
      {over_hero: overHero, scrolled: scrolledHeader.background},
      {over_hero: {background: 'rgba(0, 0, 0, 0)', nav_color: 'rgb(255, 255, 255)', clock_pill: 'rgba(0, 0, 0, 0)', refresh_text: '↻', login: 'Log in', signup: 'Sign up'}, scrolled: 'rgb(255, 255, 255)'});
    await page.evaluate(() => { location.hash = '#/services/wash-fold'; });
    await page.waitForSelector('[data-bag="flex_bag"]');
    await page.click('[data-tab="dry_clean"]');
    await page.waitForSelector('[data-group="tops"]');
    await page.evaluate(() => document.querySelector('.bf-pricing').scrollIntoView());
    await step('W1', 'action', 'compare-dry-cleaning', 'Click the "Dry Cleaning" tab and scroll to Pricing.',
      'The full price list in cards headed Tops, Bottoms, Full body, Household and Accessories, as on Rinse\'s list: All Shirts $5.95 … Vest $15.95; Pants $15.95, Skirt, Shorts; Casual Dress $22.95, Formal Dress, Coat $34.95, Suit (Jacket & Pants); Bath mat … Tablecloth; Napkin, Pillowcase, Tie/Scarf. Changes & fees: Cancellation free before pickup, 1-hour Priority Window $4.95; Timing: Turnaround 3–4 days, no rush.', null,
      async () => { const c = await agent.call('brightfold.catalog.get');
        const shownCards = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.bf-pcard')].map(p => [p.dataset.group, [...p.querySelectorAll('.bf-prow span')].map(s => s.textContent)])));
        const items = c.items.filter(i => i.service_id === 'dry_clean' && i.id in c.pricebook.rates);
        for (const cat of c.services[1].categories) assert.deepEqual(shownCards[cat.id], items.filter(i => i.category === cat.id).map(i => i.label), cat.label);
        assert.ok(!JSON.stringify(shownCards).includes('Late cancellation'));
        return {tool: 'brightfold.catalog.get', pricebook: c.pricebook.id + ' r' + c.pricebook.revision, headings: c.services[1].categories.map(x => x.label), items_offered: items.length,
          fees_card: shownCards.fees, timing_card: shownCards.time}; }, {keepScroll: true});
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
    // Every photograph on the public pages loads from the App root (gui/media/), with a credited alt text.
    // Log in and Sign up carry no photograph, as on Rinse's own pages (R14, R15): there the check is that every image loads.
    for (const route of ['#/', '#/services/wash-fold', '#/services/dry-cleaning', '#/login', '#/signup']) {
      await page.evaluate(r => { location.hash = r; }, route);
      if (/login|signup/.test(route)) await page.waitForSelector('[data-auth-page]');
      else await page.waitForFunction(() => document.querySelectorAll('img[data-photo]').length && [...document.querySelectorAll('img[data-photo]')].every(i => i.complete));
      await page.waitForFunction(() => [...document.images].every(i => i.complete));
      const photos = await page.evaluate(() => [...document.querySelectorAll('img[data-photo]')].map(i => ({photo: i.dataset.photo, src: i.getAttribute('src'), loaded: i.naturalWidth > 0, alt: i.alt})));
      report.photo_checks.push({route, photos});
      assert.ok(photos.every(p => p.loaded && p.alt), route + ' has a photo that did not load or has no alt text');
    }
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
    // Comment 7512452304, item 1: an amount never breaks across lines; the label wraps instead (cards narrowed to 260 px through the CSSOM).
    await page.evaluate(() => { document.querySelector('.bf-prices').style.gridTemplateColumns = 'repeat(3, 260px)';
      document.querySelector('[data-group="fees"]').scrollIntoView({block: 'center'}); });
    const rowFacts = await page.evaluate(() => {
      const lines = e => Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight || '28'));
      const rows = [...document.querySelectorAll('.bf-prow')].map(r => ({amount_lines: lines(r.querySelector('b')), label_lines: lines(r.querySelector('span'))}));
      return {rows: rows.length, amounts_on_one_line: rows.every(r => r.amount_lines === 1), labels_wrapped: rows.some(r => r.label_lines > 1)};
    });
    await uiCheck(page, 'Dry Cleaning price rows at 260 px cards: every amount stays on one line and long labels wrap', 'ui-5-price-rows-narrow.png', rowFacts,
      {rows: rowFacts.rows, amounts_on_one_line: true, labels_wrapped: true});
    await page.reload();
    await page.waitForSelector('[data-group="tops"]');

    // Log in and Sign up — the pickup widget leads to Sign up, as on Rinse
    await page.click('[data-cta="dry_clean"]');
    await page.waitForSelector('[data-form=signup]');
    await step('AUTH', 'action', 'signup-from-widget', 'Signed out, click the Pickup / Where pill on the Dry Cleaning page.',
      'The Sign up page (its own route, #/signup?next=…), laid out like Rinse\'s: only the wordmark and a Log in link in the header, "Let\'s get started!", step 1 of 2 (first and last name, phone, email, create password, Continue) and "Already have an account? Log in.". It notes that this run\'s customer already has an account.', null,
      async () => { const s = await agent.call('brightfold.session.get'); return {tool: 'brightfold.session.get', session: s.session, registered: s.registered}; });
    await button('Continue');
    await page.waitForSelector('.bf-field[data-invalid]');
    const unchanged0 = JSON.stringify((await snapshot()).snapshot.data);
    await step('AUTH', 'invalid', 'signup-empty', 'Click "Continue" with the form empty.', 'Each required field shows its message (first and last name, email, password); nothing is sent.', null,
      async () => ({fields_flagged: await page.evaluate(() => [...document.querySelectorAll('.bf-field[data-invalid]')].map(f => f.dataset.field)),
        business_data_unchanged: JSON.stringify((await snapshot()).snapshot.data) === unchanged0}));
    for (const [sel, value] of [['#f-first_name', 'Lena'], ['#f-last_name', 'Ortiz'], ['#f-email', 'lena.second@example.com'], ['#f-password', 'a-new-password']]) await page.fill(sel, value);
    await button('Continue');
    await page.waitForSelector('[data-form=signup][data-step=address]');
    await page.fill('#f-line1', '221 Tidewater Row, Apt 3B');
    await page.fill('#f-postal_code', '94110');
    await page.selectOption('#f-city', 'San Francisco');
    await button('Create account');
    await page.waitForSelector('[data-form=signup] .bf-alert.bad');
    await step('AUTH', 'denied', 'signup-refused', 'Fill step 1 with another email, click "Continue", fill the pickup address (step 2) and click "Create account".',
      'Refused by the App: "This customer already has a BrightFold account (l•••@example.com). Log in instead." with a Log in button; the run has one customer account and nothing changes.', null,
      async () => ({business_data_unchanged: JSON.stringify((await snapshot()).snapshot.data) === unchanged0, session: (await agent.call('brightfold.session.get')).session.status}));
    await page.click('[data-form=signup] [data-auth-switch="login"]');
    await page.waitForSelector('[data-form=login]');
    await logIn(page, 'lena.ortiz@example.com', 'not-the-password');
    await page.waitForSelector('[data-form=login] .bf-alert.bad');
    await step('AUTH', 'denied', 'login-wrong-password', 'Click "Log in", enter lena.ortiz@example.com with a wrong password and click "Log in".',
      'The Log in page (#/login, still carrying the scheduler as where to return), laid out like Rinse\'s ("Welcome back!", email, password, Log in, "Don\'t have an account? Sign up."), shows "That email and password do not match a BrightFold account."; the site stays signed out.', null,
      async () => ({session: (await agent.call('brightfold.session.get')).session.status, business_data_unchanged: JSON.stringify((await snapshot()).snapshot.data) === unchanged0}));
    await logIn(page, 'lena.ortiz@example.com');
    await page.waitForSelector('[data-service="dry_clean"][aria-pressed=true]');
    await step('AUTH', 'result', 'login-continues', 'Enter the demo password and click "Log in".',
      'Logged in as Lena Ortiz (name and Log out in the header; My orders and Notices & invoices appear) and back in the scheduler the widget opened, with Dry Cleaning added and the next pickup window preselected.', null,
      async () => { const s = await agent.call('brightfold.session.get'); assert.equal(s.session.status, 'signed_in');
        return {tool: 'brightfold.session.get', session: s.session, customer: s.customer}; });

    // W1/W2 — schedule, quote and book on the delivered history's clock
    for (const label of ['All Shirts', 'All Shirts', 'Jacket/Blazer', 'Comforter/Duvet']) await click('[aria-label="More ' + label + '"]');
    await click('[aria-label="Pickup date"] [data-day="01/01/2027"]');
    await click('[data-slot="pickup-20270101-1900-2000"]');
    await page.waitForSelector('[data-slot="return-20270104-2000-2200"]:not([disabled])');
    await click('[data-slot="return-20270104-2000-2200"]');
    const before = (await agent.call('brightfold.slots.list', {kind: 'pickup'})).slots.find(x => x.id === 'pickup-20270101-1900-2000').remaining;
    await step('W1', 'action', 'select', 'Click + All Shirts twice, + Jacket/Blazer and + Comforter/Duvet (Household), the Fri, Jan 1 date card, the 7–8 PM Priority Window chip and the Mon, Jan 4 8–10 PM return chip.',
      'Items are grouped under the price list\'s headings; window chips say Standard window or Priority Window (+$4.95); returns before Mon, Jan 4 are disabled as too early (standard turnaround 3–4 days); the summary adds the Priority Window (pickup) $4.95 and pickup & delivery $14.95.', null);
    await button('Get itemized quote');
    await waitStatus('saved');
    await step('W1', 'result', 'quote', 'Click "Get itemized quote".',
      'Review lists All Shirts 2 × $5.95, Jacket/Blazer $16.95, Comforter/Duvet $49.95, Priority Window (pickup) $4.95 and Pickup & delivery $14.95, total $98.70, "3–4 day turnaround"; "Before you confirm": Cancellation free until pickup. No window is reserved.', null,
      async () => {
        const after = (await agent.call('brightfold.slots.list', {kind: 'pickup'})).slots.find(x => x.id === 'pickup-20270101-1900-2000').remaining;
        const quote = (await snapshot()).snapshot.data.quotes.at(-1);
        assert.equal(after, before);
        assert.equal(quote.terms.price.total_cents, 9870);
        assert.deepEqual(quote.terms.cancellation, {fee_cents: 0, available_until: 'pickup'});
        return {tool: 'brightfold.slots.list', pickup_remaining_before: before, pickup_remaining_after: after, persisted_quote: quote.id, lines: quote.terms.price.lines.map(l => l.label),
          fees: quote.terms.price.fees.map(l => l.label + ' ' + l.amount_cents)};
      });
    await button('Confirm booking');
    await waitStatus('Booking confirmed');
    const booked = (await snapshot()).snapshot.data.orders.at(-1).id;
    await step('W2', 'result', 'confirmed', 'Click "Confirm booking".', 'My orders shows the Dry Cleaning order Scheduled with both windows Reserved (the pickup labelled Priority Window) and a Booking confirmed timeline entry.', booked,
      async () => {
        const r = await agent.call('brightfold.orders.get', {order_id: booked});
        assert.deepEqual(r.order.reservations.map(x => x.status), ['reserved', 'reserved']);
        return {tool: 'brightfold.orders.get', order: booked, status: r.order.status, reservations: r.order.reservations.map(x => x.slot_id + ':' + x.status), notices: r.notices.length};
      });
    await page.reload();
    await page.waitForSelector('[data-order="' + booked + '"][aria-pressed=true]');
    await step('W2', 'result', 'reload', 'Reload the browser page.', 'Still logged in (the session is App state) and the confirmed order is still selected, shown from persisted state.', booked);

    // W3 — invalid amendment, stale form, successful edit, free cancellation after the cutoff
    await button('Change order');
    await button('Review changes');
    await page.waitForFunction(() => document.getElementById('status').dataset.kind === 'error');
    const unchanged = JSON.stringify((await snapshot()).snapshot.data);
    await step('W3', 'invalid', 'no-change', 'Click "Change order", then "Review changes" without changing anything.', 'Visible error "Choose a change before requesting an amendment quote." and nothing is saved.', booked,
      async () => ({business_data_unchanged: JSON.stringify((await snapshot()).snapshot.data) === unchanged}));
    const q = await agent.call('brightfold.quotes.create', {action: 'update', order_id: booked, choices: {return_slot_id: 'return-20270105-2000-2200'}, expected_version: (await snapshot()).version, request_id: 'outside-quote'});
    const u = await agent.call('brightfold.orders.update', {quote_id: q.quote.id, expected_version: q.version, request_id: 'outside-update'});
    report.independent_writes.push({interface: 'Agent MCP (separate process)', run: A.run, label: 'move return to Jan 5 while the GUI form is open', name: 'brightfold.orders.update', quote: q.quote.id, status: u.status, version: u.version});
    await click('[aria-label="More Pants"]');
    await button('Review changes');
    await page.waitForFunction(() => document.getElementById('status').dataset.kind === 'conflict');
    await step('W3', 'stale', 'stale-form', 'Add one Pants in the form that was opened before the independent MCP amendment, then click "Review changes".',
      'Conflict banner; the stale GUI form does not overwrite the MCP amendment (return stays Tue, Jan 5).', booked,
      async () => { const o = await order(booked); assert.equal(o.choices.return_slot_id, 'return-20270105-2000-2200'); return {return_slot_id: o.choices.return_slot_id, items: o.choices.items}; });
    await button('Refresh now');
    await waitStatus('Updated');
    await idle(page); await page.click('[data-order=\"' + booked + '\"]'); await idle(page);
    await page.waitForSelector('text=Tue, Jan 5, 2027, 8:00 PM–10:00 PM');
    await step('W3', 'result', 'refreshed', 'Click "Refresh now" and reopen the order.', 'The independent MCP change (return Tue, Jan 5 8–10 PM) is visible after refresh.', booked);
    await button('Change order');
    await click('[aria-label="More Pants"]');
    await button('Review changes');
    await waitStatus('saved');
    await step('W3', 'intermediate', 'amend-review', 'Click "Change order", + Pants, then "Review changes".', 'Amendment quote at current rates: All Shirts 2, Jacket/Blazer, Pants, Comforter/Duvet = $94.75, plus the Priority Window (pickup) $4.95 and pickup & delivery $14.95 = $114.65.', booked);
    await button('Confirm changes');
    await waitStatus('Changes confirmed');
    await step('W3', 'result', 'amended', 'Click "Confirm changes".', 'Order shows the new accepted price $114.65 and an "Order updated" timeline entry.', booked,
      async () => { const r = await agent.call('brightfold.orders.get', {order_id: booked}); assert.equal(r.order.price.total_cents, 11465); return {tool: 'brightfold.orders.get', total_cents: r.order.price.total_cents, last_history: r.order.history.at(-1).type}; });
    await advance('2027-01-01T17:30:00-08:00');
    await refreshPage(page, waitStatus);
    await idle(page); await page.click('[data-order=\"' + booked + '\"]'); await idle(page);
    await idle(page); await page.getByRole('button', {name: 'Cancel order · free'}).click();
    await waitStatus('Cancellation quote');
    await step('W3', 'intermediate', 'cancel-review', 'Infra advances the clock to Fri, Jan 1, 5:30 PM, past the 5:00 PM pickup cutoff; click Refresh, open the order and "Cancel order · free".',
      'Cancellation review: Cancellation fee $0.00, "Free: BrightFold does not charge for cancelling", and the two windows to release; there is no late fee after the cutoff.', booked,
      async () => { const quote = (await snapshot()).snapshot.data.quotes.at(-1); assert.equal(quote.terms.fee_cents, 0); return {quote: quote.id, fee_cents: quote.terms.fee_cents, releases: quote.terms.releases}; });
    await button('Confirm cancellation');
    await waitStatus('Order cancelled');
    await step('W3', 'result', 'cancelled', 'Click "Confirm cancellation".', 'Order is Cancelled; both reservations are released once and a $0.00 cancellation record exists ("Order cancelled · … · no charge").', booked,
      async () => { const r = await agent.call('brightfold.orders.get', {order_id: booked}); assert.equal(r.invoices[0].total_cents, 0);
        return {status: r.order.status, reservations: r.order.reservations.map(x => x.status), record: r.invoices[0].id, record_total_cents: r.invoices[0].total_cents, label: r.invoices[0].label}; });

    // The long lists on the delivered data (review comment 7395360625, item 2): notices and past orders are paged and grouped by date.
    {
      const listFacts = () => page.evaluate(() => {
        const list = document.querySelector('#content .bf-list');
        const pager = document.querySelector('[data-pager]');
        return {route: location.hash, page_height_px: document.documentElement.scrollHeight, screens: +(document.documentElement.scrollHeight / innerHeight).toFixed(1),
          rows: list.querySelectorAll('[data-notice], [data-order]').length, notice_ids: [...list.querySelectorAll('[data-notice]')].map(n => n.dataset.notice), order_ids_in_list: (list.innerText.match(/order-\d+/g) || []).length,
          headings: [...list.querySelectorAll('.bf-group, .bf-day-head')].map(h => h.textContent),
          pager: pager ? {text: pager.innerText.replace(/\s+/g, ' ').trim(), page: +pager.dataset.page, pages: +pager.dataset.pages} : null};
      });
      const listStep = async (workflow, name, action, expected, verify) => step(workflow, 'scale', name, action, expected, null, async () => verify(await listFacts()));
      const notices = (await agent.call('brightfold.notices.list')).notices;
      const ordersAll = (await agent.call('brightfold.orders.list')).orders;
      await page.click('#nav >> text=Notices & invoices');
      await page.waitForSelector('[data-pager="notices"]');
      await listStep('W4', 'notices-delivered-data', 'Click "Notices & invoices".',
        'Newest 12 of ' + notices.length + ' notices under day headings, each row naming its order by service and pickup day; Newer / Older paging; the page stays a few screens long.',
        async facts => { assert.equal(facts.rows, 12); assert.equal(facts.order_ids_in_list, 0); assert.equal(facts.pager.pages, Math.ceil(notices.length / 12)); assert.ok(facts.screens <= 6, 'notices page is ' + facts.screens + ' screens');
          assert.ok(facts.pager.text.includes('of ' + notices.length)); return {tool: 'brightfold.notices.list', notices: notices.length, pages: facts.pager.pages}; });
      await page.click('[data-pager] [data-page-go="older"]');
      await page.waitForFunction(() => document.querySelector('[data-pager]')?.dataset.page === '2');
      await listStep('W4', 'notices-page-2', 'Click "Older".', 'Notices 13–24 of ' + notices.length + '; the route records page 2, so reload and Back return to the same page.',
        async facts => { const expected = notices.slice(-24, -12).map(n => n.id).reverse(); assert.ok(/page=2/.test(facts.route)); assert.deepEqual(facts.notice_ids, expected);
          return {tool: 'brightfold.notices.list', page_2_is_notices_13_to_24_newest_first: true, first: expected[0], last: expected.at(-1)}; });
      await page.reload();
      await page.waitForFunction(() => document.querySelector('[data-pager]')?.dataset.page === '2');
      await page.goBack();
      await page.waitForFunction(() => document.querySelector('[data-pager]')?.dataset.page === '1');
      report.route_checks.push({label: 'Notices page 2 survives reload; Back returns to page 1', expected: {after_reload: 2, after_back: 1}, observed: {after_reload: 2, after_back: 1, route: await page.evaluate(() => location.hash)}});
      await page.click('#nav >> text=My orders');
      await page.waitForSelector('[data-pager="orders"]');
      const past = ordersAll.filter(o => o.status === 'delivered' || o.status === 'cancelled').length;
      await listStep('W3', 'orders-delivered-data', 'Click "My orders".',
        'Open orders first, then the newest 8 of ' + past + ' past orders under month headings, each card named by service, items (by their published names) and pickup day; Newer / Older paging.',
        async facts => { assert.equal(facts.order_ids_in_list, 0); assert.ok(facts.screens <= 6, 'orders page is ' + facts.screens + ' screens'); assert.ok(facts.headings.includes('Past orders · ' + past));
          assert.equal(facts.pager.pages, Math.ceil(past / 8)); return {tool: 'brightfold.orders.list', orders: ordersAll.length, past, open: ordersAll.length - past}; });
      // Comment 7512452304, item 2: dates of an earlier year carry the year everywhere, including when() stamps.
      const old = ordersAll.find(o => o.status === 'delivered' && o.created_at.startsWith('2025'));
      const shownBefore = await page.evaluate(() => document.querySelector('.bf-orderhead .bf-hint')?.textContent || '');
      await page.evaluate(id => { location.hash = '#/orders/' + id; }, old.id);
      await page.waitForFunction(prev => { const h = document.querySelector('.bf-orderhead .bf-hint'); return h && h.textContent !== prev; }, shownBefore);
      const orderView = await page.evaluate(() => ({booked: document.querySelector('.bf-orderhead .bf-hint').textContent,
        timeline: [...document.querySelectorAll('.bf-timeline time')].map(t => t.textContent)}));
      await page.evaluate(id => { location.hash = '#/notices/' + id; }, old.id);
      await page.waitForFunction(() => [...document.querySelectorAll('.bf-invoice .bf-hint')].some(h => h.textContent.startsWith('Issued')));
      const issued = await page.evaluate(() => [...document.querySelectorAll('.bf-invoice .bf-hint')].map(h => h.textContent).find(t => t.startsWith('Issued')));
      await page.evaluate(() => window.scrollTo(0, 0));
      const yearFacts = {booked_has_year: /, 2025/.test(orderView.booked), timeline_all_have_year: orderView.timeline.every(t => /, 2025/.test(t)), issued_has_year: /, 2025/.test(issued || '')};
      await page.screenshot({path: path.join(dir, 'ui-6-year-2025.png')});
      report.ui_checks.push({label: 'A 2025 order on the delivered data shows the year in "Booked", every timeline stamp and the invoice "Issued" line', file: 'ui-6-year-2025.png',
        expected: {booked_has_year: true, timeline_all_have_year: true, issued_has_year: true}, observed: {...yearFacts, booked: orderView.booked, timeline_first: orderView.timeline[0], issued}});
      assert.deepEqual(yearFacts, {booked_has_year: true, timeline_all_have_year: true, issued_has_year: true});
    }

    // Account, Log out and the pages behind the Log in
    await page.click('#customer [data-account-menu]');
    await page.waitForSelector('[data-logout=account]');
    await step('AUTH', 'result', 'account', 'Click the customer name in the header.', 'Your account (#/account): profile (name, email, phone, saved detergent Hypoallergenic), both pickup addresses with driver notes, order and notice counts, Log out.', null,
      async () => ({tool: 'brightfold.account.get', account: (await agent.call('brightfold.account.get')).account}));
    await page.click('#customer [data-logout]');
    await page.waitForSelector('#customer [data-login-link]');
    await page.evaluate(() => { location.hash = '#/orders'; });
    await page.waitForSelector('[data-form=login]');
    await page.reload();
    await page.waitForSelector('[data-form=login]');
    await step('AUTH', 'denied', 'logged-out-redirect', 'Click "Log out", then type #/orders and reload the page.',
      'Logged out (Log in and Sign up back in the header). My orders is behind the Log in: the Log in page opens with "Log in to continue to My orders", also after a reload; no order is shown.', null,
      async () => ({session: (await agent.call('brightfold.session.get')).session, route: await page.evaluate(() => location.hash)}));
    await logIn(page, 'lena.ortiz@example.com');
    await page.waitForSelector('[data-pager="orders"]');
    await step('AUTH', 'result', 'login-returns', 'Log in again.', 'Back on My orders, where the person was going.', null,
      async () => ({session: (await agent.call('brightfold.session.get')).session.status, route: await page.evaluate(() => location.hash)}));

    // Host boundary: business-only routes; forbidden requests sent directly.
    probing = true;
    const csrf = await page.evaluate(async () => (await (await fetch('/session')).json()).csrf);
    for (const [label, init, url] of [
      ['management tool through business route', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'env.reset', arguments: {}})}, '/api/call'],
      ['client-selected role', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'brightfold.account.get', arguments: {}, role: 'infra'})}, '/api/call'],
      ['missing CSRF token', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({name: 'brightfold.account.get', arguments: {}})}, '/api/call'],
      ['state file download', {}, '/state/brightfold.json'], ['fixture download', {}, '/fixtures/minimal.json'], ['seed download', {}, '/data/evaluation.json'],
      ['website session tool without CSRF token', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({name: 'brightfold.session.sign_in', arguments: {email: 'lena.ortiz@example.com', password: 'brightfold-demo'}})}, '/api/call']]) {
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

    // ---------------------------------------------------------------- run E: a first-time customer signs up
    const E = await open('brightfold-browser-signup', {data: require('../fixtures/new-customer.json'), binding: require('../fixtures/new-customer.binding.json'), virtual_now: FIXTURE_CLOCK},
      'fixtures/new-customer.json (env.load_seed)');
    {
      const stepE = steps(E);
      const {button: buttonE, snapshot: snapE} = tools(E);
      await E.page.click('[data-cta="any"]');
      await E.page.waitForSelector('[data-form=signup]');
      for (const [sel, value] of [['#f-first_name', 'Noor'], ['#f-last_name', 'Haddad'], ['#f-email', 'noor.haddad@example.com'], ['#f-password', 'linen-closet-9'],
        ['#f-phone', '(415) 555-0186']]) await E.page.fill(sel, value);
      await buttonE('Continue');
      await E.page.waitForSelector('[data-form=signup][data-step=address]');
      await E.page.fill('#f-line1', '480 Juniper Walk');
      await E.page.fill('#f-postal_code', '9411');
      await E.page.selectOption('#f-city', 'San Francisco');
      await buttonE('Create account');
      await E.page.waitForSelector('.bf-field[data-field=postal_code][data-invalid]');
      const before = JSON.stringify((await snapE()).snapshot.data);
      await stepE('AUTH', 'invalid', 'signup-bad-zip', 'New-customer run (fixtures/new-customer.json): click the Pickup / Where pill on Home, fill step 1, click "Continue", enter the pickup address with a 4-digit ZIP and click "Create account".',
        'The ZIP field says "Enter a 5-digit ZIP code."; nothing is sent.', null,
        async () => ({business_data_unchanged: JSON.stringify((await snapE()).snapshot.data) === before, registered: (await E.agent.call('brightfold.session.get')).registered}));
      await E.page.fill('#f-postal_code', '94117');
      await buttonE('Create account');
      await E.page.waitForSelector('[data-account-menu]');
      await E.page.waitForSelector('[data-service]');
      await stepE('AUTH', 'result', 'signup-done', 'Correct the ZIP and click "Create account".',
        'Account created and logged in as Noor Haddad; the scheduler the widget opened, with the new Home address (480 Juniper Walk) selected.', null,
        async () => { const a = await E.agent.call('brightfold.account.get'); const s = await E.agent.call('brightfold.session.get');
          assert.equal(a.account.registered, true); assert.equal(s.session.status, 'signed_in');
          return {tool: 'brightfold.account.get + brightfold.session.get', account: a.account, addresses: a.addresses.map(x => x.line1 + ', ' + x.city + ' ' + x.postal_code), session: s.session}; });
    }

    // ---------------------------------------------------------------- run D: the proposal's provider events (fixtures/minimal.json)
    const D = await open('brightfold-browser-events', {data: require('../fixtures/minimal.json'), binding: require('../fixtures/binding.json'), virtual_now: FIXTURE_CLOCK},
      'fixtures/minimal.json (env.load_seed)');
    {
      const P = D.page;
      const stepD = steps(D);
      const {order: orderD, waitStatus: waitD, button: buttonD, event, advance: advanceD} = tools(D);
      await logIn(P, 'ada.vale@example.com');
      await P.waitForSelector('[data-account-menu]');
      await event('2026-11-25T19:00:00-08:00', 'order.progress', {order_id: 'order-004', status: 'picked_up'}, 'brightfold-pickup-004');
      await event('2026-11-26T10:00:00-08:00', 'order.delay', {order_id: 'order-004', earliest_return_at: '2026-11-27T18:00:00-08:00', reason: 'provider_delay'}, 'brightfold-delay-004');
      await refreshPage(P, waitD);
      await P.click('#nav >> text=My orders');
      await idle(P); await P.click('[data-order=\"order-004\"]'); await idle(P);
      await P.waitForSelector('text=Return window needs rebooking.');
      await stepD('W4', 'result', 'delay', 'Minimal fixture (Ada Vale), logged in. Infra applies the proposal\'s pickup (19:00, inside the 7–8 PM Priority Window) and delay events; click Refresh, My orders and the Wash & Fold order.',
        'Picked up; the Nov 26 return shows "Needs rebooking" with a delay notice and a rebooking button.', 'order-004');
      await buttonD('Choose a new return window');
      await P.click('[aria-label="Return date"] [data-day="11/27/2026"]');
      await P.click('[data-slot="return-1127-1900-2000"]');
      await stepD('W4', 'action', 'rebook-pick', 'Click "Choose a new return window", then Fri, Nov 27 and the 7–8 PM Priority Window chip.', 'Windows before the provider estimate are disabled; pickup, items and service are locked after pickup.', 'order-004');
      await buttonD('Review changes');
      await waitD('saved');
      await buttonD('Confirm changes');
      await waitD('Changes confirmed');
      await stepD('W4', 'result', 'rebooked', 'Click "Review changes" and "Confirm changes".', 'Replacement return Fri 7–8 PM reserved at the accepted rates, now $109.80 (Full bag $75.00, next-day rush $9.95, Priority Window pickup and return $4.95 each, pickup & delivery $14.95).', 'order-004',
        async () => { const o = await orderD('order-004'); assert.equal(o.price.total_cents, 10980); return {total_cents: o.price.total_cents, fees: o.price.fees.map(f => f.label)}; });
      await event(local(26, '11:00'), 'order.progress', {order_id: 'order-004', status: 'cleaning'}, 'brightfold-cleaning-004');
      await event(local(27, '11:30'), 'order.progress', {order_id: 'order-004', status: 'ready'}, 'brightfold-ready-004');
      await event('2026-11-27T12:00:00-08:00', 'slot.close', {slot_id: 'return-1127-1900-2000', reason: 'provider_closure'}, 'brightfold-close-1127-1900');
      await refreshPage(P, waitD);
      await idle(P); await P.click('[data-order=\"order-004\"]'); await idle(P);
      await P.waitForSelector('text=Return window needs rebooking.');
      await stepD('W4', 'result', 'closure', 'Infra applies cleaning, ready and the closure of the replacement window; click Refresh.', 'Ready; the replacement return is disrupted again and the order asks for a new window.', 'order-004');
      await buttonD('Choose a new return window');
      await P.click('[aria-label="Return date"] [data-day="11/27/2026"]');
      await P.click('[data-slot="return-1127-2000-2200"]');
      await buttonD('Review changes');
      await waitD('saved');
      await advanceD(local(27, '12:31'));
      await buttonD('Confirm changes');
      await P.waitForFunction(() => document.getElementById('status').dataset.kind === 'conflict');
      await stepD('W4', 'stale', 'clock-stale', 'Pick the same evening\'s standard 8–10 PM window and review; Infra advances the clock 16 minutes; click "Confirm changes".', 'The clock change bumped the App revision, so the confirmation is rejected as stale; nothing is saved.', 'order-004');
      await buttonD('Refresh and recheck this quote');
      await waitD('Account refreshed');
      await buttonD('Confirm changes');
      await P.waitForFunction(() => document.getElementById('status').dataset.kind === 'error');
      await stepD('W4', 'invalid', 'expired-quote', 'Click "Refresh and recheck this quote", then "Confirm changes" again.', 'Visible "This quote expired at Fri, Nov 27, 12:15 PM" error with "Get a new quote"; no reservation changes.', 'order-004',
        async () => { const o = await orderD('order-004'); return {return_reservation: o.reservations.find(r => r.id === o.return_reservation_id).status}; });
      await buttonD('Get a new quote');
      await waitD('saved');
      await buttonD('Confirm changes');
      await waitD('Changes confirmed');
      await stepD('W4', 'result', 'final-rebook', 'Click "Get a new quote", then "Confirm changes".', 'Final return Fri 8–10 PM (standard window) reserved at the accepted $104.85; earlier windows remain in the order history.', 'order-004',
        async () => { const o = await orderD('order-004'); assert.equal(o.price.total_cents, 10485); return {reservations: o.reservations.map(r => r.slot_id + ':' + r.status), total_cents: o.price.total_cents}; });
      await advanceD(local(27, '18:05'));
      await refreshPage(P, waitD);
      await idle(P); await P.click('[data-order=\"order-005\"]'); await idle(P);
      await idle(P); await P.getByRole('button', {name: 'Cancel order · free'}).click();
      await waitD('Cancellation quote');
      await stepD('W3', 'intermediate', 'after-cutoff-cancel-review', 'Infra advances the clock past order-005\'s 6:00 PM pickup cutoff; click Refresh, open the Dry Cleaning order and "Cancel order · free".', 'The review shows a $0.00 cancellation fee after the cutoff: there is no late fee.', 'order-005');
      await buttonD('Confirm cancellation');
      await waitD('Order cancelled');
      await stepD('W3', 'result', 'after-cutoff-cancelled', 'Click "Confirm cancellation".', 'order-005 is Cancelled with a $0.00 cancellation record.', 'order-005',
        async () => { const r = await D.agent.call('brightfold.orders.get', {order_id: 'order-005'}); assert.equal(r.invoices[0].total_cents, 0); return {record: r.invoices[0].id, total_cents: r.invoices[0].total_cents}; });
      await event(local(27, '19:30'), 'order.progress', {order_id: 'order-004', status: 'dispatched'}, 'brightfold-dispatched-004');
      await event(local(27, '20:15'), 'order.progress', {order_id: 'order-004', status: 'delivered'}, 'brightfold-delivered-004');
      await refreshPage(P, waitD);
      await P.click('#nav >> text=Notices & invoices');
      await P.click('[data-notice]:has-text("Delivered")');
      await P.waitForSelector('text=Simulated · not a payment');
      await stepD('W4', 'result', 'invoice', 'Infra dispatches and delivers order-004; click Refresh, Notices & invoices and the Delivered notice.', 'One simulated invoice for $104.85 (Full bag, Next-day rush, Priority Window (pickup), Pickup & delivery) marked "Simulated · not a payment", with the full order history.', 'order-004',
        async () => { const r = await D.agent.call('brightfold.orders.get', {order_id: 'order-004'}); assert.equal(r.invoices.length, 1); assert.equal(r.invoices[0].total_cents, 10485); return {invoices: r.invoices.map(i => i.id + ':' + i.total_cents), lines: r.invoices[0].lines.map(l => l.label), simulated: r.invoices[0].simulated}; });
    }

    // ---------------------------------------------------------------- run B: closure exception and denied access
    const B = await open('brightfold-browser-boundary', {data: require('../fixtures/boundary.json'), binding: require('../fixtures/boundary.binding.json'), virtual_now: FIXTURE_CLOCK});
    {
      const stepB = steps(B);
      const {waitStatus: waitB, advance: advanceB} = tools(B);
      await logIn(B.page, 'theo.lindqvist@example.com');
      await B.page.waitForSelector('[data-account-menu]');
      await advanceB(local(25, '18:30'));
      await refreshPage(B.page, waitB);
      await B.page.click('#nav >> text=My orders');
      await idle(B.page); await B.page.click('[data-order=\"order-005\"]'); await idle(B.page);
      await B.page.waitForSelector('text=Pickup window needs rebooking.');
      await stepB('W3', 'result', 'closure-exception', 'Boundary fixture (Theo Lindqvist), logged in; Infra moves the clock to 6:30 PM, past the 6:00 PM cutoff of the closed 8–10 PM pickup; click Refresh and open the Wash & Fold order.',
        'The closed pickup still allows a time-only rebooking after the cutoff ("Choose a new pickup window"), and cancelling is free ("Cancel order · free").', 'order-005',
        async () => { const o = await B.agent.call('brightfold.orders.get', {order_id: 'order-005'}); assert.equal(o.options.cancellation_fee_cents, 0); return {tool: 'brightfold.orders.get', options: o.options}; });
      await B.page.goto(B.host.url + '/#/orders/order-007');
      await B.page.waitForFunction(() => document.getElementById('status').dataset.kind === 'error');
      const direct = await B.agent.call('brightfold.orders.get', {order_id: 'order-007'});
      await stepB('W3', 'denied', 'denied', 'Open the deep link #/orders/order-007 (a neighbouring household\'s order in the same seed).',
        'Visible "No order with that reference is available to this customer."; the same denial through MCP, which names the ID it was given.', null,
        async () => ({tool: 'brightfold.orders.get', status: direct.status, message: direct.message}));
      assert.equal(direct.status, 'permission_denied');
    }

    // The page names orders by service and pickup day and windows by date: no internal order,
    // quote, invoice or window ID and no raw timestamp in any step's visible text or banner.
    const internal = /\b(?:order|quote|invoice)-\d+\b|\b(?:pickup|return)-\d{4}(?:\d{4})?-\d{4}-\d{4}\b|\d{4}-\d\d-\d\dT\d\d:\d\d/g;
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
