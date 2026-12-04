'use strict';
// Browser checks for the three v1 Web views, in a real Chromium-family browser.
//
// The public Web Host serves this package's page; the script opens it, works
// the controls with mouse clicks and the keyboard, and after every step reads
// the same run through two separate MCP connections that the page does not
// use: an Agent client (the business tools) and an Infra client (the stored
// records and their version). A step passes only when the page and the stored
// records agree.
//
// Every frame is also read the way a customer reads it: the visible text must
// show no record ID, no stored instant, no amount in cents, no tool name and no
// rule code, and the page must not be wider than the screen. One sequence runs
// on a phone-sized screen.
//
//   node tests/browser.walkthrough.cjs            run the checks; frames go to a temporary directory
//   node tests/browser.walkthrough.cjs --check    also require evidence/gui/sequences.json to match this run
//   node tests/browser.walkthrough.cjs --write    rewrite evidence/gui/ (frames, sequences.json, README.md)
//
// Needs the public checkout (or PALE_RUNTIME_ROOT) and an installed Chrome,
// Chromium or Edge (or ARS_BROWSER); see tests/support-browser.cjs. Nothing is
// installed or downloaded. Run state goes to a temporary directory, or to a new
// subdirectory of ARS_STATE_DIR when that is set.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {launch} = require('./support-browser.cjs');

const pkg = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = pkg; ; dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) return path.join(dir, 'runtime');
    if (path.dirname(dir) === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
  }
}
const runtime = runtimeRoot();
const {Client} = require(path.join(runtime, 'client.cjs'));
const {start} = require(path.join(runtime, 'web/server.cjs'));
const registry = path.join(pkg, 'registry.local.json');
const WRITE = process.argv.includes('--write'), CHECK = process.argv.includes('--check');
const committed = path.join(pkg, 'evidence/gui');
if (WRITE) fs.mkdirSync(committed, {recursive: true});
const out = WRITE ? committed : fs.mkdtempSync(path.join(os.tmpdir(), 'ars-browser-frames-'));
const keepState = Boolean(process.env.ARS_STATE_DIR);
const stateParent = keepState ? path.resolve(process.env.ARS_STATE_DIR) : os.tmpdir();
fs.mkdirSync(stateParent, {recursive: true});
const stateDir = fs.mkdtempSync(path.join(stateParent, keepState ? 'browser-' : 'ars-browser-state-'));
const T = name => APP + '.' + name;
const read = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const SEED = read('fixtures/minimal.json'), CLOCK = read('fixtures/clock.json').initial_time;
const ZONE = SEED.shop.timezone;
// The browser's own time zone is set far from the shop's, so a time shown as the browser's local time would be wrong by half a day.
const BROWSER_ZONE = 'Asia/Shanghai';
const words = require('../src/words.cjs');
const usd = cents => words.usd(SEED, cents);
const when = stamp => words.when(SEED, stamp);
const event = (event_id, at, operation, payload) => ({event_id, at, operation: T(operation), payload});
const CHECK_IN = read('examples/scenario.json');   // the proposal's evt-0001: it names only veh-02
const SCENARIOS = read('data/scenarios/index.json').scenarios, EVALUATION = read('data/evaluation/index.json');
const NAV_TABS = ['Estimate & repair', 'Appointments', 'Invoice & payment', 'My garage', 'Activity'];
const orderNumber = id => 'RO #' + id.slice(3);

// ---- what a customer must not be shown ---------------------------------------------------------
const TOOL = /\b(account|vehicle|policy|slots|order|estimate|ledger|activity|authorization|payment|appointment|warranty|pickup|env)\.[a-z_]+\b/;
function customerText(visible, where) {
  const text = visible.replace(/\s+/g, ' ');
  const show = found => where + ': the page shows "' + text.slice(Math.max(0, found.index - 40), found.index + 60) + '"';
  for (const [what, pattern] of [
    ['a record ID', /\b(ln|est|veh|apt|slot|cov|led|rcp|ntc|pm|ap|inv|ro|cust|shop|policy|pricelist|lab|prt|sub)-[0-9a-z]/],
    ['a stored instant or date', /\d{4}-\d\d-\d\d/],
    ['a tool name', TOOL],
    ['a rule code or field name', /\b[a-z]+_[a-z_]+\b/],
    ['an amount in cents', /\bcents\b/i],
    ['a state version', /\b(epoch|revision)\b/i]
  ]) {
    const found = pattern.exec(text);
    assert.equal(found, null, found ? what + ', ' + show(found) : '');
  }
}

// ---- one run: a Web Host, the page, and two MCP connections the page does not use -------
const closers = [], pages = [];
async function open(browser, run, {profile = 'sandbox', seed = null} = {}) {
  const host = await start({app: APP, registry, run, stateDir, profile});
  closers.push(() => host.close());
  const connect = async role => {
    const client = new Client(APP, role, run, stateDir, 'ars-browser-check', {registry});
    closers.push(() => client.close());
    await client.initialize();
    return client;
  };
  const infra = await connect('infra'), agent = await connect('agent');
  let loaded = {file: 'fixtures/minimal.json', account: SEED.account_id, clock: CLOCK};
  if (seed) {
    const file = seed.seed ? seed.seed.file : seed.file, data = read(file);
    const r = await infra.call('env.load_seed', {data, binding: read('data/evaluation/binding.json'), policies: read('fixtures/policies.json'), virtual_now: seed.seed_at,
      expected_version: (await infra.call('env.snapshot')).version, request_id: 'browser-load-' + run});
    assert.equal(r.status, 'ready', run + ': the seed loads');
    loaded = {file, account: data.account_id, clock: seed.seed_at};
  }
  const page = await browser.newPage();
  pages.push(page);
  const snapshot = async () => { const s = await infra.call('env.snapshot'); return {version: s.version, now: s.snapshot.virtual_now, data: s.snapshot.data}; };
  const apply = async envelope => infra.call('env.apply_event', {event: envelope, expected_version: (await snapshot()).version});
  const advance = async to => infra.call('env.advance_time', {virtual_now: to, expected_version: (await snapshot()).version, request_id: 'browser-clock-' + to});
  // What the page shows, read from the document.
  const facts = () => page.evaluate(() => {
    const text = node => node ? node.innerText.replace(/\s+/g, ' ').trim() : null;
    const pairs = scope => scope ? Object.fromEntries([...scope.querySelectorAll('.facts > div')].map(d => [text(d.children[0]), text(d.children[1])])) : {};
    const status = document.querySelector('#status'), detail = document.querySelector('.detail'), sheet = document.querySelector('dialog.sheet');
    const totals = name => { const box = detail.querySelector('[data-totals=' + name + ']'); return box ? Object.fromEntries([...box.children].map(d => [text(d.children[0]), text(d.children[1])])) : null; };
    const chosen = scope => Object.fromEntries([...scope.querySelectorAll('[data-field]')].map(f => [f.dataset.field,
      f.matches('.choices') ? text(f.querySelector('[aria-pressed=true] strong')) : f.type === 'radio' ? (f.checked ? f.value : undefined) : f.value]).filter(([, v]) => v !== undefined));
    const picker = scope => ({
      days: [...scope.querySelectorAll('[data-day]')].map(b => ({date: b.dataset.day, text: text(b), chosen: b.getAttribute('aria-pressed') === 'true'})),
      times: [...scope.querySelectorAll('[data-slot]')].map(b => ({id: b.dataset.slot, text: text(b), remaining: Number(b.dataset.remaining), disabled: b.disabled, chosen: b.getAttribute('aria-pressed') === 'true'}))});
    const flash = detail.querySelector('[data-flash]'), order = detail.querySelector('[data-order]'), ledger = detail.querySelector('[data-ledger]'), due = detail.querySelector('[data-due]');
    const booking = document.querySelector('[data-booking]'), offer = detail.querySelector('[data-book]'), refused = sheet.querySelector('[data-preview] [data-failure]'), formError = sheet.querySelector('.form-error');
    const bottoms = [...detail.querySelectorAll('*')].map(n => n.getBoundingClientRect().bottom + window.scrollY);
    const now = detail.querySelector('[data-now]');
    // The smallest text a customer is shown: every element that holds text of its own and is drawn.
    let smallest = null;
    for (const node of document.body.querySelectorAll('*')) {
      if (![...node.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) continue;
      if (node.closest('[aria-hidden=true]') || !node.getClientRects().length || getComputedStyle(node).visibility === 'hidden') continue;
      const size = parseFloat(getComputedStyle(node).fontSize);
      if (!smallest || size < smallest.px) smallest = {px: size, text: text(node).slice(0, 60)};
    }
    // A button whose text has too little contrast with its own background cannot be read.
    const rgb = value => (value.match(/[\d.]+/g) || []).map(Number);
    const luminance = ([r, g, b]) => [r, g, b].map(c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((n, c, i) => n + c * [0.2126, 0.7152, 0.0722][i], 0);
    const background = node => { for (let n = node; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length === 3 || (c.length === 4 && c[3] > 0.5)) return c.slice(0, 3); } return [255, 255, 255]; };
    let unreadable = null;
    for (const node of document.querySelectorAll('button, a.button, a.choice')) {
      if (!node.getClientRects().length || !node.textContent.trim() || getComputedStyle(node).visibility === 'hidden') continue;
      const [a, b] = [luminance(rgb(getComputedStyle(node).color)), luminance(background(node))], ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < 3 && (!unreadable || ratio < unreadable.ratio)) unreadable = {ratio: Math.round(ratio * 100) / 100, text: text(node).slice(0, 60)};
    }
    return {
      title: document.title, address: location.pathname + location.search, checked: Number(document.querySelector('#app').dataset.checked || 0),
      shop: text(document.querySelector('.brand')), customer: text(document.querySelector('.who strong')), foot: text(document.querySelector('.site-foot')),
      view: text(document.querySelector('nav a[aria-current=page]')), tabs: [...document.querySelectorAll('nav a')].map(text),
      error: status.dataset.error === 'true' ? status.textContent : null,
      vehicles: Object.fromEntries([...document.querySelectorAll('#vehicles .record')].map(r => [r.dataset.recordId,
        {name: text(r.querySelector('.record-title')), state: text(r.querySelector('.state')), time: text(r.querySelector('.due')), selected: r.getAttribute('aria-current') === 'true',
          href: r.getAttribute('href'), picture: r.querySelector('svg.car')?.getAttribute('aria-label') || null}])),
      smallest, unreadable,
      // Where the repair stands: the stage that is current and the one thing that matters now.
      now: now ? {stage: [...now.querySelectorAll('.stages li')].find(li => li.dataset.stage === 'current')?.textContent || null, title: text(now.querySelector('strong')), text: text(now.querySelector('p')),
        stages: [...now.querySelectorAll('.stages li')].map(li => li.dataset.stage).join(' '), button: text(now.querySelector('button')),
        key: now.querySelector('.now-when span').textContent, when: text(now.querySelector('.now-when strong'))} : null,
      heading: text(detail.querySelector('article h2')), lead: text(detail.querySelector('article .lead')), empty: text(detail.querySelector('.empty')),
      flash: flash ? {tone: flash.dataset.flash, failure: flash.dataset.failure || null, title: text(flash.querySelector('strong')), text: text(flash.querySelector('p'))} : null,
      writes: [...new Set([...detail.querySelectorAll('[data-operation]')].map(b => b.dataset.operation))].sort(), forms: [...new Set([...detail.querySelectorAll('[data-form]')].map(b => b.dataset.form))].sort(),
      // Estimate & repair.
      order: order ? {id: order.dataset.order, state: order.dataset.state, title: text(order.querySelector('.doc-title')), shop: text(order.querySelector('.doc-head > div')),
        parties: text(order.querySelector('.parties')), tags: [...order.querySelectorAll(':scope > .tags .tag')].map(text), ...pairs(order)} : null,
      estimates: [...detail.querySelectorAll('[data-estimate]')].map(e => ({id: e.dataset.estimate, heading: text(e.querySelector('h3')), about: [...e.querySelectorAll(':scope > p')].map(text).join(' '),
        groups: [...e.querySelectorAll('[data-group]')].map(g => text(g))})),
      lines: Object.fromEntries([...detail.querySelectorAll('[data-line]')].map(l => [l.dataset.line, {state: l.dataset.state, replaced: l.dataset.replaced === 'true', name: text(l.querySelector('.what strong')),
        about: [...l.querySelectorAll('.what > span')].map(text), price: text(l.querySelector('.price')), buttons: [...l.querySelectorAll('button')].map(b => b.dataset.decision), labels: [...l.querySelectorAll('button')].map(text)}])),
      totals: totals('estimate'), notes: [...detail.querySelectorAll('.doc .note')].map(text),
      timeline: [...detail.querySelectorAll('[data-timeline]')].map(d => text(d.children[1])),
      // Appointments.
      appointments: Object.fromEntries([...detail.querySelectorAll('[data-appointment]')].map(a => [a.dataset.appointment, {status: a.dataset.status, heading: text(a.querySelector('h3')),
        tags: [...a.querySelectorAll('.tag')].map(text), ...pairs(a), buttons: [...a.querySelectorAll('button')].map(text), notes: [...a.querySelectorAll('p.muted')].map(text)}])),
      // What the Appointments view offers when no appointment is booked, and the booking page.
      offer: offer ? {text: text(offer.querySelector('p')), link: text(offer.querySelector('a')), href: offer.querySelector('a')?.getAttribute('href') || null} : null,
      booking: booking ? {step: Number(booking.dataset.step), shop: text(booking.querySelector('.hero h1')), contact: text(booking.querySelector('.hero .contact')), about: text(booking.querySelector('.hero .for')),
        picture: booking.querySelector('.hero-picture').naturalWidth > 0, heading: text(booking.querySelector('.step-body h2')), note: text(booking.querySelector('.step-body > p.muted')),
        back: text(booking.querySelector('.step-body .back')), summary: text(booking.querySelector('[data-summary]')),
        services: [...booking.querySelectorAll('[data-service]')].map(b => ({id: b.dataset.service, name: text(b.querySelector('strong')), about: text(b.querySelector('.what span')), chosen: b.getAttribute('aria-pressed') === 'true'})),
        ...picker(booking), fields: chosen(booking),
        proceed: booking.querySelector('[data-action=continue]') ? {text: text(booking.querySelector('[data-action=continue]')), disabled: booking.querySelector('[data-action=continue]').disabled} : null,
        submit: booking.querySelector('[data-operation]') ? {text: text(booking.querySelector('[data-operation]')), disabled: booking.querySelector('[data-operation]').disabled} : null} : null,
      // Review the estimate.
      reviewOffer: document.querySelector('[data-review]') ? {text: text(document.querySelector('[data-review] p')), link: text(document.querySelector('[data-review] a')), href: document.querySelector('[data-review] a').getAttribute('href')} : null,
      review: document.querySelector('.review') ? {estimate: document.querySelector('.review').dataset.estimate,
        lines: Object.fromEntries([...document.querySelectorAll('.review [data-line]')].map(l => [l.dataset.line, {state: l.dataset.state, picked: l.dataset.picked,
          choices: [...l.querySelectorAll('[data-choice]')].map(b => b.dataset.choice), returned: l.querySelector('[data-return]')?.getAttribute('aria-pressed') === 'true',
          warranty: Boolean(l.querySelector('[data-warranty]')), coverage: [...l.querySelectorAll('.what > span:not(.tag)')].slice(1).map(text)}])),
        said: text(document.querySelector('[data-review-total] p.muted')),
        totals: Object.fromEntries([...document.querySelectorAll('[data-totals=review] > div')].map(d => [text(d.children[0]), text(d.children[1])])),
        refusal: document.querySelector('[data-review-total] [data-failure]')?.dataset.failure || null, refusalText: text(document.querySelector('[data-review-total] [data-failure]')),
        send: document.querySelector('[data-review-total] button') ? {text: text(document.querySelector('[data-review-total] button')), disabled: document.querySelector('[data-review-total] button').disabled} : null} : null,
      // My garage.
      garage: document.querySelector('[data-garage]') ? {facts: pairs(document.querySelector('[data-garage]')),
        visits: [...document.querySelectorAll('[data-visit]')].map(d => ({id: d.dataset.visit, open: d.open, summary: text(d.querySelector('summary')), total: text(d.querySelector('summary .num')),
          lines: [...d.querySelectorAll('.visit-body [data-charge]')].map(r => text(r.querySelector('.what strong')) + ' ' + text(r.querySelector('.price')))})),
        rules: document.querySelector('[data-shop-rules]') ? pairs(document.querySelector('[data-shop-rules]')) : null,
        priceList: document.querySelector('[data-price-list]') ? {open: document.querySelector('[data-price-list]').open, head: text(document.querySelector('[data-price-list] > summary')),
          items: document.querySelectorAll('[data-price-list] [data-item]').length} : null} : null,
      // Activity.
      activity: document.querySelector('[data-view=activity]') ? {filter: document.querySelector('[data-filter][aria-current=page]')?.dataset.filter || null,
        note: [...document.querySelectorAll('[data-view=activity] p.muted')].map(text).find(x => /^Showing|^Nothing yet/.test(x)) || null,
        months: [...document.querySelectorAll('ol.activity .month')].map(text), more: Boolean(document.querySelector('[data-more]')),
        entries: [...document.querySelectorAll('[data-activity]')].map(e => ({from: e.dataset.from, title: text(e.querySelector('.entry-head strong')), text: text(e.querySelector('p'))}))} : null,
      // Invoice & payment.
      due: due ? {due: Number(due.dataset.due), balance: Number(due.dataset.balance), amount: text(due.querySelector('.amount')), text: text(due.querySelector('p')), button: text(due.querySelector('button'))} : null,
      credit: text(detail.querySelector('[data-credit]')), overpaid: text(detail.querySelector('[data-overpaid]')),
      ledger: ledger ? {order: ledger.dataset.ledger, basis: ledger.dataset.basis, title: text(ledger.querySelector('.doc-title')), shop: text(ledger.querySelector('.doc-head > div'))} : null,
      charges: [...detail.querySelectorAll('[data-charge]')].map(c => ({id: c.dataset.charge, name: text(c.querySelector('.what strong')), about: [...c.querySelectorAll('.what > span')].map(text), price: text(c.querySelector('.price'))})),
      invoice: totals('invoice'),
      pickup: detail.querySelector('[data-pickup]') ? {...pairs(detail.querySelector('[data-pickup]')), buttons: [...detail.querySelectorAll('[data-pickup] button')].map(text)} : null,
      payments: [...detail.querySelectorAll('[data-entry]')].map(d => ({kind: d.dataset.kind, text: [...d.children].slice(1).map(text).join(' | ')})),
      // The sheet of an operation.
      sheet: sheet.open ? {operation: sheet.dataset.operation, title: text(sheet.querySelector('h2')), fields: chosen(sheet), ...picker(sheet),
        preview: [...sheet.querySelectorAll('[data-preview] li')].map(text), refusal: refused ? {code: refused.dataset.failure, title: text(refused.querySelector('strong')), text: text(refused.querySelector('p'))} : null,
        error: formError && formError.textContent ? {code: formError.dataset.code || null, text: formError.textContent} : null,
        buttons: Object.fromEntries([...sheet.querySelectorAll('.form-actions button')].map(b => [text(b), !b.disabled])),
        choices: Object.fromEntries([...sheet.querySelectorAll('.choices[data-field]')].map(c => [c.dataset.field, [...c.querySelectorAll('[data-option]')].map(text)])),
        notice: text(sheet.querySelector('.panel'))} : null,
      // Text that came from a record never becomes an element.
      made: {images: document.querySelectorAll('#app img:not(.hero-picture)').length, scripts: document.querySelectorAll('#app script').length, bold: document.querySelectorAll('#app b').length, ran: window.__ars !== undefined},
      visible: document.body.innerText, wide: document.documentElement.scrollWidth > window.innerWidth,
      bottom: Math.ceil(Math.max(0, ...bottoms))
    };
  });
  // Wait for what an action does: the page says so in a panel that was not there before, then finishes reading.
  const answered = async click => {
    await page.evaluate(() => { for (const n of document.querySelectorAll('[data-flash]')) n.setAttribute('data-old', ''); return true; });
    await click();
    await page.waitFor(() => Boolean(document.querySelector('.detail [data-flash]:not([data-old])')), [], 'the page to say what happened');
    await page.settled();
  };
  const ui = {
    open: async () => page.goto(host.accessUrl),
    reload: () => page.reload(),
    tab: async label => { await page.clickLink(label, 'nav'); await page.settled(); },
    vehicle: async id => { await page.click('#vehicles [data-record-id="' + id + '"]', 'vehicle ' + id); await page.settled(); },
    update: async () => { await page.clickButton('Check for updates', '.who'); await page.settled(); },
    // A link of the page by its text; an address typed into the browser; the browser's back and forward.
    link: async (label, within = '#app') => { await page.clickLink(label, within); await page.settled(); },
    visit: async address => page.goto(host.url + address),
    back: () => page.history(-1),
    forward: () => page.history(1),
    // The page looks at the records by itself every few seconds. Wait for its next look to end: what a
    // step then does at once falls between two looks, and the page still shows what it showed.
    justLooked: async () => {
      const before = await page.evaluate(() => Number(document.querySelector('#app').dataset.checked || 0));
      await page.waitFor(n => Number(document.querySelector('#app').dataset.checked || 0) > n, [before], 'the page to look at the records again');
      await page.settled();
    },
    // Wait until the page, with nothing clicked, has caught up with a change made elsewhere.
    caughtUp: async (test, args, what) => { await page.waitFor(test, args, what); await page.settled(); },
    // The booking page: a service, then Continue; a day and a time, then Continue.
    service: async id => {
      await page.click('[data-booking] [data-service="' + id + '"]', 'service ' + id);
      await page.waitFor(s => document.querySelector('[data-booking] [data-service="' + s + '"]')?.getAttribute('aria-pressed') === 'true', [id], 'the service to be chosen');
    },
    proceed: async () => { await page.clickButton('Continue', '[data-booking]'); await page.settled(); },
    // The review of an estimate: wait until its total is worked out; choose; give a part back; send.
    reviewed: async () => { await page.waitFor(() => { const b = document.querySelector('[data-review-total]'); return Boolean(b && b.querySelector('button') && !b.textContent.includes('Working out')); }, [], 'the total of the review'); await page.settled(); },
    choose: async (line, decision) => {
      await page.click('.review [data-line="' + line + '"] [data-choice="' + decision + '"]', decision + ' on ' + line);
      await page.waitFor((l, d) => document.querySelector('.review [data-line="' + l + '"]')?.dataset.picked === d, [line, decision], decision + ' to be chosen on ' + line);
      await ui.reviewed();
    },
    giveBack: async line => {
      await page.click('.review [data-return="' + line + '"]', 'give back the part of ' + line);
      await page.waitFor(l => document.querySelector('.review [data-return="' + l + '"]')?.getAttribute('aria-pressed') === 'true', [line], 'the part to be given back');
      await ui.reviewed();
    },
    sendAnswers: () => answered(() => page.click('[data-review-total] button.primary', 'the button that sends the answers')),
    // A part of a view that is read after the view is drawn.
    loaded: async selector => { await page.waitFor(s => Boolean(document.querySelector(s)) && !document.querySelector('.detail')?.textContent.includes('Loading…'), [selector], selector); await page.settled(); },
    openVisit: async id => { await page.click('[data-visit="' + id + '"] > summary', 'the visit ' + id); await page.waitFor(i => document.querySelector('[data-visit="' + i + '"]')?.open === true, [id], 'the visit to open'); await page.settled(); },
    // One answer on one line of an estimate.
    decide: (line, decision) => answered(() => page.click('[data-line="' + line + '"] [data-decision="' + decision + '"]', decision + ' on ' + line)),
    // A button of the view that acts at once.
    act: (label, within = '.detail') => answered(() => page.clickButton(label, within)),
    // A button that opens a sheet.
    sheet: async (label, within = '.detail') => {
      await page.clickButton(label, within);
      await page.waitFor(() => document.querySelector('dialog.sheet').open && !document.querySelector('dialog.sheet .muted')?.textContent.includes('Loading'), [], 'the sheet to open');
    },
    close: async label => { await page.clickButton(label, 'dialog.sheet'); await page.waitFor(() => !document.querySelector('dialog.sheet').open, [], 'the sheet to close'); },
    // One choice of a set of buttons inside a box: by the value it stands for.
    pick: async (field, value, within = 'dialog.sheet') => {
      await page.click(within + ' [data-field="' + field + '"] [data-option="' + value + '"]', field + ' ' + value);
      await page.waitFor((w, f, v) => document.querySelector(w + ' [data-field="' + f + '"]')?.dataset.value === v, [within, field, value], field + ' to be ' + value);
    },
    day: async (date, within) => { await page.click(within + ' [data-day="' + date + '"]', 'day ' + date); await page.waitFor((w, d) => Boolean(document.querySelector(w + ' [data-times="' + d + '"]')), [within, date], 'the times of ' + date); },
    time: async (slot, within) => { await page.click(within + ' [data-slot="' + slot + '"]', 'time ' + slot); await page.waitFor((w, s) => document.querySelector(w + ' [data-slot="' + s + '"]')?.getAttribute('aria-pressed') === 'true', [within, slot], 'the time to be chosen'); },
    // Send the sheet with its own button; the sheet closes and the page says what happened.
    send: label => answered(() => page.clickButton(label, 'dialog.sheet')),
    amount: async value => { await page.clear('dialog.sheet [data-field=amount]'); await page.type('dialog.sheet [data-field=amount]', value); },
    review: async () => {
      await page.clickButton('Review payment', 'dialog.sheet');
      await page.waitFor(() => { const s = document.querySelector('dialog.sheet'); return Boolean(s.querySelector('[data-preview] .explain, [data-preview] [data-failure]')) || s.querySelector('.form-error').textContent !== ''; }, [], 'the review of the payment');
    },
    facts
  };
  // A request the page does not offer, sent from inside the page with the page's own session.
  const fromPage = (name, args) => page.evaluate(async (name, args) => {
    const {csrf} = await (await fetch('/session')).json();
    const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name, arguments: args})});
    const body = await r.json().catch(() => ({}));
    return {http: r.status, status: body.status || null, message: body.message || body.error || null};
  }, name, args);
  return {run, profile, seed: loaded.file, account: loaded.account, clock: loaded.clock, host, infra, agent, page, ui, snapshot, apply, advance, fromPage, viewport: browser.viewport};
}
// Console lines a step caused on purpose (a refused or lost request); anything else is a page error.
function expectedErrors(env, pattern, count) {
  const lines = env.page.errors.splice(0);
  assert.ok(lines.every(line => pattern.test(line)), lines.join('\n'));
  assert.equal(lines.length, count, lines.join('\n'));
}

// ---- the record of a run ---------------------------------------------------------------
const sequences = [];
const versionText = v => 'epoch ' + v.epoch + ', revision ' + v.revision;
function sequence(id, title, about, env) {
  const s = {id, title, about, run: env.run, profile: env.profile, seed: env.seed, account: env.account, clock_at_start: env.clock,
    viewport: env.viewport.width + 'x' + env.viewport.height, frames: []};
  sequences.push(s);
  // One frame: what was done in the browser, what should happen, what the page showed and
  // what the two independent MCP connections read back. `page` and `mcp` are lists of
  // statements this script has already asserted. `on` names another run when a step uses one.
  // `part` asks for a second picture of the same step: the box around the named elements alone,
  // which is what a pair with a reference picture shows beside it.
  s.frame = async ({action, expected, page, mcp, part}, on = env) => {
    const number = String(s.frames.length + 1).padStart(2, '0'), file = id + '-' + number + '.png';
    const shown = await on.ui.facts(), stored = await on.snapshot();
    // Read as the customer reads it, on every frame.
    customerText(shown.visible, id + '-' + number);
    assert.equal(shown.wide, false, id + '-' + number + ': the page is wider than the screen');
    assert.ok(shown.smallest.px >= 12, id + '-' + number + ': text of ' + shown.smallest.px + ' pixels, "' + shown.smallest.text + '"');
    assert.equal(shown.unreadable, null, id + '-' + number + ': a button that cannot be read on its own background: ' + JSON.stringify(shown.unreadable));
    assert.deepEqual(shown.made, {images: 0, scripts: 0, bold: 0, ran: false}, 'text from a record is shown as text');
    // An open sheet is shown as the browser shows it: the window, with the sheet over the dimmed page.
    if (shown.sheet) {
      await on.page.evaluate(() => { document.querySelector('dialog.sheet').scrollTop = 0; return true; });
      await on.page.screenshotWindow(path.join(out, file));
    }
    // The booking page fills the window and scrolls inside its card: it is shown as the window shows it.
    else if (shown.booking) await on.page.screenshotWindow(path.join(out, file));
    else {
      await on.page.evaluate(() => { window.scrollTo(0, 0); return true; });
      await on.page.screenshot(path.join(out, file), Math.max(640, shown.bottom + 40));
    }
    let pictured = null;
    if (part) {
      const box = await on.page.evaluate(selectors => {
        const boxes = selectors.flatMap(s => [...document.querySelectorAll(s)]).map(n => n.getBoundingClientRect()).filter(b => b.width && b.height);
        if (!boxes.length) return {found: false};
        const left = Math.min(...boxes.map(b => b.left)) + scrollX, top = Math.min(...boxes.map(b => b.top)) + scrollY;
        const right = Math.max(...boxes.map(b => b.right)) + scrollX, bottom = Math.max(...boxes.map(b => b.bottom)) + scrollY;
        return {found: true, x: Math.max(0, Math.floor(left) - 12), y: Math.max(0, Math.floor(top) - 12), width: Math.ceil(right - left) + 24, height: Math.ceil(bottom - top) + 24};
      }, part.of);
      assert.ok(box.found, id + '-' + number + ': ' + part.shows + ' is on the page');
      const {data} = await on.page.cmd('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true, clip: {x: box.x, y: box.y, width: box.width, height: box.height, scale: 1}});
      pictured = {file: id + '-' + number + '-part.png', shows: part.shows};
      fs.writeFileSync(path.join(out, pictured.file), Buffer.from(data, 'base64'));
    }
    s.frames.push({frame: id + '-' + number, file, action, expected, page, mcp, version: versionText(stored.version), clock: stored.now, ...(on === env ? {} : {run: on.run}), ...(pictured ? {part: pictured} : {})});
  };
  return s;
}
// The request ID a page write carried is random; everything else in a receipt is checked exactly.
const receiptText = r => { assert.match(r.request_id, /^web-[0-9a-f-]{36}$/); return r.action + ' (request ' + r.request_id.slice(0, 4) + '…, receipt ' + r.id + ')'; };
const lineOf = (data, estimateId, lineId) => data.estimates.find(e => e.id === estimateId).lines.find(l => l.id === lineId);
const sum = list => list.reduce((n, l) => n + l.amount_cents, 0);
const AUTHORIZED = ['authorized', 'in_progress', 'completed'];
const ORDER = ['authorize', 'hold', 'decline', 'revoke'];
// The Estimate & repair view shows what order.get returns for the same run: names, prices, states, the answers the App offers, and the totals.
async function sameOrder(env, shown, id) {
  const got = await env.agent.call(T('order.get'), {id}), live = got.lines.filter(l => !l.replaced);
  assert.deepEqual([shown.order.id, shown.order.state], [got.order.id, got.order.state]);
  for (const line of got.lines) {
    const row = shown.lines[line.id];
    assert.deepEqual([row.state, row.name, row.price], [line.state, line.description, usd(line.amount_cents)], line.id);
    assert.deepEqual(row.buttons, got.order.state === 'open' ? ORDER.filter(d => line.open_decisions.includes(d)) : [], line.id + ': the answers the App offers');
  }
  const by = kind => usd(sum(live.filter(l => l.kind === kind)));
  assert.deepEqual([shown.totals['Subtotal labor'], shown.totals['Subtotal parts'], shown.totals['Everything on the estimate'], shown.totals.Authorized, shown.totals['You pay']],
    [by('labor'), by('part'), usd(sum(live)), usd(sum(live.filter(l => AUTHORIZED.includes(l.state)))), usd(got.money.customer_share_cents)]);
  assert.deepEqual(shown.timeline, got.timeline.map(t => t.text));
  // The panel above the document: the stage follows from the same answer, and the time is the promised time or the time the work was finished.
  const open = state => live.some(l => l.state === state);
  const stage = got.order.state === 'ready' ? 'Ready for pickup' : !got.estimates.length ? 'Estimate' : open('pending') || open('held') ? 'Your answer' : 'Repair';
  assert.deepEqual([shown.now.stage, shown.now.key, shown.now.when], [stage, got.order.state === 'ready' ? 'Ready since' : 'Promised for',
    got.order.state === 'ready' ? when(got.order.ready_at) : got.order.promise_time ? when(got.order.promise_time) : 'No time promised yet']);
  return got;
}
// The Invoice & payment view shows what ledger.get returns for the same run.
async function sameLedger(env, shown, id) {
  const got = await env.agent.call(T('ledger.get'), {id}), t = got.totals;
  assert.deepEqual([shown.ledger.order, shown.ledger.basis, shown.due.due, shown.due.balance, shown.due.amount], [id, t.basis, t.customer_due_cents, t.balance_cents, usd(t.customer_due_cents)]);
  assert.deepEqual([shown.invoice.Total, shown.invoice['You pay'], shown.invoice['You have paid'], shown.invoice['Amount due']],
    [usd(t.charges_cents + t.storage_accrued_cents), usd(t.customer_share_cents), '−' + usd(t.customer_paid_cents), usd(t.customer_due_cents)]);
  assert.deepEqual(shown.charges.filter(c => !['fee', 'storage'].includes(c.id)).map(c => [c.id, c.name, c.price]), got.charges.filter(c => c.kind === 'line').map(c => [c.line_id, c.description, usd(c.amount_cents)]));
  assert.equal(shown.payments.length, got.entries.filter(e => e.kind !== 'invoice').length);
  return got;
}

// ---- 1. Estimate & repair: answer an estimate line by line ----------------------------------------------------
async function decide(browser) {
  const env = await open(browser, 'gui-decide'), {ui, agent, snapshot} = env;
  const s = sequence('decide', 'Estimate & repair: answer an estimate line by line',
    'Workflow 3 of the proposal from the page: authorize, hold, decline and withdraw single lines of one estimate, with the two alternative parts, the diagnostic fee as it stands, a shop event, a click on a page that is out of date and an expired estimate.', env);
  const E = 'est-2038-1';

  await ui.open();
  let f = await ui.facts(); const start = await snapshot();
  assert.deepEqual([f.title, f.address, f.shop, f.customer, f.tabs, f.view], ['Estimate & repair · Larkfield Auto & Collision', '/', 'Larkfield Auto & Collision 418 Quarry Road, Alder Falls, New York · (845) 555-0142', 'Amara Bello',
    NAV_TABS, 'Estimate & repair']);
  assert.deepEqual(Object.values(f.vehicles).map(v => [v.href, v.picture]), [['/repair/lkf-4471', 'Silver 2021 Corvan Lumen'], ['/repair/lkf-2086', 'Blue 2019 Halvern Strada'], ['/repair/lkf-9302', 'White 2017 Mistral Tarn']]);
  assert.deepEqual(Object.values(f.vehicles).map(v => [v.name, v.state, v.selected]), [['2021 Corvan Lumen', 'Waiting for your answer', true], ['2019 Halvern Strada', 'Not in the shop', false], ['2017 Mistral Tarn', 'Payment due', false]]);
  assert.deepEqual([f.heading, f.order.title, f.order.shop, f.order.tags], ['Estimate for Amara Bello’s 2021 Corvan Lumen', 'ESTIMATE RO #2038 Opened Fri, Feb 27, 2026',
    'Larkfield Auto & Collision 418 Quarry Road, Alder Falls, New York (845) 555-0142', ['In the shop', 'Waiting for your answer', 'Diagnosis visit']]);
  // Times the shop recorded are read from the seed and worded by the business layer; times a person set are round and written out here.
  const arrived = when(SEED.orders.find(o => o.id === 'ro-2038').opened_at), issued = when(SEED.estimates.find(e => e.id === E).issued_at);
  assert.match(arrived + ' | ' + issued, /^Fri, Feb 27, 2026, 9:1\d AM \| Fri, Feb 27, 2026, 2:2\d PM$/);
  assert.deepEqual([f.order.Arrived, f.estimates[0].heading, f.estimates[0].groups], [arrived + ' with 35,940 miles on the odometer', 'Estimate · $1,165.28', ['Waiting for your answer · $1,165.28']]);
  assert.ok(f.estimates[0].about.includes('Issued ' + issued + '. Prices are held until Fri, Mar 13, 2026, 6:00 PM. The shop asks for your answer by Tue, Mar 3, 2026, 12:00 PM.'), f.estimates[0].about);
  // Above the document: where the repair stands, and the one thing that matters now.
  assert.deepEqual(f.now, {stage: 'Your answer', title: '6 lines wait for your answer', text: 'The shop asks for your answer by Tue, Mar 3, 2026, 12:00 PM. No work starts on a line until you authorize it.',
    stages: 'done done current todo todo todo', button: null, key: 'Promised for', when: 'No time promised yet'});
  assert.deepEqual(Object.values(f.lines).map(l => [l.name, l.about[0], l.price]), [['Replace front brake pads and rotors', 'Labor', '$243.75'], ['Front brake pad set and rotors', 'New OEM part', '$335.81'],
    ['Front brake pad set and rotors', 'New aftermarket part', '$226.44'], ['Replace rear brake pads', 'Labor', '$146.25'], ['Rear brake pad set', 'New OEM part', '$99.28'], ['Brake fluid flush', 'Labor', '$113.75']]);
  assert.deepEqual(f.lines['ln-01'].labels, ['Authorize', 'Hold', 'Decline']);
  assert.match(f.lines['ln-02'].about.join(' '), /Offered instead of “Front brake pad set and rotors \(aftermarket\)”: only one of the two can be authorized/);
  assert.deepEqual([f.totals['Diagnostic fee (as it stands)'], f.totals['You pay']], ['$145.00', '$145.00']);
  await sameOrder(env, f, 'ro-2038');
  assert.deepEqual([start.data, start.now], [SEED, CLOCK]);
  await s.frame({part: {of: ['[data-order]'], shows: 'the estimate as a document'}, action: 'Open the access link the Host printed. The page opens on Estimate & repair with the vehicle that is waiting for an answer, the 2021 Corvan Lumen.',
    expected: 'The page names the shop, its address and the customer. On top it says where the repair stands, in six stages, with what waits for the customer and by when. Below it shows the estimate of the repair order as a document: shop, customer and vehicle, then each line with its part grade and its price in a Parts or Labor column, subtotals and what the customer pays. Every line waits for an answer and offers Authorize, Hold and Decline. The two brake-pad parts say that only one of them can be authorized.',
    page: [f.shop, 'Customer: ' + f.customer, 'Stage "' + f.now.stage + '": ' + f.now.title + '. ' + f.now.text, f.order.title, f.estimates[0].heading + ': ' + f.estimates[0].groups[0], 'Six lines, each with Authorize, Hold, Decline', 'Subtotal labor ' + f.totals['Subtotal labor'] + ', parts ' + f.totals['Subtotal parts'],
      'Diagnostic fee (as it stands) $145.00; You pay $145.00'],
    mcp: ['Infra snapshot: the stored records are the packaged seed, clock ' + CLOCK, 'Agent order.get ro-2038: the same names, prices, states, offered answers, totals and history']});

  await ui.decide('ln-01', 'authorize');
  f = await ui.facts(); let stored = await snapshot();
  let receipt = stored.data.receipts.at(-1);
  assert.deepEqual([f.flash.tone, f.flash.title, f.lines['ln-01'].state, f.lines['ln-01'].buttons, lineOf(stored.data, E, 'ln-01').state, receipt.action, receipt.refs.line_ids, stored.data.receipts.length],
    ['good', 'Saved', 'authorized', ['revoke'], 'authorized', 'authorization.submit', ['ln-01'], SEED.receipts.length + 1]);
  assert.deepEqual(f.lines['ln-01'].labels, ['Withdraw authorization']);
  assert.equal(f.flash.text, 'You authorized “Replace front brake pads and rotors”. Your share of the authorized work is now $388.75.');
  assert.deepEqual([f.estimates[0].groups, f.totals.Authorized, f.totals['You pay'], f.timeline.at(-1)],
    [['Waiting for your answer · $921.53', 'Authorized · $243.75'], '$243.75', '$388.75', receipt.text]);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'On the first line, "Replace front brake pads and rotors", click Authorize.',
    expected: 'One decision on one line is stored, with a receipt. The line moves under Authorized and now offers one thing, Withdraw authorization. The page says what was saved and what the customer now pays: the labor and the diagnostic fee.',
    page: ['Saved: ' + f.flash.text, f.estimates[0].groups.join('; '), 'Authorized $243.75; You pay $388.75', 'History, last entry: ' + f.timeline.at(-1)],
    mcp: ['Infra snapshot: ln-01 authorized, the other five lines pending', 'One new receipt: ' + receiptText(receipt), 'Agent order.get: customer share ' + usd(38875)]});

  await ui.decide('ln-03', 'authorize');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.lines['ln-03'].state, f.lines['ln-02'].buttons, f.lines['ln-02'].state, f.totals.Authorized, f.totals['Diagnostic fee (as it stands)'], f.totals['You pay']],
    ['authorized', ['hold', 'decline'], 'pending', '$470.19', '$145.00', '$615.19']);
  assert.deepEqual([lineOf(stored.data, E, 'ln-03').state, lineOf(stored.data, E, 'ln-02').state], ['authorized', 'pending']);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'On the aftermarket "Front brake pad set and rotors", click Authorize.',
    expected: 'The aftermarket part is authorized. The OEM part it was offered instead of no longer offers Authorize: only one of the two can be authorized. The authorized work is $470.19, still under the $500.00 at which the diagnostic fee is waived.',
    page: ['Saved: ' + f.flash.text, 'The OEM part: Hold, Decline (no Authorize)', 'Authorized $470.19; Diagnostic fee (as it stands) $145.00; You pay $615.19'],
    mcp: ['Infra snapshot: ln-03 authorized, ln-02 still pending', 'Agent order.get: for ln-02 the App offers hold and decline only']});

  await ui.decide('ln-04', 'authorize');
  await ui.decide('ln-05', 'hold');
  await ui.decide('ln-06', 'decline');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual(['ln-04', 'ln-05', 'ln-06'].map(id => lineOf(stored.data, E, id).state), ['authorized', 'held', 'declined']);
  assert.deepEqual([f.estimates[0].groups, f.totals['Diagnostic fee (as it stands)'], f.totals['You pay'], stored.data.receipts.length],
    [['Waiting for your answer · $335.81', 'On hold: not started, decision pending · $99.28', 'Authorized · $616.44', 'Declined · $113.75'], 'Waived', '$616.44', SEED.receipts.length + 5]);
  assert.deepEqual([f.lines['ln-05'].buttons, f.lines['ln-06'].buttons], [['authorize', 'decline'], ['authorize', 'hold']]);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({part: {of: ['[data-order]'], shows: 'the estimate with the customer\'s answers'}, action: 'Click Authorize on "Replace rear brake pads", Hold on "Rear brake pad set" and Decline on "Brake fluid flush".',
    expected: 'Three more decisions, each stored on its own. The lines are grouped by their answer with the amount of each group. The authorized work is now $616.44, so the diagnostic fee shows as waived and the customer pays the authorized work alone.',
    page: f.estimates[0].groups.concat(['Diagnostic fee (as it stands): Waived', 'You pay $616.44']),
    mcp: ['Infra snapshot: ln-04 authorized, ln-05 held, ln-06 declined', 'Five receipts since the start, one for each decision', 'Agent order.get: fee waived as it stands, customer share ' + usd(61644)]});

  await ui.decide('ln-04', 'revoke');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([lineOf(stored.data, E, 'ln-04').state, f.lines['ln-04'].state, f.totals.Authorized, f.totals['Diagnostic fee (as it stands)'], f.totals['You pay'], stored.data.orders.find(o => o.id === 'ro-2038').fees],
    ['declined', 'declined', '$470.19', '$145.00', '$615.19', []]);
  assert.equal(f.flash.text, 'You withdrew your authorization of “Replace rear brake pads”. Your share of the authorized work is now $615.19.');
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Change of mind: on "Replace rear brake pads", click Withdraw authorization.',
    expected: 'The authorization is withdrawn before the work started: the line is declined, no restocking fee is charged because it is labor, and the diagnostic fee is back because the authorized work is under $500.00 again.',
    page: ['Saved: ' + f.flash.text, 'Authorized $470.19; Diagnostic fee (as it stands) $145.00; You pay $615.19'],
    mcp: ['Infra snapshot: ln-04 declined; the order carries no restocking fee', 'Agent order.get: customer share ' + usd(61519)]});

  const beforeReload = await snapshot();
  await ui.reload();
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.flash, f.totals['You pay'], f.view, f.vehicles['veh-01'].selected, stored.version, stored.data], [null, '$615.19', 'Estimate & repair', true, beforeReload.version, beforeReload.data]);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Reload the page in the browser.',
    expected: 'The page reads everything again from the App and shows the same view, vehicle, answers and amounts: nothing is kept in the browser. The reload stores nothing.',
    page: ['Same view and vehicle', f.estimates[0].groups.join('; '), 'You pay $615.19'],
    mcp: ['Infra snapshot: version and records unchanged by the reload']});

  const STARTED = '2026-03-02T09:15:00-05:00', PROMISE = '2026-03-03T16:00:00-05:00';
  assert.equal((await env.apply(event('gui-work-1', STARTED, 'work.update', {order_id: 'ro-2038', lines: [{line_id: 'ln-01', state: 'in_progress'}, {line_id: 'ln-03', state: 'in_progress'}], promise_time: PROMISE}))).status, 'committed');
  await ui.update();
  f = await ui.facts();
  assert.deepEqual([f.lines['ln-01'].state, f.lines['ln-01'].buttons, f.lines['ln-03'].buttons, f.now.key, f.now.when, f.order.tags, f.vehicles['veh-01'].state],
    ['in_progress', [], [], 'Promised for', 'Tue, Mar 3, 2026, 4:00 PM', ['In the shop', 'Waiting for your answer', 'Work authorized', 'Diagnosis visit'], 'Waiting for your answer, Work authorized']);
  assert.deepEqual([f.now.stage, f.now.stages, f.now.text], ['Your answer', 'done done current todo todo todo', 'The shop asks for your answer by Tue, Mar 3, 2026, 12:00 PM. The lines you have authorized go ahead meanwhile.']);
  assert.equal(f.vehicles['veh-01'].time, 'Promised for Tue, Mar 3, 2026, 4:00 PM', 'the card of the vehicle names the promised time too');
  assert.ok(f.lines['ln-01'].about.includes('In progress'));
  assert.equal(f.timeline.at(-1), 'Work on 2021 Corvan Lumen: “Replace front brake pads and rotors” in progress; “Front brake pad set and rotors” (aftermarket) in progress; promised for Tue, Mar 3, 2026, 4:00 PM.');
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Through the Infra connection, apply a work.update event at ' + STARTED + ': the shop starts the two authorized front-brake lines and promises the car for the next afternoon. On the page, click "Check for updates".',
    expected: 'The page shows what the shop did: the two lines are in progress and offer no answer any more, the promised time stands at the top beside what still waits for the customer, as the shop\'s wall clock, and the history has the shop\'s notice.',
    page: ['The two front-brake lines: In progress, no buttons', 'At the top: ' + f.now.title + '. ' + f.now.key + ' ' + f.now.when, 'History, last entry: ' + f.timeline.at(-1)],
    mcp: ['Infra apply_event work.update: committed', 'Agent order.get: ln-01 and ln-03 in progress, no decision offered for them']});

  const FOUND = '2026-03-02T11:00:00-05:00';
  assert.equal((await env.apply(event('gui-supplement', FOUND, 'estimate.issue', {order_id: 'ro-2038', estimate_id: 'est-2038-2', kind: 'supplement',
    note: 'The right rear caliper is seized, which is what glazed the rear pads.', lines: [
      {line_id: 'ln-07', kind: 'labor', description: 'Replace right rear brake caliper', amount_cents: 13000},
      {line_id: 'ln-08', kind: 'part', grade: 'oem', description: 'Right rear brake caliper', amount_cents: 18426}]}))).status, 'committed');
  await ui.update();
  f = await ui.facts();
  assert.deepEqual([f.estimates.map(e => e.heading), f.estimates[1].groups, f.lines['ln-07'].buttons, f.totals['Everything on the estimate'], f.totals.Authorized, f.totals['You pay']],
    [['Estimate · $1,165.28', 'Additional work found during the repair · $314.26'], ['Waiting for your answer · $314.26'], ['authorize', 'hold', 'decline'], '$1,479.54', '$470.19', '$615.19']);
  assert.match(f.estimates[1].about, /Issued Mon, Mar 2, 2026, 11:00 AM\. Prices are held until Mon, Mar 16, 2026, 12:00 PM\. From the shop: The right rear caliper is seized/);
  assert.match(f.lead, /Please review the estimate below and authorize, hold or decline each line/);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({part: {of: ['[data-estimate="est-2038-2"]'], shows: 'the additional work found during the repair'}, action: 'Through the Infra connection, apply an estimate.issue event at ' + FOUND + ': a supplement of two lines for a seized caliper found during the repair. On the page, click "Check for updates".',
    expected: 'The additional work appears as its own estimate under the first one, with the shop\'s note, its own total and its own answers. Nothing on it is authorized: what was authorized before is unchanged, and the customer pays no more until a line of the supplement is authorized.',
    page: [f.estimates[1].heading + ': ' + f.estimates[1].groups[0], 'From the shop: The right rear caliper is seized, which is what glazed the rear pads.', 'Everything on the estimate $1,479.54; Authorized $470.19; You pay $615.19'],
    mcp: ['Infra apply_event estimate.issue (supplement est-2038-2): committed', 'Agent order.get: ln-07 and ln-08 pending, each offering authorize, hold and decline; customer share unchanged at ' + usd(61519)]});

  // Someone answers from another device; this page does not know yet.
  // The page looks at the records by itself every few seconds; this step acts right after a look, so the page is still out of date when it is clicked.
  await ui.justLooked();
  const lookedAt = (await ui.facts()).checked;
  const elsewhere = await agent.call(T('authorization.submit'), {id: E, decisions: [{line_id: 'ln-05', decision: 'decline'}], expected_version: (await agent.call(T('account.get'), {})).version, request_id: 'gui-other-device'});
  assert.equal(elsewhere.status, 'committed');
  const afterOther = await snapshot();
  await ui.decide('ln-05', 'authorize');
  assert.equal((await ui.facts()).checked, lookedAt, 'the click came before the page looked at the records again');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.flash.tone, f.flash.failure, f.flash.title, f.lines['ln-05'].state, lineOf(stored.data, E, 'ln-05').state, stored.version, stored.data.receipts.length],
    ['hold', 'stale_version', 'This page was out of date', 'declined', 'declined', afterOther.version, afterOther.data.receipts.length]);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Through a separate Agent connection, decline "Rear brake pad set" (as if answered from another device). On the page, which still shows that line on hold, click Authorize on it.',
    expected: 'The App refuses the click because the page was out of date, and nothing is stored. The page says so in plain words, reads the records again and now shows the line as declined, as the other device left it.',
    page: [f.flash.title + ': ' + f.flash.text, 'Rear brake pad set: declined'],
    mcp: ['Agent authorization.submit from the other connection: committed', 'Infra snapshot after the click: same version and receipts as before it; ln-05 declined']});

  await ui.decide('ln-05', 'authorize');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.flash.tone, lineOf(stored.data, E, 'ln-05').state, f.totals.Authorized, f.totals['Diagnostic fee (as it stands)'], f.totals['You pay']], ['good', 'authorized', '$569.47', 'Waived', '$569.47']);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Now that the page is up to date, click Authorize on "Rear brake pad set" again.',
    expected: 'The decision is stored. The authorized work is $569.47, so the diagnostic fee shows as waived again.',
    page: ['Saved: ' + f.flash.text, 'Authorized $569.47; Diagnostic fee (as it stands): Waived; You pay $569.47'],
    mcp: ['Infra snapshot: ln-05 authorized', 'One new receipt: ' + receiptText(stored.data.receipts.at(-1))]});

  const EXPIRY = SEED.estimates.find(e => e.id === E).valid_until;
  await env.advance(EXPIRY);
  await ui.update();
  f = await ui.facts(); const expired = await snapshot();
  assert.match(f.estimates[0].about, /It expired on Fri, Mar 13, 2026, 6:00 PM: a line can no longer be authorized on it\./);
  assert.deepEqual([f.lines['ln-02'].buttons, f.lines['ln-04'].buttons, f.lines['ln-06'].buttons, f.lines['ln-05'].buttons], [['hold', 'decline'], ['hold'], ['hold'], ['revoke']]);
  const forced = await env.fromPage(T('authorization.submit'), {id: E, decisions: [{line_id: 'ln-04', decision: 'authorize'}], expected_version: expired.version, request_id: 'gui-forced'});
  assert.deepEqual([forced.http, forced.status], [200, 'estimate_expired']);
  assert.equal(forced.message, 'This estimate expired on Fri, Mar 13, 2026, 6:00 PM; a line can no longer be authorized on it. Hold and decline are still accepted.');
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [expired.version, expired.data]);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Through the Infra connection, move the clock to the estimate\'s expiry, ' + EXPIRY + ', and click "Check for updates". Then send an authorization for "Replace rear brake pads" from inside the page, although no button offers it.',
    expected: 'The estimate says when it expired. No line offers Authorize any more; Hold and Decline stay where the App accepts them. The authorization sent anyway is refused by the App in words a customer can read, and stores nothing.',
    page: [f.estimates[0].about.match(/It expired[^.]*\./)[0], 'The OEM part: Hold, Decline; the two declined lines: Hold'],
    mcp: ['Sent from the page: refused as estimate_expired: ' + forced.message, 'Infra snapshot: unchanged']});
  return env;
}

// ---- 2. Appointments: move, cancel, book, the arrival ----------------------------------------------------------
async function appointments(browser) {
  const env = await open(browser, 'gui-appointments'), {ui, agent, snapshot} = env;
  const s = sequence('appointments', 'Appointments: move, cancel and book a drop-off', 'Workflow 2 of the proposal from the page: the drop-off times the App lists, by service, day and time of day; moving and cancelling a booked appointment; booking with the customer\'s own words; and the shop\'s arrival event beside the booked time.', env);
  const appointment = data => data.appointments.find(a => a.vehicle_id === 'veh-02' && a.status !== 'cancelled') || data.appointments.at(-1);

  await ui.open();
  await ui.vehicle('veh-02');
  let f = await ui.facts(); let stored = await snapshot();
  assert.deepEqual([f.view, f.heading, f.order, f.empty, f.writes, f.vehicles['veh-02'].state], ['Estimate & repair', '2019 Halvern Strada', null,
    'This vehicle is not in the shop A repair order, with its estimate, appears here when the shop checks the vehicle in. To bring it in, book a drop-off under Appointments.', [], 'Not in the shop']);
  await s.frame({action: 'Open the access link and click the 2019 Halvern Strada, a vehicle with no repair order.',
    expected: 'The view says in plain words that the vehicle is not in the shop, what would appear here and where to go next. Nothing to answer is offered.',
    page: [f.empty],
    mcp: ['Agent account.get: no open repair order for veh-02', 'Infra snapshot: the packaged seed']});

  await ui.tab('Appointments');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.view, f.address, f.heading, f.offer, f.vehicles['veh-02'].state], ['Appointments', '/appointments/lkf-2086', 'Appointments for 2019 Halvern Strada', null, 'Appointment on Mon, Mar 2, 2026, 8:00 AM']);
  assert.deepEqual([f.appointments['apt-0412'].heading, f.appointments['apt-0412'].tags, f.appointments['apt-0412'].buttons, f.appointments['apt-0412'].Booked],
    ['Collision estimate · Mon, Mar 2, 2026, 8:00 AM', ['Booked', 'You leave the car'], ['Change time', 'Cancel appointment'], when(SEED.appointments.find(a => a.id === 'apt-0412').booked_at)]);
  assert.match(f.appointments['apt-0412'].Booked, /^Wed, Feb 25, 2026, 5:2\d PM$/);
  await s.frame({action: 'Click "Appointments".',
    expected: 'The vehicle\'s booked appointment is shown with the service, the drop-off time as the shop\'s wall clock, whether the customer waits, and when it was booked. It can be moved or cancelled. No second booking is offered while one is booked.',
    page: [f.appointments['apt-0412'].heading, f.appointments['apt-0412'].tags.join(', '), 'Buttons: Change time, Cancel appointment', f.lead],
    mcp: ['Agent account.get: appointment apt-0412 booked on slot-20260302-0800-collision', 'Infra snapshot: the packaged seed']});

  await ui.sheet('Change time');
  f = await ui.facts();
  const listed = (await agent.call(T('slots.search'), {service_type_id: 'collision-estimate'})).slots.filter(x => x.id !== 'slot-20260302-0800-collision');
  assert.deepEqual([f.sheet.operation, f.sheet.title, f.sheet.buttons], ['appointment.reschedule', 'Change the time of your appointment', {'Keep this time': true, 'Move appointment': false}]);
  await ui.close('Keep this time');
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [stored.version, stored.data], 'closing the sheet sends nothing');
  await ui.sheet('Change time');
  await ui.day('2026-03-03', 'dialog.sheet');
  await ui.time('slot-20260303-1300-collision', 'dialog.sheet');
  f = await ui.facts();
  const target = listed.find(x => x.id === 'slot-20260303-1300-collision');
  assert.deepEqual(f.sheet.times.map(t => [t.id, t.text, t.disabled]), listed.filter(x => x.start.startsWith('2026-03-03')).map(x => [x.id, words.clock(x.start.slice(11, 16)) + ' ' + (x.remaining ? x.remaining + (x.remaining === 1 ? ' place' : ' places') + ' left' : 'Full'), x.remaining <= 0]));
  assert.deepEqual([f.sheet.days.length, f.sheet.days.find(d => d.chosen).text, f.sheet.times.find(t => t.chosen).text, f.sheet.buttons['Move appointment'], target.remaining], [new Set(listed.map(x => x.start.slice(0, 10))).size, 'Tue, Mar 3 2 times open', '1:00 PM 1 place left', true, 1]);
  await s.frame({action: 'Click "Change time", close the sheet with "Keep this time", click "Change time" again. Pick Tue, Mar 3 and then 1:00 PM.',
    expected: 'The sheet offers the drop-off days and times the App lists for this kind of work, a day first and then a time of day, each with the places left. Closing the sheet sends nothing. The chosen day and time are marked and the sheet can be sent.',
    page: ['Sheet: ' + f.sheet.title, f.sheet.days.length + ' days; chosen: ' + f.sheet.days.find(d => d.chosen).text, 'Times that day: ' + f.sheet.times.map(t => t.text).join('; '), 'Move appointment: enabled'],
    mcp: ['Agent slots.search for a collision estimate: the same days, times and places left', 'Infra snapshot after closing the sheet the first time: unchanged']});

  await ui.send('Move appointment');
  f = await ui.facts(); stored = await snapshot();
  let a = appointment(stored.data);
  assert.deepEqual([f.flash.tone, f.flash.text, a.slot_id, a.history.map(h => h.slot_id), stored.data.receipts.at(-1).action], ['good', 'Your appointment is moved to Tue, Mar 3, 2026, 1:00 PM.', target.id, ['slot-20260302-0800-collision'], 'appointment.reschedule']);
  assert.deepEqual([f.appointments['apt-0412'].heading, f.appointments['apt-0412']['Earlier time']], ['Collision estimate · Tue, Mar 3, 2026, 1:00 PM', 'Mon, Mar 2, 2026, 8:00 AM, moved on ' + when(stored.now)]);
  await s.frame({action: 'Click "Move appointment".',
    expected: 'The same appointment now has the new time; the earlier time is kept and shown. A receipt is stored.',
    page: ['Saved: ' + f.flash.text, f.appointments['apt-0412'].heading, 'Earlier time: ' + f.appointments['apt-0412']['Earlier time']],
    mcp: ['Infra snapshot: apt-0412 on slot-20260303-1300-collision, history [slot-20260302-0800-collision]', 'New receipt: ' + receiptText(stored.data.receipts.at(-1))]});

  await ui.act('Cancel appointment');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.flash.text, stored.data.appointments[0].status, f.appointments['apt-0412'].tags[0], f.appointments['apt-0412'].buttons, f.offer],
    ['Your appointment on Tue, Mar 3, 2026, 1:00 PM is cancelled.', 'cancelled', 'Cancelled', [], {text: 'Bring 2019 Halvern Strada in for service: pick a service, a day and a drop-off time.', link: 'Book an appointment', href: '/book/lkf-2086'}]);
  assert.equal((await agent.call(T('slots.search'), {service_type_id: 'collision-estimate', from: '2026-03-03', to: '2026-03-03'})).slots.find(x => x.id === target.id).remaining, 1, 'the place is free again');
  await s.frame({action: 'Click "Cancel appointment".',
    expected: 'The appointment is cancelled and stays in the list as cancelled. Its place is free again. The vehicle has no booked appointment now, so the page offers to book one.',
    page: ['Saved: ' + f.flash.text, f.appointments['apt-0412'].heading + ': Cancelled, no buttons', 'Book your appointment: ' + f.offer.link],
    mcp: ['Infra snapshot: apt-0412 cancelled', 'Agent slots.search: the 1:00 PM time of Tue, Mar 3 has 1 place left again']});

  // The booking page: a page of its own, one step at a time.
  await ui.link('Book an appointment', '.detail');
  f = await ui.facts();
  assert.deepEqual([f.address, f.title, f.booking.step, f.booking.shop, f.booking.contact, f.booking.about, f.booking.picture, f.booking.heading, f.booking.proceed, f.tabs],
    ['/book/lkf-2086', 'Book an appointment · Larkfield Auto & Collision', 1, 'Larkfield Auto & Collision', 'Contact shop · (845) 555-0142', 'Booking for 2019 Halvern Strada, plate LKF 2086', true, 'Select a service',
      {text: 'Continue', disabled: true}, NAV_TABS]);
  assert.deepEqual(f.booking.services.map(x => [x.id, x.name, x.about, x.chosen]), SEED.service_types.map(t => [t.id, t.name, t.description, false]));
  await ui.service('tire-service');
  f = await ui.facts();
  assert.deepEqual([f.address, f.booking.services.filter(x => x.chosen).map(x => x.name), f.booking.proceed], ['/book/lkf-2086?service=tire-service', ['Tire rotation and balance'], {text: 'Continue', disabled: false}]);
  await s.frame({action: 'Click "Book an appointment". On the booking page, click the service "Tire rotation and balance".',
    expected: 'The booking is a page of its own: a narrow card with a picture and the shop at its head, the vehicle it is for, the shop\'s twelve services one under another, each with a sign, its name and a line about it, and one button at the foot. The chosen service is marked, the address names it, and Continue can now be clicked.',
    page: [f.booking.shop + '; ' + f.booking.contact, f.booking.about, f.booking.heading + ': ' + f.booking.services.length + ' services; chosen: Tire rotation and balance', 'Continue: available once a service is chosen', 'Address ' + f.address],
    mcp: ['Agent policy.get: the same twelve service types with the same names and descriptions', 'Infra snapshot: no appointment has been added']});

  await ui.proceed();
  await ui.day('2026-03-04', '[data-booking]');
  f = await ui.facts();
  assert.deepEqual([f.address, f.booking.step, f.booking.heading, f.booking.proceed], ['/book/lkf-2086/time?service=tire-service&day=2026-03-04', 2, 'Pick a day and a time', {text: 'Continue', disabled: true}]);
  const offered = (await agent.call(T('slots.search'), {service_type_id: 'tire-service'})).slots, wednesday = offered.filter(x => x.start.startsWith('2026-03-04'));
  assert.deepEqual(f.booking.times.map(t => [t.id, t.remaining, t.disabled]), wednesday.map(x => [x.id, x.remaining, x.remaining <= 0]));
  assert.deepEqual([f.booking.days.length, f.booking.times.map(t => t.text), f.booking.submit], [20, ['8:00 AM 1 place left', '9:30 AM Full', '11:00 AM 1 place left', '1:00 PM 2 places left', '2:30 PM Full'], null]);
  await s.frame({action: 'Click "Continue", then the day Wed, Mar 4.',
    expected: 'The page lists the next twenty drop-off days for that kind of work, each with the number of times still open, and for the chosen day its times of day with the places left. A time that is full cannot be clicked. The times and places are not the same from day to day.',
    page: ['Days: ' + f.booking.days.slice(0, 5).map(d => d.text).join('; ') + '; …', 'Wed, Mar 4: ' + f.booking.times.map(t => t.text).join('; ')],
    mcp: ['Agent slots.search for tire service: ' + offered.length + ' times on 20 days; Wed, Mar 4 has the same five times and places left']});

  const SLOT = 'slot-20260304-0800-maintenance', CONCERNS = 'Shakes above 60 mph <b onclick="window.__ars=1">see</b> <img src=x>';
  await ui.time(SLOT, '[data-booking]');
  assert.deepEqual([(await ui.facts()).address, (await ui.facts()).booking.proceed], ['/book/lkf-2086/time?service=tire-service&day=2026-03-04&time=08%3A00', {text: 'Continue', disabled: false}]);
  await ui.proceed();
  f = await ui.facts();
  assert.deepEqual([f.address, f.booking.step, f.booking.heading, f.booking.summary, f.booking.submit, f.booking.fields],
    ['/book/lkf-2086/details?service=tire-service&day=2026-03-04&time=08%3A00', 3, 'Tell the shop what to look at', 'Tire rotation and balance Wed, Mar 4, 2026, 8:00 AM · 2019 Halvern Strada', {text: 'Book appointment', disabled: true}, {concerns: '', stay: 'I leave the car'}]);
  await env.page.type('[data-booking] [data-field=concerns]', CONCERNS);
  await ui.pick('stay', 'waits', '[data-booking]');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.booking.submit, f.booking.fields, stored.data.appointments.length], [{text: 'Book appointment', disabled: false}, {concerns: CONCERNS, stay: 'I wait at the shop'}, 1]);
  await s.frame({action: 'Click the 8:00 AM time and "Continue". The Book appointment button cannot be clicked while "What should the shop look at?" is empty. Type the concerns, including HTML markup, and choose "I wait at the shop".',
    expected: 'The last step names the service, the time and the vehicle, and asks what the shop should look at and whether the customer waits. Nothing is stored yet. The button becomes available once the concerns are filled in.',
    page: ['Chosen: ' + f.booking.summary, 'Book appointment: unavailable while the concerns are empty, available after', 'I wait at the shop: chosen'],
    mcp: ['Infra snapshot: no appointment has been added']});

  await ui.act('Book appointment', '[data-booking]');
  await env.page.waitFor(() => location.pathname === '/appointments/lkf-2086', [], 'the Appointments view');
  await env.page.settled();
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.address, f.view, f.offer], ['/appointments/lkf-2086', 'Appointments', null]);
  a = stored.data.appointments.at(-1);
  assert.deepEqual([f.flash.text, a.slot_id, a.concerns, a.stay, a.status, stored.data.receipts.at(-1).action], ['Your tire rotation and balance is booked for Wed, Mar 4, 2026, 8:00 AM. You wait at the shop.', SLOT, CONCERNS, 'waits', 'booked', 'appointment.book']);
  assert.deepEqual([f.appointments[a.id].heading, f.appointments[a.id]['What to look at'], f.appointments[a.id].tags, f.booking], ['Tire rotation and balance · Wed, Mar 4, 2026, 8:00 AM', CONCERNS, ['Booked', 'You wait at the shop'], null]);
  assert.equal((await agent.call(T('slots.search'), {service_type_id: 'tire-service', from: '2026-03-04', to: '2026-03-04'})).slots.find(x => x.id === SLOT).remaining, 0);
  await s.frame({action: 'Click "Book appointment".',
    expected: 'The appointment is booked with the customer\'s words exactly as typed, and the page is back on Appointments, where it says so. The markup in the words is shown as text: no bold text, no image, and no script ran. The time that had one place left is now full.',
    page: ['Saved: ' + f.flash.text, f.appointments[a.id].heading, 'What to look at: ' + f.appointments[a.id]['What to look at']],
    mcp: ['Infra snapshot: ' + a.id + ' booked on ' + SLOT + ', stay waits, concerns stored as typed', 'New receipt: ' + receiptText(stored.data.receipts.at(-1)), 'Agent slots.search: that time has 0 places left']});

  assert.equal((await env.apply(CHECK_IN)).status, 'committed');
  await ui.update();
  f = await ui.facts(); stored = await snapshot();
  const arrived = stored.data.appointments.find(x => x.id === a.id);
  assert.deepEqual([arrived.status, arrived.arrived_at, arrived.order_id, f.appointments[a.id].tags[0], f.appointments[a.id].heading, f.appointments[a.id].Arrived, f.appointments[a.id].buttons],
    ['checked_in', CHECK_IN.at, 'ro-2041', 'Checked in', 'Tire rotation and balance · Wed, Mar 4, 2026, 8:00 AM', 'Mon, Mar 2, 2026, 8:40 AM', []]);
  await s.frame({action: 'Through the Infra connection, apply the proposal\'s example check-in event, written before the run: visit.resolve for the vehicle at ' + CHECK_IN.at + ', naming no appointment. On the page, click "Check for updates".',
    expected: 'The event reaches the appointment that was booked from the page a moment ago. The vehicle arrived two days before the booked time; the App does not compare the two, and the page shows both.',
    page: [f.appointments[a.id].heading + ': Checked in', 'Arrived: ' + f.appointments[a.id].Arrived, 'No button on a checked-in appointment'],
    mcp: ['Infra apply_event visit.resolve (evt-0001): committed', 'Infra snapshot: ' + a.id + ' checked in, arrived_at ' + arrived.arrived_at + ', order ro-2041 opened', 'The booked slot is 2026-03-04; the arrival is 2026-03-02']});

  await ui.vehicle('veh-01');
  await ui.link('Book an appointment', '.detail');
  await ui.service('oil-service');
  await ui.proceed();
  const EARLY = 'slot-20260302-0930-maintenance', AFTER = '2026-03-02T09:30:00-05:00';
  await ui.day('2026-03-02', '[data-booking]');
  await ui.time(EARLY, '[data-booking]');
  await ui.proceed();
  await env.page.type('[data-booking] [data-field=concerns]', 'Oil service is due.');
  await ui.act('Book appointment', '[data-booking]');
  await env.page.waitFor(() => location.pathname === '/appointments/lkf-4471', [], 'the Appointments view');
  await env.page.settled();
  const mine = (await snapshot()).data.appointments.at(-1);
  assert.deepEqual([mine.vehicle_id, mine.slot_id, mine.status], ['veh-01', EARLY, 'booked']);
  await env.advance(AFTER);
  await ui.update();
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.appointments[mine.id].buttons, f.appointments[mine.id].notes], [[], ['The drop-off time has passed: this appointment can no longer be moved or cancelled here.']]);
  const late = await env.fromPage(T('appointment.cancel'), {id: mine.id, expected_version: stored.version, request_id: 'gui-late-cancel'});
  assert.deepEqual([late.http, late.status, late.message], [200, 'too_late', 'The drop-off time of this appointment, Mon, Mar 2, 2026, 9:30 AM, has passed; it can no longer be cancelled.']);
  assert.deepEqual((await snapshot()).data, stored.data);
  await s.frame({action: 'Click the 2021 Corvan Lumen and book an oil service for today at 9:30 AM from the page. Through the Infra connection move the clock to ' + AFTER + ' and click "Check for updates". Then send a cancellation from inside the page.',
    expected: 'Once the drop-off time has passed the page offers neither Change time nor Cancel and says why. The cancellation sent anyway is refused by the App, in words a customer can read, and stores nothing.',
    page: [f.appointments[mine.id].heading + ': ' + f.appointments[mine.id].notes[0]],
    mcp: ['Sent from the page: refused as too_late: ' + late.message, 'Infra snapshot: unchanged; ' + mine.id + ' still booked']});
  return env;
}

// ---- 3. Invoice & payment: the amount due, a payment, the pickup, the release -------------------------------------
async function ledger(browser) {
  const env = await open(browser, 'gui-ledger'), {ui, agent, snapshot} = env;
  const s = sequence('ledger', 'Invoice & payment: pay, arrange the pickup, and what a payer changes', 'Workflow 4 of the proposal from the page: the invoice with what each side pays, the amount due, a payment that is reviewed before it is made, a lost answer, the pickup with the person who collects the car, the release, and a payer that lowers its approval after paying.', env);
  const O = 'ro-2035';

  await ui.open();
  await ui.vehicle('veh-03');
  let f = await ui.facts(); let stored = await snapshot();
  const ready = when(SEED.orders.find(o => o.id === O).ready_at);
  assert.match(ready, /^Fri, Feb 27, 2026, 4:4\d PM$/);
  assert.deepEqual([f.address, f.view, f.heading, f.now], ['/repair/lkf-9302', 'Estimate & repair', 'Estimate for Amara Bello’s 2017 Mistral Tarn', {stage: 'Ready for pickup', title: 'Ready for pickup', text: 'You owe $195.75. The vehicle is released once it is paid.',
    stages: 'done done done done current todo', button: 'Go to Invoice & payment', key: 'Ready since', when: ready}]);
  assert.deepEqual([f.order.tags, Object.values(f.lines).filter(l => l.buttons.length)], [['Ready for pickup', 'Payment due'], []]);
  assert.deepEqual(Object.values(f.vehicles).map(v => [v.state, v.time]), [['Waiting for your answer', null], ['Not in the shop', null], ['Payment due', 'Ready since ' + ready]]);
  await sameOrder(env, f, O);
  await s.frame({action: 'Open the access link and click the 2017 Mistral Tarn, whose repair is finished.',
    expected: 'At the top the page says the vehicle is ready for pickup, since when, what the customer owes and that the vehicle is released once it is paid, with one button that leads to the invoice. The six stages show Ready for pickup as the current one. The finished lines offer no answer any more.',
    page: ['Stage "' + f.now.stage + '": ' + f.now.text, f.now.key + ' ' + f.now.when, 'Button: ' + f.now.button, 'Tags: ' + f.order.tags.join(', '), 'No line offers an answer'],
    mcp: ['Infra snapshot: the packaged seed', 'Agent order.get ro-2035: state ready, ready_at ' + SEED.orders.find(o => o.id === O).ready_at + ', customer due ' + usd(19575)]});

  await env.page.clickButton('Go to Invoice & payment', '.detail');
  await env.page.settled();
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.view, f.address], ['Invoice & payment', '/invoice/lkf-9302']);
  assert.deepEqual([f.heading, f.due.amount, f.due.button, f.ledger.title, f.ledger.shop], ['Invoice for Amara Bello’s 2017 Mistral Tarn', '$195.75', 'Make a payment', 'INVOICE RO #2035 Invoiced Fri, Feb 27, 2026',
    'Larkfield Auto & Collision 418 Quarry Road, Alder Falls, New York (845) 555-0142']);
  assert.deepEqual(f.charges.map(c => [c.name, c.about[0], c.price, c.about[1]]), [['Repair and refinish left rear door', 'Labor', '$958.75', 'Covered $708.00 · you pay $250.75'], ['Left mirror assembly', 'Recycled part', '$210.37', 'Covered $210.37 · you pay $0.00'],
    ['Wheel alignment check', 'Sublet work', '$89.75', 'Covered $89.75 · you pay $0.00'], ['Blend paint into the adjacent panel', 'Labor', '$292.50', 'Covered $292.50 · you pay $0.00']]);
  assert.deepEqual(f.invoice, {'Subtotal labor': '$1,251.25', 'Subtotal parts': '$210.37', 'Subtotal sublet work': '$89.75', 'Storage through today, not yet on the invoice': '$45.00', Total: '$1,596.37',
    'Northgate Mutual pays': '−$1,300.62', 'Claim or contract CLM-76120: paid $1,000.00, still to pay $300.62': '', 'You pay': '$295.75', 'You have paid': '−$100.00', 'Amount due': '$195.75'});
  assert.deepEqual([f.payments.map(p => p.text), f.pickup], [['Your deposit | −$100.00', 'Payment by Northgate Mutual | −$1,000.00'], {Arranged: 'Not arranged yet', buttons: ['Arrange pickup']}]);
  await sameLedger(env, f, O);
  await s.frame({part: {of: ['[data-due]', '[data-ledger]'], shows: 'the amount due and the invoice'}, action: 'Click "Go to Invoice & payment".',
    expected: 'The amount due stands at the top with the one thing to do about it. Below is the invoice as a document: the shop, the customer and vehicle, each charged line in a Parts or Labor column with what was covered, subtotals and the total, then what the insurer pays and has paid, what the customer pays and has paid, and the amount due. Storage and the payment history are stated in dollars and as the shop\'s wall clock.',
    page: ['Amount due ' + f.due.amount + ' with Make a payment', f.ledger.title, 'Total ' + f.invoice.Total + '; Northgate Mutual pays ' + f.invoice['Northgate Mutual pays'] + ' (paid $1,000.00, still to pay $300.62)',
      'You pay ' + f.invoice['You pay'] + ', have paid ' + f.invoice['You have paid'] + ', amount due ' + f.invoice['Amount due'], 'Payment history: ' + f.payments.map(p => p.text).join('; ')],
    mcp: ['Infra snapshot: the packaged seed', 'Agent ledger.get ro-2035: customer due ' + usd(19575) + ', balance ' + usd(49637) + ', the same charges, totals and entries']});

  await ui.sheet('Make a payment');
  await env.page.waitFor(() => Boolean(document.querySelector('dialog.sheet [data-preview] .explain')), [], 'the review of the amount due');
  f = await ui.facts();
  assert.deepEqual([f.sheet.fields.amount, f.sheet.fields.payment_method, f.sheet.buttons], ['195.75', 'Credit card ending 4417', {Cancel: true, 'Review payment': true, 'Pay $195.75': true}]);
  await env.page.clickButton('The whole balance: $496.37', 'dialog.sheet');
  await env.page.waitFor(() => document.querySelector('dialog.sheet [data-action=submit]').textContent === 'Pay $496.37', [], 'the review of the whole balance');
  f = await ui.facts();
  const whole = await agent.call(T('payment.preview'), {id: O, amount_cents: 49637});
  assert.deepEqual([whole.toward_customer_due_cents, whole.fronting_payer_cents, whole.storage_to_post_cents, whole.customer_due_after_cents, whole.balance_after_cents], [19575, 30062, 4500, 0, 0]);
  assert.deepEqual(f.sheet.preview, ['$195.75 pays what you owe now ($195.75).',
    '$300.62 is paid ahead for a payer that has approved it and not yet paid. You do not owe it. When the payer pays, it becomes your credit and the shop refunds it.',
    'Storage of $45.00 for 1 day, already counted in what you owe, is added to the invoice with this payment.', 'Afterwards you owe $0.00 and nothing is outstanding.']);
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [stored.version, stored.data]);
  await s.frame({action: 'Click "Make a payment". The sheet proposes the amount due and says what paying it does. Click "The whole balance: $496.37".',
    expected: 'Before anything is paid, the page asks the App what the amount would do and says it in sentences: how much pays what the customer owes, how much would be paid ahead for the insurer and what happens to that, the storage that goes on the invoice with the payment, and what is owed afterwards. Nothing is stored by the review.',
    page: ['Amount 496.37; Pay from: ' + f.sheet.fields.payment_method].concat(f.sheet.preview),
    mcp: ['Agent payment.preview of ' + usd(49637) + ': ' + usd(19575) + ' toward what the customer owes, ' + usd(30062) + ' fronting the payer, storage ' + usd(4500), 'Infra snapshot: unchanged']});

  await ui.amount('600.00');
  await ui.review();
  f = await ui.facts();
  assert.deepEqual([f.sheet.refusal, f.sheet.buttons.Pay], [{code: 'amount_exceeds_balance', title: 'More than the balance', text: 'The amount $600.00 is more than the outstanding balance, $496.37.'}, false]);
  assert.deepEqual((await snapshot()).data, stored.data);
  await s.frame({action: 'Replace the amount with 600.00 and click "Review payment".',
    expected: 'The App would refuse this amount; the page shows the App\'s reason and the Pay button cannot be clicked. Nothing is stored.',
    page: [f.sheet.refusal.title + ': ' + f.sheet.refusal.text, 'Pay: unavailable'],
    mcp: ['Agent payment.preview of ' + usd(60000) + ': refused, amount_exceeds_balance', 'Infra snapshot: unchanged']});

  await env.page.clickButton('What you owe now: $195.75', 'dialog.sheet');
  await env.page.waitFor(() => document.querySelector('dialog.sheet [data-action=submit]').textContent === 'Pay $195.75', [], 'the review of the amount due');
  await ui.pick('payment_method', 'pm-02');
  const {lost} = await env.page.loseNextAnswer('payment.submit');
  await env.page.clickButton('Pay $195.75', 'dialog.sheet');
  await lost;
  await env.page.waitFor(() => document.querySelector('dialog.sheet .form-error').textContent !== '', [], 'the page to say that no answer came');
  f = await ui.facts(); stored = await snapshot();
  const online = data => data.ledger_entries.filter(e => e.order_id === O && e.kind === 'online_payment');
  const taken = online(stored.data);
  assert.deepEqual([f.sheet.error.code, f.sheet.buttons['Pay $195.75'], taken.map(e => [e.amount_cents, e.payment_method_id]), stored.data.receipts.at(-1).action], ['no_answer', true, [[19575, 'pm-02']], 'payment.submit']);
  assert.match(f.sheet.error.text, /cannot tell whether the payment was taken\. Press Pay again to send the same payment once more: it is never taken twice\./);
  expectedErrors(env, /net::ERR_FAILED|Failed to load resource/, env.page.errors.length);
  await s.frame({action: 'Click "What you owe now: $195.75", choose "Checking account ending 0931" and click "Pay $195.75". The browser is made to lose the App\'s answer on its way back.',
    expected: 'The payment reached the App and is stored, but the page got no answer. It does not claim either outcome: it says it cannot tell, and offers to send the same payment once more.',
    page: [f.sheet.error.text, 'The sheet stays open; Pay $195.75 can be clicked again'],
    mcp: ['Infra snapshot: one online payment of ' + usd(19575) + ' from pm-02 is stored, with its receipt']});

  await ui.send('Pay $195.75');
  f = await ui.facts(); const after = await snapshot();
  assert.deepEqual([f.sheet, f.flash.title, f.due.amount, f.due.button, online(after.data).length, after.data.receipts.length, after.version],
    [null, 'Payment received', '$0.00', 'Pay ahead', 1, stored.data.receipts.length, stored.version]);
  assert.equal(f.flash.text, 'You paid $195.75 from Checking account ending 0931. $195.75 went to what you owed. You now owe $0.00.');
  assert.match(f.due.text, /You owe nothing now\. \$300\.62 approved by a payer has not been paid yet; you can collect the vehicle without waiting for it\./);
  assert.deepEqual(f.payments.map(p => p.text), ['Your deposit | −$100.00', 'Payment by Northgate Mutual | −$1,000.00', 'Storage charged, 1 day | $45.00', 'Your payment here, Checking account ending 0931 | −$195.75']);
  await sameLedger(env, f, O);
  await s.frame({part: {of: ['[data-due]', '[data-ledger]', '[data-payments]'], shows: 'the invoice after the payment, with the payment history'}, action: 'Without changing anything, click "Pay $195.75" again.',
    expected: 'The App answers the repeated request with its first result. The page shows the payment as received, once: the amount due is $0.00, the storage day is on the invoice, and the payment history has one payment from the page, not two.',
    page: [f.flash.title + ': ' + f.flash.text, 'Amount due $0.00. ' + f.due.text, 'Payment history: ' + f.payments.map(p => p.text).join('; ')],
    mcp: ['Infra snapshot: version and records unchanged by the second click; still exactly one online payment', 'Agent ledger.get: customer due ' + usd(0) + ', payer outstanding ' + usd(30062)]});

  await ui.sheet('Arrange pickup');
  await ui.pick('day', '2026-03-08');
  await ui.pick('time', '10:00');
  await ui.pick('person', 'ap-01');
  await ui.send('Save pickup');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.flash.tone, f.flash.failure, f.flash.title, f.flash.text, stored.data.orders.find(o => o.id === O).pickup, stored.version], ['bad', 'outside_hours', 'Outside business hours',
    'The pickup time Sun, Mar 8, 2026, 10:00 AM is outside the shop\'s business hours. The shop is closed on Sundays.', null, after.version]);
  await s.frame({action: 'Click "Arrange pickup". Choose Sun, Mar 8, then 10:00 AM, then Tunde Bello, and click "Save pickup".',
    expected: 'The shop is closed on Sundays. The App refuses the pickup and the page shows the App\'s reason: the time as the shop reads it, and the shop\'s hours that day. Nothing is stored.',
    page: [f.flash.title + ': ' + f.flash.text, 'Pickup: ' + f.pickup.Arranged],
    mcp: ['Infra snapshot: unchanged; the order has no pickup']});

  await ui.sheet('Arrange pickup');
  await ui.pick('day', '2026-03-03');
  await ui.pick('time', '10:00');
  await ui.pick('person', 'ap-01');
  f = await ui.facts();
  assert.deepEqual(f.sheet.fields, {day: 'Tue, Mar 3', time: '10:00 AM', person: 'Tunde Bello'});
  await s.frame({action: 'Click "Arrange pickup" again and choose Tue, Mar 3, 10:00 AM and Tunde Bello.',
    expected: 'The sheet offers the days, the times of day at the shop and the people on file as buttons, with the shop\'s hours beside the times. The choices are marked; nothing is stored until the sheet is sent.',
    page: ['Day: ' + f.sheet.fields.day, 'Time at the shop: ' + f.sheet.fields.time, 'Who collects the vehicle: ' + f.sheet.fields.person],
    mcp: ['Infra snapshot: unchanged']});
  await ui.send('Save pickup');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.flash.text, stored.data.orders.find(o => o.id === O).pickup.time, stored.data.orders.find(o => o.id === O).pickup.person, f.pickup],
    ['Pickup saved: Tue, Mar 3, 2026, 10:00 AM, collected by Tunde Bello (spouse).', '2026-03-03T10:00:00-05:00', 'ap-01', {Arranged: 'Tue, Mar 3, 2026, 10:00 AM, collected by Tunde Bello (spouse)', buttons: ['Change pickup']}]);
  await s.frame({action: 'Click "Save pickup".',
    expected: 'The pickup is stored with the time at the shop, whatever time zone the browser is in, and the person who collects the car, named as the customer knows him.',
    page: ['Saved: ' + f.flash.text, 'Pickup: ' + f.pickup.Arranged],
    mcp: ['Infra snapshot: pickup time 2026-03-03T10:00:00-05:00, person ap-01 (the browser\'s own zone is ' + BROWSER_ZONE + ')', 'New receipt: ' + receiptText(stored.data.receipts.at(-1))]});

  const AT = '2026-03-02T16:10:00-05:00';
  const wrong = await env.apply(event('gui-release-1', AT, 'vehicle.release', {order_id: O, released_to: 'ap-02'}));
  assert.deepEqual([wrong.status, (await snapshot()).data], ['invalid_event', stored.data]);
  assert.equal((await env.apply(event('gui-release-2', AT, 'vehicle.release', {order_id: O, released_to: 'ap-01'}))).status, 'committed');
  await ui.update();
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([stored.data.orders.find(o => o.id === O).released_to, f.pickup, f.due.amount, f.vehicles['veh-03'].state],
    ['ap-01', {Arranged: 'Tue, Mar 3, 2026, 10:00 AM, collected by Tunde Bello (spouse)', Collected: 'Mon, Mar 2, 2026, 4:10 PM by Tunde Bello (spouse)', buttons: []}, '$0.00', 'Nothing to pay now']);
  await sameLedger(env, f, O);
  await s.frame({action: 'Through the Infra connection, apply vehicle.release at ' + AT + ' naming the customer\'s brother, another authorized person; then the same event naming Tunde Bello, whom the pickup names. On the page, click "Check for updates".',
    expected: 'The release to the person the pickup does not name is rejected and stores nothing; the release to the person it names commits. The page shows who collected the car and when. The pickup time is not compared with the release: the car was collected the day before the arranged time, and both are shown. The insurer\'s unpaid part does not hold the car.',
    page: ['Collected: ' + f.pickup.Collected, 'Arranged: ' + f.pickup.Arranged, 'Amount due ' + f.due.amount + '. ' + f.due.text],
    mcp: ['Infra apply_event naming ap-02: invalid_event, records unchanged', 'Infra apply_event naming ap-01: committed; the order is released to ap-01', 'Agent ledger.get: customer due ' + usd(0) + ', payer outstanding ' + usd(30062)]});

  // The insurer pays the rest, then lowers what it approves for the door by 500.00.
  assert.equal((await env.apply(event('gui-remit', '2026-03-05T10:00:00-05:00', 'payment.post', {order_id: O, source: 'payer', payer_reference: 'CLM-76120', amount_cents: 30062, reference: 'RMT-55140'}))).status, 'committed');
  assert.equal((await env.apply(event('gui-lowered', '2026-03-05T11:00:00-05:00', 'coverage.update', {order_id: O, payer: {kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-76120'},
    decisions: [{line_id: 'ln-01', state: 'approved', approved_cents: 20800, reason: 'Labor allowance revised.'}]}))).status, 'committed');
  await ui.update();
  f = await ui.facts();
  const read = await sameLedger(env, f, O);
  assert.deepEqual([read.totals.customer_due_cents, read.totals.payer_overpaid_cents, read.totals.payer_outstanding_cents, read.payers[0].overpaid_cents], [50000, 50000, 0, 50000]);
  assert.deepEqual([f.due.amount, f.due.button, f.overpaid, f.invoice['Northgate Mutual pays'], f.invoice['You pay'], f.invoice['Amount due'], f.vehicles['veh-03'].state],
    ['$500.00', 'Make a payment', 'A payer has paid $500.00 more than it now approves That money goes back to the payer. It does not reduce what you owe.', '−$800.62', '$795.75', '$500.00', 'You owe $500.00']);
  // 1,551.37 of lines and 45.00 of storage, less the 800.62 the insurer now approves: 795.75. She has paid 100.00 and 195.75.
  assert.ok(f.invoice['You have paid'].endsWith('$295.75'));
  assert.ok('Claim or contract CLM-76120: paid $1,300.62, $500.00 more than approved' in f.invoice);
  assert.deepEqual(f.charges[0].about, ['Labor', 'Covered $208.00 · you pay $750.75']);
  await s.frame({action: 'Through the Infra connection, apply two payer events: the insurer pays the $300.62 it still owed, and an hour later lowers what it approves for the door by $500.00. On the page, click "Check for updates".',
    expected: 'The customer\'s share rises by the $500.00 and all of it is due: what the insurer paid beyond its approval is the insurer\'s money and pays nothing of the customer\'s. The page says so, shows the overpayment on the insurer\'s line, and offers the payment.',
    page: ['Amount due ' + f.due.amount + ' with Make a payment', f.overpaid, 'Northgate Mutual pays ' + f.invoice['Northgate Mutual pays'] + ': paid $1,300.62, $500.00 more than approved', 'You pay ' + f.invoice['You pay'] + ', have paid ' + f.invoice['You have paid']],
    mcp: ['Infra apply_event payment.post and coverage.update: committed', 'Agent ledger.get: customer due ' + usd(50000) + ', payer overpaid ' + usd(50000) + ', payer outstanding ' + usd(0)]});

  // A read-only account: everything can be read, nothing can be changed.
  const readonly = await open(browser, 'gui-ledger-readonly', {profile: 'scenario'});
  await readonly.ui.open();
  const base = await readonly.snapshot(), offered = {};
  for (const [label, id] of [['Estimate & repair', 'veh-01'], ['Appointments', 'veh-02'], ['Invoice & payment', 'veh-03']]) {
    await readonly.ui.tab(label);
    await readonly.ui.vehicle(id);
    const shown = await readonly.ui.facts();
    customerText(shown.visible, 'read-only ' + label);
    offered[label] = {writes: shown.writes, forms: shown.forms};
  }
  f = await readonly.ui.facts();
  assert.deepEqual(offered, {'Estimate & repair': {writes: [], forms: []}, Appointments: {writes: [], forms: []}, 'Invoice & payment': {writes: [], forms: []}});
  assert.deepEqual([f.due.amount, f.due.button, f.pickup.buttons], ['$195.75', null, []]);
  const denied = {};
  denied[T('payment.submit')] = (await readonly.fromPage(T('payment.submit'), {id: O, amount_cents: 19575, payment_method_id: 'pm-01', expected_version: base.version, request_id: 'browser-readonly'})).http;
  for (const name of ['env.snapshot', 'env.reset', 'env.load_seed', 'env.apply_event', 'env.advance_time']) denied[name] = (await readonly.fromPage(name, {})).http;
  assert.deepEqual(Object.values(denied), [403, 403, 403, 403, 403, 403]);
  assert.deepEqual([(await readonly.snapshot()).version, (await readonly.snapshot()).data], [base.version, base.data]);
  expectedErrors(readonly, /status of 403 \(Forbidden\).*\/api\/call/, 6);
  await s.frame({action: 'Start a run with the read-only profile ("scenario") and open it. Visit the three views. From inside the page, send a payment and five management operations directly.',
    expected: 'Everything can be read. No button that changes anything is offered: no answer on an estimate line, no booking, change or cancellation, no payment and no pickup. A write and every management operation sent directly are refused by the Host.',
    page: ['Invoice & payment: Amount due $195.75, no Make a payment and no Arrange pickup', 'Estimate & repair: no answer buttons on any line', 'Appointments: no Change time, Cancel or booking'],
    mcp: Object.entries(denied).map(([name, http]) => name + ' sent from the page: HTTP ' + http).concat(['Infra snapshot of run gui-ledger-readonly: unchanged'])}, readonly);
  return env;
}

// ---- 4. The same page on a phone -----------------------------------------------------------------------------
async function phone(browser) {
  const env = await open(browser, 'gui-phone'), {ui, snapshot} = env;
  const s = sequence('phone', 'The six views on a phone-sized screen', 'The same page at ' + browser.viewport.width + ' by ' + browser.viewport.height + ' pixels. Every frame is checked for the page being wider than the screen.', env);
  const fits = () => env.page.evaluate(() => [...document.querySelectorAll('.detail button, [data-booking] button, nav a, #vehicles .record')].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 0.5; }));

  await ui.open();
  let f = await ui.facts();
  assert.deepEqual([f.tabs, f.heading, Object.keys(f.vehicles).length, await fits()], [NAV_TABS, 'Estimate for Amara Bello’s 2021 Corvan Lumen', 3, true]);
  const tabs = await env.page.evaluate(() => [...document.querySelectorAll('nav a')].map(b => Math.round(b.getBoundingClientRect().top)));
  assert.equal(new Set(tabs).size, 2, 'the five views are in two rows, all on the first screen');
  await s.frame({action: 'Open the access link on a phone-sized screen.',
    expected: 'The shop, the five views in two rows, the vehicles one under another and the estimate fit the width of the screen. A line shows its description and its price; the Parts and Labor columns give way to the kind of line written under the description.',
    page: ['Views in two rows: ' + f.tabs.join(', '), f.heading, 'Six lines with their prices and three answers each; nothing is cut off at the right edge'],
    mcp: ['Infra snapshot: the packaged seed']});

  await ui.decide('ln-06', 'decline');
  f = await ui.facts();
  assert.deepEqual([f.flash.text, f.lines['ln-06'].state, lineOf((await snapshot()).data, 'est-2038-1', 'ln-06').state, await fits()], ['You declined “Brake fluid flush”. Your share of the authorized work is now $145.00.', 'declined', 'declined', true]);
  await s.frame({action: 'On "Brake fluid flush", tap Decline.',
    expected: 'The decision is stored and the page says so; the line moves under Declined.',
    page: ['Saved: ' + f.flash.text, f.estimates[0].groups.join('; ')],
    mcp: ['Infra snapshot: ln-06 declined']});

  await ui.tab('Appointments');
  await ui.vehicle('veh-03');
  await ui.link('Book an appointment', '.detail');
  await ui.service('seasonal-inspection');
  await ui.proceed();
  await ui.day('2026-03-05', '[data-booking]');
  await ui.time('slot-20260305-1300-maintenance', '[data-booking]');
  f = await ui.facts();
  const card = await env.page.evaluate(() => { const r = document.querySelector('[data-booking]').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width), window.innerWidth]; });
  assert.deepEqual([f.booking.step, f.booking.days.length, f.booking.times.find(t => t.chosen).text, f.booking.proceed, card, await fits()], [2, 20, '1:00 PM 1 place left', {text: 'Continue', disabled: false}, [0, 390, 390], true]);
  await s.frame({action: 'Tap "Appointments", then the 2017 Mistral Tarn and "Book an appointment". Tap the service "Seasonal inspection" and "Continue", then the day Thu, Mar 5 and the time 1:00 PM.',
    expected: 'The booking page fills the width of the screen. Days stand four to a row and times two to a row, so each can be tapped. The chosen ones are marked and Continue can be tapped.',
    page: ['Chosen: Seasonal inspection, Thu, Mar 5, ' + f.booking.times.find(t => t.chosen).text, 'Continue: available'],
    mcp: ['Infra snapshot: no appointment has been added']});

  await ui.link('← Back', '[data-booking]');
  await env.page.click('[data-booking] .close', 'the close mark of the booking page');
  await env.page.settled();
  await ui.tab('Invoice & payment');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.due.amount, f.invoice['Amount due'], await fits()], ['Invoice for Amara Bello’s 2017 Mistral Tarn', '$195.75', '$195.75', true]);
  await s.frame({action: 'Tap "Invoice & payment".',
    expected: 'The amount due and its button come first, then the invoice with each line and its price, the totals, the pickup and the payment history, all within the width of the screen.',
    page: ['Amount due ' + f.due.amount + ' with Make a payment across the width', 'Total ' + f.invoice.Total + '; You pay ' + f.invoice['You pay'] + '; Amount due ' + f.invoice['Amount due']],
    mcp: ['Agent ledger.get ro-2035: customer due ' + usd(19575)]});

  await ui.sheet('Make a payment');
  await env.page.waitFor(() => Boolean(document.querySelector('dialog.sheet [data-preview] .explain')), [], 'the review of the amount due');
  f = await ui.facts();
  const box = await env.page.evaluate(() => { const r = document.querySelector('dialog.sheet').getBoundingClientRect(); return {left: r.left, right: r.right, width: window.innerWidth}; });
  assert.ok(box.left >= 0 && box.right <= box.width, 'the sheet fits the screen');
  assert.deepEqual([f.sheet.fields.amount, f.sheet.preview.length], ['195.75', 3]);
  await s.frame({action: 'Tap "Make a payment".',
    expected: 'The payment sheet fits the screen: the amount, the two shortcuts, the ways to pay as buttons, and what the payment does in sentences.',
    page: ['Amount 195.75'].concat(f.sheet.preview),
    mcp: ['Infra snapshot: nothing stored by opening the sheet']});
  await ui.close('Cancel');

  await ui.tab('My garage');
  await ui.vehicle('veh-01');
  await ui.loaded('[data-service-history]');
  await ui.openVisit('ro-1377');
  f = await ui.facts();
  assert.deepEqual([f.heading, f.garage.visits.map(v => v.id), f.garage.visits[0].open, await fits()], ['2021 Corvan Lumen', ['ro-1377', 'ro-1012'], true, true]);
  await s.frame({action: 'Tap "My garage", the 2021 Corvan Lumen, and its visit of October 2025.',
    expected: 'The vehicle, its two visits and the shop\'s rules fit the width of the screen; an opened visit shows its invoice with each line and its price.',
    page: [f.garage.visits.map(v => v.summary).join(' | '), f.garage.visits[0].lines.join('; ')],
    mcp: ['Agent vehicle.history veh-01: ro-1377 and ro-1012']});

  await ui.tab('Estimate & repair');
  await ui.link('Review and answer the estimate', '.detail');
  await ui.reviewed();
  await ui.choose('ln-02', 'authorize');
  await ui.choose('ln-03', 'authorize');
  f = await ui.facts();
  assert.deepEqual([f.review.said, f.review.send, f.review.refusal, await fits()], ['2 lines to authorize.', {text: 'Send 2 answers', disabled: true}, 'alternative_conflict', true]);
  assert.ok(f.review.totals['You pay after these answers']);
  await s.frame({action: 'Tap "Estimate & repair" and "Review and answer the estimate", then Authorize on both sets of front brake pads, the OEM and the aftermarket one.',
    expected: 'The lines stand one under another with their answers as buttons that fill the width; the total box follows the lines. The two front pad sets are alternatives, so the App refuses this pair before anything is sent and the button stays unavailable.',
    page: [f.review.said, 'Refused before sending: ' + f.review.refusalText, 'Send 2 answers: unavailable'],
    mcp: ['Infra snapshot: nothing stored by choosing']});
  return env;
}


// ---- 6. Review the estimate: several answers at once, a part given back, the repair warranty ----------------------
async function review(browser) {
  const scenario = SCENARIOS.find(x => x.id === 'backorder-alternative');
  const env = await open(browser, 'gui-review', {seed: scenario}), {ui, snapshot} = env;
  const s = sequence('review', 'Review the estimate: several answers at once, and the repair warranty',
    'Workflow 3 of the proposal from its own page, as the reference products\' customer screens have it: every line with its choice, the total worked out by the App before anything is sent, one button for all the answers. The scenario seed backorder-alternative: the OEM headlamp is backordered and the aftermarket one is its alternative. Then the scenario seed diagnosis-recommended-work, for a request under the repair warranty and a request the App refuses.', env);
  const E = 'est-2577-1';
  const before = await snapshot();

  await ui.open();
  await ui.vehicle('veh-03');
  let f = await ui.facts();
  assert.deepEqual([f.heading, f.lines['ln-02'].state, f.lines['ln-03'].state, f.reviewOffer], ['Estimate for Amara Bello’s 2017 Mistral Tarn', 'authorized', 'declined',
    {text: 'Choose an answer for each line, see what you would pay before anything is sent, ask for a line under the repair warranty, and send all your answers together.', link: 'Review and answer the estimate', href: '/review/lkf-9302?estimate=' + E}]);
  await ui.link('Review and answer the estimate', '.detail');
  await ui.reviewed();
  f = await ui.facts();
  assert.deepEqual([f.address, f.title, f.view, f.heading, f.review.estimate], ['/review/lkf-9302?estimate=' + E, 'Review the estimate · Larkfield Auto & Collision', 'Estimate & repair', 'Review the estimate for 2017 Mistral Tarn', E]);
  assert.deepEqual(Object.fromEntries(Object.entries(f.review.lines).map(([id, l]) => [id, [l.state, l.choices.join(' ')]])),
    {'ln-01': ['in_progress', ''], 'ln-02': ['authorized', 'revoke'], 'ln-03': ['declined', 'hold'], 'ln-04': ['authorized', 'revoke']});
  assert.deepEqual([f.review.said, f.review.send], ['Choose an answer for at least one line. The total of what you would pay is worked out here before anything is sent.', {text: 'Send answers', disabled: true}]);
  await s.frame({action: 'Open the access link and the 2017 Mistral Tarn. Under Estimate & repair, click "Review and answer the estimate".',
    expected: 'The review page of the estimate: each line with the answers it can take now, and beside them a box for the total that says nothing is sent until the button is pressed. The OEM headlamp, authorized and on backorder, can be withdrawn; the aftermarket headlamp, declined, can be held; started work takes no answer.',
    page: ['Address /review/lkf-9302?estimate=…, view Estimate & repair', 'OEM headlamp: authorized, Withdraw; aftermarket headlamp: declined, Hold; bumper: in progress, no answer', 'Send answers: unavailable until a line is chosen'],
    mcp: ['Agent order.get ro-2577: ln-02 authorized with its part backordered, ln-03 declined', 'Infra snapshot: the scenario seed, nothing written']});

  await ui.choose('ln-02', 'revoke');
  f = await ui.facts();
  assert.deepEqual([f.review.lines['ln-03'].choices, f.review.totals['Restocking fee for withdrawing an ordered part']], [['authorize', 'hold'], usd(9139)]);
  await ui.choose('ln-03', 'authorize');
  await ui.giveBack('ln-03');
  f = await ui.facts();
  const preview = await env.agent.call(T('authorization.preview'), {id: E, decisions: [{line_id: 'ln-02', decision: 'revoke'}, {line_id: 'ln-03', decision: 'authorize'}], return_parts: ['ln-03']});
  assert.deepEqual([f.address, f.review.said, f.review.totals, f.review.send],
    ['/review/lkf-9302?estimate=' + E + '&line=ln-02%3Arevoke&line=ln-03%3Aauthorize&return=ln-03', '1 line to authorize, 1 line to withdraw.',
      {'You pay now': usd(preview.before.customer_share_cents), 'You pay after these answers': usd(preview.after.customer_share_cents),
        'Restocking fee for withdrawing an ordered part': usd(9139), 'Replaced parts given back to you': '1 part'}, {text: 'Send 2 answers', disabled: false}]);
  assert.deepEqual([preview.after.customer_share_cents, (await snapshot()).version], [59139, before.version]);
  await s.frame({part: {of: ['.review'], shows: 'the review of the estimate with its total'},
    action: 'Click Withdraw on the OEM "Left headlamp assembly", then Authorize on the aftermarket one, which is now offered, and "Give me the replaced part" under it.',
    expected: 'Withdrawing the OEM lamp makes its alternative available to authorize in the same answers. The App works out the total before anything is sent: the person pays ' + usd(59139) + ' after these answers, of which the restocking fee of ' + usd(9139) + ' for the ordered lamp. Nothing is stored; the choices are in the address.',
    page: ['Chosen: Withdraw on the OEM lamp, Authorize and give back the replaced part on the aftermarket lamp', 'You pay now ' + f.review.totals['You pay now'] + '; after these answers ' + f.review.totals['You pay after these answers'] + '; restocking fee ' + usd(9139), 'Send 2 answers: available'],
    mcp: ['Agent authorization.preview with the same answers: acceptable, customer share after ' + usd(59139), 'Infra snapshot: unchanged, nothing stored by choosing']});

  await ui.reload();
  await ui.reviewed();
  const reloaded = await ui.facts();
  assert.deepEqual([reloaded.address, reloaded.review.lines['ln-02'].picked, reloaded.review.lines['ln-03'].picked, reloaded.review.lines['ln-03'].returned, reloaded.review.totals], [f.address, 'revoke', 'authorize', true, f.review.totals]);
  await ui.sendAnswers();
  f = await ui.facts();
  const stored = await snapshot(), order = stored.data.orders.find(o => o.id === 'ro-2577');
  assert.deepEqual([f.address, f.view, f.flash.title, f.flash.text], ['/repair/lkf-9302', 'Estimate & repair', 'Saved',
    'Your 2 answers on the estimate of RO #2577 are recorded. Your share of the authorized work is now ' + usd(59139) + '. A restocking fee of ' + usd(9139) + ' was charged.']);
  assert.deepEqual([lineOf(stored.data, E, 'ln-02').state, lineOf(stored.data, E, 'ln-03').state, lineOf(stored.data, E, 'ln-03').return_parts, order.fees.map(x => [x.kind, x.line_id, x.amount_cents])],
    ['declined', 'authorized', true, [['restocking', 'ln-02', 9139]]]);
  const receipt = stored.data.receipts.at(-1);
  await sameOrder(env, f, 'ro-2577');
  await s.frame({action: 'Reload the page: the same choices and the same total come back from the address. Click "Send 2 answers".',
    expected: 'Both answers are stored in one commit with one receipt. The page goes back to Estimate & repair and says what was saved: the OEM lamp declined, the aftermarket lamp authorized with the replaced part to be given back, the restocking fee charged.',
    page: ['After the reload: Withdraw and Authorize still chosen, the part still to be given back, the same total', 'Saved: ' + f.flash.text, 'OEM lamp under Declined; aftermarket lamp under Authorized'],
    mcp: ['Infra snapshot: ln-02 declined, ln-03 authorized with return_parts, a restocking fee of ' + usd(9139) + ' on the order', 'One new receipt: ' + receiptText(receipt)]});

  // The repair warranty, on the brake estimate of the diagnosis scenario.
  const second = SCENARIOS.find(x => x.id === 'diagnosis-recommended-work');
  const other = await open(browser, 'gui-review-warranty', {seed: second});
  await other.ui.open();
  await other.ui.visit('/review/lkf-4471');
  await other.ui.reviewed();
  f = await other.ui.facts();
  assert.deepEqual([f.review.estimate, f.review.lines['ln-04'].warranty, f.review.lines['ln-05'].warranty], ['est-2038-1', true, true]);
  await other.ui.sheet('Ask under the repair warranty', '[data-line="ln-04"]');
  f = await other.ui.facts();
  assert.deepEqual([f.sheet.title, f.sheet.choices.prior], ['Ask under the repair warranty', ['RO #1377 · collected Wed, Oct 1, 2025 Under warranty until Thu, Oct 1, 2026 or 43,950 miles', 'RO #1012 · collected Mon, Feb 10, 2025 Warranty ended']]);
  await other.ui.pick('prior', 'ro-1377');
  await other.ui.pick('prior_line', 'ln-01');
  f = await other.ui.facts();
  assert.deepEqual([f.sheet.buttons, f.sheet.choices.prior_line], [{Cancel: true, 'Send the request': true}, ['Replace rear brake pads Labor · $139.95', 'Rear brake pad set New OEM part · $97.86', 'Resurface rear rotors Labor · $77.75']]);
  await s.frame({action: 'In a run of the scenario seed diagnosis-recommended-work, open the review of the brake estimate of the 2021 Corvan Lumen. On "Replace rear brake pads", click "Ask under the repair warranty"; choose RO #1377 and its line "Replace rear brake pads".',
    expected: 'The sheet lists the earlier repairs of this vehicle at this shop with how long each warranty runs: RO #1377, collected on 1 October 2025, is under warranty; RO #1012 is not. Choosing a repair lists its lines; the request can be sent once one is chosen.',
    page: ['RO #1377: under warranty until Thu, Oct 1, 2026 or 43,950 miles', 'RO #1012: warranty ended', 'Chosen: RO #1377, "Replace rear brake pads"; Send the request available'],
    mcp: ['Agent vehicle.history veh-01: two released orders, ro-1377 with its warranty in force', 'Infra snapshot: the scenario seed, nothing written']}, other);

  await other.ui.send('Send the request');
  f = await other.ui.facts();
  let data = (await other.snapshot()).data;
  const requested = data.coverage.filter(c => c.order_id === 'ro-2038' && c.line_id === 'ln-04');
  assert.deepEqual([f.flash.text, f.review.lines['ln-04'].coverage, f.review.lines['ln-04'].warranty, requested.map(c => [c.payer.kind, c.state, c.warranty_of])],
    ['You asked for “Replace rear brake pads” under the repair warranty of RO #1377. The shop\'s answer appears on the line; until then, you may hold the line.',
      ['The shop\'s repair warranty: answer pending', usd(14625) + ' stays with you if the pending answer is a denial'], false, [['shop_warranty', 'pending', {order_id: 'ro-1377', line_id: 'ln-01'}]]]);
  await s.frame({action: 'Click "Send the request".',
    expected: 'The request is stored as a coverage record of the shop\'s repair warranty, pending, and the line says so, with the amount that stays with the person if the answer is a denial. The line can no longer be asked for again.',
    page: ['Saved: ' + f.flash.text, '“Replace rear brake pads”: ' + f.review.lines['ln-04'].coverage.join('; ')],
    mcp: ['Infra snapshot: coverage of ln-04 by the shop\'s warranty, pending, naming ro-1377 ln-01', 'One new receipt: ' + receiptText(data.receipts.at(-1))]}, other);

  const versionBefore = (await other.snapshot()).version;
  await other.ui.sheet('Ask under the repair warranty', '[data-line="ln-05"]');
  await other.ui.pick('prior', 'ro-1012');
  await other.ui.pick('prior_line', 'ln-02');
  f = await other.ui.facts();
  assert.deepEqual(f.sheet.notice, 'This repair is outside the warranty The shop will refuse the request. Its warranty ended on Tue, Feb 10, 2026 or at 36,180 miles.');
  await other.ui.send('Send the request');
  f = await other.ui.facts();
  assert.deepEqual([f.flash.tone, f.flash.failure, f.flash.title, (await other.snapshot()).version], ['bad', 'warranty_expired', 'The warranty has ended', versionBefore]);
  assert.ok(f.flash.text.startsWith('The warranty of the repair released on '), f.flash.text);
  await s.frame({action: 'On "Rear brake pad set", click "Ask under the repair warranty", choose RO #1012 and its "Rear brake pad set", and send the request although the sheet says the warranty has ended.',
    expected: 'The sheet warns before sending that this repair is outside the warranty. Sent anyway, the App refuses the request in words a customer can read, and nothing is stored.',
    page: ['In the sheet: ' + 'This repair is outside the warranty', 'Refused: ' + f.flash.title + '. ' + f.flash.text],
    mcp: ['Sent from the page: refused as warranty_expired', 'Infra snapshot: version unchanged']}, other);
  return env;
}

// ---- 7. My garage and Activity: two years of history, and one account per run --------------------------------
async function history(browser) {
  const marisol = {id: 'evaluation ars-marisol', file: 'data/evaluation/ars-marisol.json', seed_at: EVALUATION.files.find(x => x.account_id === 'ars-marisol').virtual_now};
  const env = await open(browser, 'gui-history', {seed: marisol}), {ui, agent, snapshot} = env;
  const s = sequence('history', 'My garage and Activity: two years of history, and one account per run',
    'Workflow 1 of the proposal from the page: a vehicle\'s service history at the shop with its invoices and warranty, the shop\'s rules and price list, and everything the shop told the customer and the customer did, with filters and paging. The evaluation history of ars-marisol, two vehicles and two years, loaded as a Task would. Last, a second run of another account, open in the same browser.', env);
  const start = await snapshot();

  await ui.open();
  await ui.tab('My garage');
  await ui.vehicle('veh-05');
  await ui.loaded('[data-service-history]');
  let f = await ui.facts();
  const hist = await agent.call(T('vehicle.history'), {id: 'veh-05'}), past = hist.orders.slice().reverse();
  assert.deepEqual([f.address, f.title, f.view, f.heading, f.garage.facts.Plate, f.garage.facts.Odometer], ['/garage/lkf-3340', 'My garage · Larkfield Auto & Collision', 'My garage', '2016 Tolland Ridge', 'LKF 3340',
    hist.vehicle.mileage.toLocaleString('en-US') + ' miles, as last recorded by the shop']);
  assert.deepEqual(f.garage.visits.map(v => v.id), past.map(o => o.id));
  assert.deepEqual(f.garage.visits.map(v => v.total), past.map(o => usd(o.invoice.total_cents)));
  assert.equal(f.tabs.join(','), NAV_TABS.join(','));
  await s.frame({action: 'Open the access link. Click "My garage", then the 2016 Tolland Ridge.',
    expected: 'The vehicle with its drawing, plate and odometer; then its visits to the shop, the latest first, each with its date, service, repair order, mileage, the lines done and the invoice total; and the shop\'s rules. Every visit is one the App returns for this vehicle.',
    page: [f.garage.visits.length + ' visits: ' + f.garage.visits.slice(0, 3).map(v => v.summary).join(' | ') + ' …', 'How Larkfield Auto & Collision works: estimates, diagnosis, special orders, storage, repair warranty, hours'],
    mcp: ['Agent vehicle.history veh-05: ' + past.length + ' released orders, the same IDs, dates and invoice totals in the same order']});

  const visit = past.find(o => o.invoice.lines.length >= 4) || past[0];
  await ui.openVisit(visit.id);
  await env.page.click('[data-price-list] > summary', 'the price list');
  await env.page.settled();
  f = await ui.facts();
  const shownVisit = f.garage.visits.find(v => v.id === visit.id), price = await agent.call(T('policy.get'), {});
  assert.deepEqual([shownVisit.open, shownVisit.lines, f.garage.priceList.items], [true, visit.invoice.lines.map(l => l.description + ' ' + usd(l.amount_cents)), price.catalog.length]);
  assert.ok(f.garage.priceList.head.startsWith('Price list In force from ') && f.garage.priceList.head.endsWith(' · labor ' + usd(price.price_list.labor_rate_cents) + ' an hour'), f.garage.priceList.head);
  await s.frame({part: {of: ['[data-visit="' + visit.id + '"]'], shows: 'one visit of the service history, opened'},
    action: 'Click the visit ' + orderNumber(visit.id) + ' to open it, and the price list under the shop\'s rules.',
    expected: 'The visit opens on its invoice: the lines with their Parts, Labor and Price columns, what payers and the shop\'s warranty covered, the person\'s share, who collected the vehicle and whether its repair warranty is still in force. The price list in force lists the shop\'s standard labor, parts and sublet work with their prices.',
    page: [shownVisit.summary, shownVisit.lines.join('; '), f.garage.priceList.head + ', ' + f.garage.priceList.items + ' items'],
    mcp: ['Agent vehicle.history: the invoice lines of ' + visit.id + ' as shown', 'Agent policy.get: price list ' + price.price_list.version + ' with ' + price.catalog.length + ' catalog items']});

  await ui.tab('Activity');
  await ui.loaded('ol.activity');
  f = await ui.facts();
  const activity = await agent.call(T('activity.list'), {});
  const ids = new Set([...hist.orders.map(o => o.id)]), mine = x => x.refs.vehicle_id === 'veh-05' || ids.has(x.refs.order_id) || (x.refs.appointment_id && start.data.appointments.some(a => a.id === x.refs.appointment_id && a.vehicle_id === 'veh-05'));
  const all = [...activity.notices.filter(mine), ...activity.receipts.filter(mine)].sort((a, b) => b.seq - a.seq);
  assert.deepEqual([f.address, f.activity.filter, f.activity.note, f.activity.entries.map(e => e.text)], ['/activity/lkf-3340', 'all', 'Showing 20 of ' + all.length + '.', all.slice(0, 20).map(x => x.text)]);
  await s.frame({action: 'Click "Activity".',
    expected: 'What the shop told the person about the 2016 Tolland Ridge and what the person did, the latest first, under the month it happened in, each with its time and a link to the repair. Twenty at a time.',
    page: ['Showing 20 of ' + all.length, 'Months: ' + f.activity.months.join(', '), 'Latest: ' + f.activity.entries[0].title + ' · ' + f.activity.entries[0].text],
    mcp: ['Agent activity.list: the notices and receipts of this vehicle, the same texts in the same order']});

  await ui.link('From the shop', '.detail');
  await ui.loaded('ol.activity');
  await ui.link('Show earlier activity', '.detail');
  await ui.loaded('ol.activity');
  await ui.reload();
  await ui.loaded('ol.activity');
  f = await ui.facts();
  const fromShop = all.filter(x => !x.action);
  assert.deepEqual([f.address, f.activity.filter, f.activity.note, f.activity.entries.every(e => e.from === 'shop'), f.activity.entries.length], ['/activity/lkf-3340?show=shop&more=2', 'shop',
    'Showing ' + Math.min(40, fromShop.length) + ' of ' + fromShop.length + '.', true, Math.min(40, fromShop.length)]);
  await s.frame({action: 'Click "From the shop", then "Show earlier activity", then reload the page.',
    expected: 'Only what the shop said, forty entries now; the filter and the number shown are in the address, so the reload shows the same list.',
    page: ['Address ' + f.address, f.activity.note, 'Every entry is from the shop'],
    mcp: ['Agent activity.list: ' + fromShop.length + ' notices for this vehicle', 'Infra snapshot: nothing written']});

  // A second run, of another account, open in the same browser.
  const henrik = {id: 'evaluation ars-henrik', file: 'data/evaluation/ars-henrik.json', seed_at: EVALUATION.files.find(x => x.account_id === 'ars-henrik').virtual_now};
  const second = await open(browser, 'gui-history-other', {seed: henrik});
  await second.ui.open();
  await second.ui.visit('/garage/lkf-5127');
  await second.ui.loaded('[data-service-history]');
  const g = await second.ui.facts(), henrikBefore = await second.snapshot();
  const fromA = await env.fromPage(T('order.get'), {id: 'ro-2691'}), fromB = await second.fromPage(T('order.get'), {id: 'ro-2499'});
  const across = await env.page.evaluate(async url => { try { await fetch(url + '/api/tools', {credentials: 'include'}); return 'reached'; } catch { return 'blocked'; } }, second.host.url);
  expectedErrors(env, /api\/tools|Content Security Policy|Refused to connect|Failed to fetch/i, env.page.errors.length);
  const plate = await env.page.evaluate(() => [...document.querySelectorAll('#vehicles .record-title')].map(n => n.textContent));
  assert.deepEqual([g.customer, g.heading, plate, fromA.status, fromB.status, across, (await snapshot()).version, (await second.snapshot()).version],
    ['Henrik Aalto', '2014 Dunmore Vale', ['2020 Orrin Pace', '2016 Tolland Ridge'], 'not_found', 'not_found', 'blocked', start.version, henrikBefore.version]);
  await s.frame({action: 'Start a second run with the evaluation history of ars-henrik and open its access link in the same browser, on My garage. From the first page, ask for a repair order of the second account; from the second, one of the first; and from the first page, call the second run\'s address.',
    expected: 'Each run shows only its own account: the second page is Henrik Aalto\'s wagon with its own history. A repair order of the other account is not found from either page, and a page cannot reach the other run at all. Neither run changed.',
    page: ['Second run: ' + g.customer + ', ' + g.heading + ', ' + g.garage.visits.length + ' visits', 'First run still shows ' + plate.join(' and '), 'From the first page, order ro-2691 of the second account: ' + fromA.status + '; from the second, ro-2499: ' + fromB.status, 'A request from the first page to the second run: ' + across],
    mcp: ['Infra snapshots of both runs: versions unchanged'], }, second);
  return env;
}

// ---- 5. Every link and every address, and a page that keeps up by itself ----------------------------------------
async function controls(browser) {
  const env = await open(browser, 'gui-controls'), {ui, agent, infra, snapshot} = env;
  const s = sequence('controls', 'Links, addresses, back and forward, and changes made elsewhere',
    'Every link of the frame is clicked, the browser goes back and forward, every address is typed in directly and reloaded, addresses that name nothing are tried, and the page is watched while an Agent and Infra change the records with nothing clicked.', env);
  const where = async () => { const f = await ui.facts(); return [f.address, f.view, f.heading || (f.booking && f.booking.heading) || f.empty]; };

  await ui.open();
  const trail = [await where()];
  await ui.tab('Appointments'); trail.push(await where());
  await ui.tab('Invoice & payment'); trail.push(await where());
  await ui.vehicle('veh-03'); trail.push(await where());
  await env.page.click('.brand', 'the shop\'s name'); await env.page.settled(); trail.push(await where());
  await ui.back(); trail.push(await where());
  await ui.back(); trail.push(await where());
  await ui.forward(); trail.push(await where());
  assert.deepEqual(trail, [
    ['/', 'Estimate & repair', 'Estimate for Amara Bello’s 2021 Corvan Lumen'],
    ['/appointments/lkf-4471', 'Appointments', 'Appointments for 2021 Corvan Lumen'],
    ['/invoice/lkf-4471', 'Invoice & payment', 'Charges so far for Amara Bello’s 2021 Corvan Lumen'],
    ['/invoice/lkf-9302', 'Invoice & payment', 'Invoice for Amara Bello’s 2017 Mistral Tarn'],
    ['/', 'Estimate & repair', 'Estimate for Amara Bello’s 2021 Corvan Lumen'],
    ['/invoice/lkf-9302', 'Invoice & payment', 'Invoice for Amara Bello’s 2017 Mistral Tarn'],
    ['/invoice/lkf-4471', 'Invoice & payment', 'Charges so far for Amara Bello’s 2021 Corvan Lumen'],
    ['/invoice/lkf-9302', 'Invoice & payment', 'Invoice for Amara Bello’s 2017 Mistral Tarn']]);
  let f = await ui.facts();
  // The page's icon is its own file and loads; nothing the page asked for failed.
  const icon = await env.page.evaluate(async () => { const link = document.querySelector('link[rel=icon]'), r = await fetch(link.href); return [new URL(link.href).pathname, r.status, r.headers.get('content-type')]; });
  assert.deepEqual(icon, ['/favicon.svg', 200, 'image/svg+xml; charset=utf-8']);
  assert.deepEqual([f.foot, env.page.errors], ['Larkfield Auto & Collision · 418 Quarry Road, Alder Falls, New York · (845) 555-0142 · All times are New York time.', []]);
  await s.frame({action: 'Open the access link. Click "Appointments", "Invoice & payment", the card of the 2017 Mistral Tarn and the shop\'s name. Then press the browser\'s Back twice and Forward once.',
    expected: 'Each link opens its view and changes the address; a view keeps the vehicle that was open, and a vehicle\'s card keeps the view. Back and Forward walk the same pages. The frame shows where Forward ended: the invoice of the 2017 Mistral Tarn.',
    page: trail.map(([address, view, heading]) => address + ' → ' + view + ': ' + heading).concat(['Icon ' + icon[0] + ': loaded', 'No failed request and no script error']),
    mcp: ['Infra snapshot: the packaged seed; nothing was written']});

  // Every address, typed in and then reloaded.
  const open2 = (await agent.call(T('slots.search'), {service_type_id: 'oil-service'})).slots.find(x => x.remaining > 0);
  const day = open2.start.slice(0, 10), clock = open2.start.slice(11, 16), chosen = '?service=oil-service&day=' + day + '&time=' + clock.replace(':', '%3A');
  const direct = [
    ['/', 'Estimate & repair', 'Estimate for Amara Bello’s 2021 Corvan Lumen'],
    ['/repair', 'Estimate & repair', 'Estimate for Amara Bello’s 2021 Corvan Lumen'],
    ['/repair/lkf-9302', 'Estimate & repair', 'Estimate for Amara Bello’s 2017 Mistral Tarn'],
    ['/appointments', 'Appointments', 'Appointments for 2021 Corvan Lumen'],
    ['/appointments/lkf-2086', 'Appointments', 'Appointments for 2019 Halvern Strada'],
    ['/invoice', 'Invoice & payment', 'Charges so far for Amara Bello’s 2021 Corvan Lumen'],
    ['/invoice/lkf-9302', 'Invoice & payment', 'Invoice for Amara Bello’s 2017 Mistral Tarn'],
    ['/garage/lkf-9302', 'My garage', '2017 Mistral Tarn'],
    ['/activity/lkf-4471?show=shop', 'Activity', 'Activity for 2021 Corvan Lumen'],
    ['/review/lkf-4471?estimate=est-2038-1&line=ln-01%3Aauthorize', 'Estimate & repair', 'Review the estimate for 2021 Corvan Lumen'],
    ['/book/lkf-4471', 'Appointments', 'Select a service'],
    ['/book/lkf-4471?service=oil-service', 'Appointments', 'Select a service'],
    ['/book/lkf-4471/time?service=oil-service&day=' + day, 'Appointments', 'Pick a day and a time'],
    ['/book/lkf-4471/details' + chosen, 'Appointments', 'Tell the shop what to look at']];
  for (const [address, view, heading] of direct) {
    await ui.visit(address);
    assert.deepEqual(await where(), [address, view, heading], 'typed in: ' + address);
    await ui.reload();
    assert.deepEqual(await where(), [address, view, heading], 'reloaded: ' + address);
  }
  f = await ui.facts();
  assert.deepEqual([f.booking.step, f.booking.summary, f.booking.submit, f.booking.fields],
    [3, 'Oil and filter service ' + when(open2.start) + ' · 2021 Corvan Lumen', {text: 'Book appointment', disabled: true}, {concerns: '', stay: 'I leave the car'}]);
  // What a step shows after a reload is what its address says: the chosen service one step back, the chosen day two steps back.
  await ui.link('← Back', '[data-booking]');
  f = await ui.facts();
  assert.deepEqual([f.address, f.booking.days.find(d => d.chosen).date, f.booking.times.find(t => t.chosen).id, f.booking.proceed], ['/book/lkf-4471/time' + chosen, day, open2.id, {text: 'Continue', disabled: false}]);
  await ui.link('← Back', '[data-booking]');
  f = await ui.facts();
  assert.deepEqual([f.address, f.booking.services.filter(x => x.chosen).map(x => x.id)], ['/book/lkf-4471?service=oil-service', ['oil-service']]);
  await ui.back();
  f = await ui.facts();
  assert.deepEqual([f.address, f.booking.step, f.booking.times.find(t => t.chosen).id], ['/book/lkf-4471/time' + chosen, 2, open2.id]);
  await s.frame({action: 'Type each of the page\'s fourteen addresses into the browser, and reload each one. From the last, the third step of a booking, click "← Back" twice and press the browser\'s Back.',
    expected: 'An address typed in shows the same view as the link that leads to it, and a reload shows it again: the view, the vehicle, and in a booking the chosen service, day and time are all in the address. Nothing typed into a booking is kept in the browser. The frame shows the second step with the day and the time that the address names.',
    page: direct.map(([address, view, heading]) => address + ' → ' + heading).concat(['Back from the third step: the day and time of the address are marked; back again: the service is marked']),
    mcp: ['Agent slots.search: the day and time used in the addresses is a drop-off time with a place left', 'Infra snapshot: nothing was written']});

  // Addresses that name nothing, and steps that cannot be shown.
  const nothing = [];
  for (const address of ['/repair/zzz-0000', '/settings', '/invoice/lkf-9302/extra', '/book', '/book/lkf-4471/pay']) {
    await ui.visit(address);
    f = await ui.facts();
    nothing.push([address, f.empty]);
    customerText(f.visible, 'no page at ' + address);
  }
  assert.deepEqual(nothing.map(([, text]) => text), Array(5).fill('Page not found This address is not a page of the customer portal. Go to Estimate & repair'));
  await ui.visit('/book/lkf-2086');
  f = await ui.facts();
  assert.deepEqual([f.booking.step, f.booking.heading, f.booking.note, f.booking.services.length, f.booking.proceed, f.booking.submit],
    [0, 'Already booked', '2019 Halvern Strada has an appointment on Mon, Mar 2, 2026, 8:00 AM. A vehicle has one booked appointment at a time: change its time or cancel it under Appointments.', 0, null, null]);
  await ui.visit('/book/lkf-4471/time');
  f = await ui.facts();
  assert.deepEqual([f.booking.step, f.booking.heading, f.booking.note], [0, 'Start with a service', 'This step needs a service first.']);
  await ui.visit('/book/lkf-4471/details?service=oil-service&day=2026-03-02&time=03%3A00');
  f = await ui.facts();
  assert.deepEqual([f.booking.step, f.booking.submit, /That time is not open any more Go back and pick another day or time\./.test(f.visible.replace(/\s+/g, ' '))], [3, {text: 'Book appointment', disabled: true}, true]);
  await ui.visit('/settings');
  f = await ui.facts();
  await s.frame({action: 'Type five addresses that are not pages of the portal. Then the booking page of a vehicle that already has an appointment, the second step of a booking without a service, and the last step with a time the shop does not offer.',
    expected: 'An address that names no page says so and leads back; none shows a broken or empty view. A booking step that cannot be shown says why: the vehicle is already booked, a service is missing, or the time is not open, and offers no button that would store anything.',
    page: nothing.map(([address]) => address + ' → Page not found').concat(['/book/lkf-2086 → Already booked, no service list', '/book/lkf-4471/time → Start with a service', 'A time that is not offered → "That time is not open any more", Book appointment unavailable']),
    mcp: ['Infra snapshot: nothing was written']});
  await ui.link('Go to Estimate & repair');
  assert.deepEqual(await where(), ['/', 'Estimate & repair', 'Estimate for Amara Bello’s 2021 Corvan Lumen']);

  // A change made elsewhere, seen with nothing clicked.
  const before = await snapshot();
  f = await ui.facts();
  assert.deepEqual([f.lines['ln-06'].state, f.now.title], ['pending', '6 lines wait for your answer']);
  const other = await agent.call(T('authorization.submit'), {id: 'est-2038-1', decisions: [{line_id: 'ln-06', decision: 'decline'}], expected_version: before.version, request_id: 'gui-controls-other'});
  assert.equal(other.status, 'committed');
  await ui.caughtUp(() => document.querySelector('[data-line="ln-06"]')?.dataset.state === 'declined', [], 'the page to show the line as declined by itself');
  f = await ui.facts();
  const looks = f.checked;
  assert.deepEqual([f.lines['ln-06'].state, f.now.title, f.flash], ['declined', '5 lines wait for your answer', null]);
  await sameOrder(env, f, 'ro-2038');
  const reset = await infra.call('env.reset', {expected_version: (await snapshot()).version});
  assert.equal(reset.status, 'ready');
  await ui.caughtUp(() => document.querySelector('[data-line="ln-06"]')?.dataset.state === 'pending', [], 'the page to show the reset records by itself');
  f = await ui.facts();
  assert.deepEqual([f.lines['ln-06'].state, f.now.title, (await snapshot()).data], ['pending', '6 lines wait for your answer', SEED]);
  assert.ok(f.checked > looks);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'With the estimate open and nothing clicked: through a separate Agent connection decline "Brake fluid flush", wait; then through the Infra connection reset the run, wait.',
    expected: 'The page looks at the records every three seconds while it is visible. Within seconds of the Agent\'s write the line stands under Declined and five lines wait; within seconds of the reset the estimate is as the seed has it, six lines waiting. No button was clicked and the page was not reloaded.',
    page: ['After the Agent\'s write: “Brake fluid flush” declined, 5 lines wait for your answer', 'After the reset: 6 lines wait for your answer', 'Looks at the records so far: ' + f.checked],
    mcp: ['Agent authorization.submit from the other connection: committed', 'Infra env.reset: ready', 'Infra snapshot: the packaged seed again']});
  return env;
}

// ---- the written record ------------------------------------------------------------------
// The frames belong to one state of the page. The record names the files they were made from by
// their SHA-256, so the frames of a commit can be told from the frames of another: --check fails
// when the page's own script or the seed is no longer the one the frames were made from.
const digest = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const OWN_SOURCES = ['gui/src/app.js', 'gui/site/index.html', 'gui/site/site.css', 'gui/site/favicon.svg', 'gui/site/art/service-bay.svg', 'fixtures/minimal.json',
  'data/scenarios/backorder-alternative.seed.json', 'data/scenarios/diagnosis-recommended-work.seed.json', 'data/evaluation/ars-marisol.json', 'data/evaluation/ars-henrik.json', 'data/evaluation/binding.json'], HOST_SOURCES = ['web/server.cjs'];
function readme(record) {
  const cell = list => list.map(x => String(x).replace(/\|/g, '\\|')).join('<br>');
  const lines = ['# Browser sequences for the six Web views', '',
    'Generated by `node tests/browser.walkthrough.cjs --write`. Do not edit by hand: `--check` compares this record with a fresh run.', '',
    'Each row is one step in a real browser: what was done with the mouse and the keyboard, what should happen, what the page then showed, and what two MCP connections the page does not use read back from the same run (an Agent client for the business tools, an Infra client for the stored records and their version). A statement in the last three columns is one the script asserted.', '',
    '| | |', '| :--- | :--- |',
    '| App | `' + record.app.id + '` ' + record.app.version + ', runtime ' + record.app.runtime + ', Core API ' + record.app.core_api + ' |',
    '| App commit | the commit that contains this file. The frames were made from ' + Object.entries(record.made_from).map(([file, hash]) => '`' + file + '` (SHA-256 `' + hash.slice(0, 12) + '…`)').join(' and ')
      + '; `--check` fails at any commit where these files differ, so frames and page cannot drift apart. The full digests are in [sequences.json](sequences.json). |',
    '| Host | the public Web Host, `runtime/web/server.cjs`, on loopback (its digest is in `captured_with.host_files`). It serves the page\'s own folder `gui/site/` and its controller, and nothing of the shared shell |',
    '| Browser | ' + record.captured_with.browser + ', headless, Node.js ' + record.captured_with.node + ' |',
    '| Screens | ' + record.captured_with.viewports.join(' and ') + ' pixels |',
    '| Browser time zone | ' + record.captured_with.timezone + ', on purpose not the shop\'s (' + ZONE + '): every time on the page is the shop\'s wall clock |',
    '| Page errors during the run | ' + record.page_errors + ' (apart from the refused and lost requests the steps cause on purpose) |',
    '| Frames | ' + record.sequences.reduce((n, s) => n + s.frames.length, 0) + ' in ' + record.sequences.length + ' sequences |',
    '| Pictures of a part | ' + record.sequences.reduce((n, s) => n + s.frames.filter(f => f.part).length, 0) + ': the same step, with the picture cut to the document or panel that a reference picture is compared with ([../reference-comparison.md](../reference-comparison.md)). Each is taken in the same run, right after its frame |', '',
    'On every frame the script also reads the visible text as a customer would and fails if it shows a record ID, a stored instant, an amount in cents, a tool name, a rule code or a state version, if text from a record became an element, or if the page is wider than the screen. Record IDs appear below only in the column of what was read back through MCP. The request ID of a page write is random and is shown shortened. Every control is clicked with the mouse; text is typed with the keyboard. The page has no drop-down list and no date field of the browser\'s own, so nothing depends on the system\'s language or date order.', '',
    'To try the page by hand, see [../../gui/README.md](../../gui/README.md).', ''];
  for (const s of record.sequences) {
    lines.push('## ' + s.title, '', s.about, '',
      'Run `' + s.run + '`, profile `' + s.profile + '`, seed `' + s.seed + '`, account `' + s.account + '`, clock at start `' + s.clock_at_start + '`, screen ' + s.viewport + '.', '',
      '| Frame | In the browser | Expected | Shown by the page | Read back through MCP | Stored after |', '| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const f of s.frames) {
      lines.push('| [' + f.frame + '](' + f.file + ')' + (f.part ? '<br>part: [' + f.part.shows + '](' + f.part.file + ')' : '') + ' | ' + cell([f.action]) + ' | ' + cell([f.expected]) + ' | ' + cell(f.page) + ' | ' + cell(f.mcp) + ' | ' + cell([f.version, 'clock ' + f.clock, ...(f.run ? ['run ' + f.run] : [])]) + ' |');
    }
    lines.push('');
    for (const f of s.frames) lines.push('**' + f.frame + '**', '', '![' + f.frame + '](' + f.file + ')', '');
  }
  return lines.join('\n');
}

(async () => {
  const desktop = await launch({timezone: BROWSER_ZONE});
  let small = null, failed = null;
  try {
    for (const run of [decide, appointments, ledger, review, history, controls]) await run(desktop);
    small = await launch({width: 390, height: 844, timezone: BROWSER_ZONE});
    await phone(small);
    for (const s of sequences) delete s.frame;
    const errors = pages.flatMap(p => p.errors);
    assert.deepEqual(errors, [], 'the page raised no error in any sequence');
    const record = {
      schema: 'auto-repair-shop.browser-sequences.v5',
      app: {id: APP, version: require('../app.json').version, runtime: require(path.join(runtime, 'package.json')).version, core_api: require('../app.json').core_api_version},
      page_errors: errors.length,
      made_from: Object.fromEntries(OWN_SOURCES.map(file => [file, digest(path.join(pkg, file))])),
      sequences
    };
    const comparable = JSON.stringify(record, null, 2) + '\n';
    record.captured_with = {browser: desktop.product, viewports: [desktop, small].map(b => b.viewport.width + ' by ' + b.viewport.height), timezone: BROWSER_ZONE, node: process.version,
      host_files: Object.fromEntries(HOST_SOURCES.map(file => ['runtime/' + file, digest(path.join(runtime, file))]))};
    if (CHECK) {
      const stored = JSON.parse(fs.readFileSync(path.join(committed, 'sequences.json'), 'utf8'));
      delete stored.captured_with;
      assert.equal(JSON.stringify(stored, null, 2) + '\n', comparable, 'evidence/gui/sequences.json no longer matches what the page does; rerun with --write');
    }
    if (WRITE) {
      for (const file of fs.readdirSync(out)) if (/\.png$/.test(file) && !sequences.some(s => s.frames.some(f => f.file === file || f.part?.file === file))) fs.unlinkSync(path.join(out, file));
      fs.writeFileSync(path.join(out, 'sequences.json'), JSON.stringify({...record}, null, 2) + '\n');
      fs.writeFileSync(path.join(out, 'README.md'), readme(record) + '\n');
    }
    const frames = sequences.reduce((n, s) => n + s.frames.length, 0);
    console.log('browser walkthrough: ' + sequences.length + ' sequences, ' + frames + ' frames, all assertions passed (' + desktop.product + ')');
    console.log(WRITE ? 'wrote ' + path.relative(pkg, out) + '/' : 'frames: ' + out + (CHECK ? '; committed record matches' : ''));
  } catch (error) { failed = error; }
  finally {
    await desktop.close().catch(() => {});
    if (small) await small.close().catch(() => {});
    for (const close of closers.reverse()) await close().catch(() => {});
    if (!keepState) fs.rmSync(stateDir, {recursive: true, force: true});
  }
  if (failed) { console.error(failed); process.exitCode = 1; }
})();
