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
//   node tests/browser.walkthrough.cjs            run the checks; frames go to a temporary directory
//   node tests/browser.walkthrough.cjs --check    also require evidence/gui/sequences.json to match this run
//   node tests/browser.walkthrough.cjs --write    rewrite evidence/gui/ (frames, sequences.json, README.md)
//
// Needs the public checkout (or PALE_RUNTIME_ROOT) and an installed Chrome,
// Chromium or Edge (or ARS_BROWSER); see tests/support-browser.cjs. Nothing is
// installed or downloaded. Run state goes to a temporary directory, or to a new
// subdirectory of ARS_STATE_DIR when that is set.
const assert = require('node:assert/strict');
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
const usd = cents => new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'}).format(cents / 100);
const event = (event_id, at, operation, payload) => ({event_id, at, operation: T(operation), payload});
const CHECK_IN = read('examples/scenario.json');   // the proposal's evt-0001: it names only veh-02

// ---- one run: a Web Host, the page, and two MCP connections the page does not use -------
const closers = [], pages = [];
async function open(browser, run, {profile = 'sandbox'} = {}) {
  const host = await start({app: APP, registry, run, stateDir, profile});
  closers.push(() => host.close());
  const connect = async role => {
    const client = new Client(APP, role, run, stateDir, 'ars-browser-check', {registry});
    closers.push(() => client.close());
    await client.initialize();
    return client;
  };
  const infra = await connect('infra'), agent = await connect('agent');
  const page = await browser.newPage();
  pages.push(page);
  const snapshot = async () => { const s = await infra.call('env.snapshot'); return {version: s.version, now: s.snapshot.virtual_now, data: s.snapshot.data}; };
  const apply = async envelope => infra.call('env.apply_event', {event: envelope, expected_version: (await snapshot()).version});
  const advance = async to => infra.call('env.advance_time', {virtual_now: to, expected_version: (await snapshot()).version, request_id: 'browser-clock-' + to});
  // What the page shows, read from the document.
  const facts = () => page.evaluate(() => {
    const text = node => node ? node.innerText.replace(/\s+/g, ' ').trim() : null;
    const pair = line => [text(line.children[0]), text(line.children[1])];
    const pairs = scope => scope ? Object.fromEntries([...scope.querySelectorAll(':scope > .metadata-line')].map(pair)) : {};
    const buttons = scope => scope ? [...scope.querySelectorAll('button')].map(b => b.textContent) : [];
    const status = document.querySelector('#status'), detail = document.querySelector('.detail'), dialog = document.querySelector('dialog');
    const order = detail.querySelector('[data-order]'), ledger = detail.querySelector('[data-ledger]');
    // The rows under each small heading of a view (Fees, Charges, Payers).
    const sections = {};
    for (const box of detail.querySelectorAll('article > div')) {
      let current = null;
      for (const child of box.children) {
        if (child.tagName === 'H3') current = text(child);
        else if (current && child.classList.contains('metadata-line')) (sections[current] = sections[current] || []).push(pair(child).join(': '));
      }
    }
    const preview = detail.querySelector(':scope > section.query-result');
    const field = input => input.tagName === 'SELECT' ? (input.options[input.selectedIndex]?.textContent ?? '') : input.value;
    const bottoms = [...detail.querySelectorAll('*'), ...(dialog.open ? [dialog] : [])].map(n => n.getBoundingClientRect().bottom + window.scrollY);
    return {
      view: text(document.querySelector('nav button[aria-current=page]')?.children[1]),
      status: status.textContent, error: status.dataset.error === 'true',
      nav: Object.fromEntries([...document.querySelectorAll('nav button')].map(b => [b.children[1].textContent, Number(b.children[2].textContent)])),
      rows: Object.fromEntries([...document.querySelectorAll('#records .record')].map(r => [r.dataset.recordId, text(r.querySelector('.record-subtitle'))])),
      heading: text(detail.querySelector('article h2')),
      notes: [...detail.querySelectorAll('p.muted:not([data-timeline]):not([data-entry])')].map(text),
      buttons: buttons(detail),
      writes: [...detail.querySelectorAll('[data-operation]')].map(b => b.dataset.operation),
      forms: [...new Set([...detail.querySelectorAll('[data-form]')].map(b => b.dataset.form))],
      // Repair order view.
      order: order ? {id: order.dataset.order, state: order.dataset.state, tags: [...order.querySelectorAll('.tag')].map(text), ...pairs(order)} : null,
      estimates: [...detail.querySelectorAll('[data-estimate]')].map(e => ({id: e.dataset.estimate, heading: text(e.querySelector('h3')),
        tags: [...e.querySelectorAll(':scope > .tags .tag')].map(text), ...pairs(e)})),
      lines: Object.fromEntries([...detail.querySelectorAll('[data-line]')].map(l => [l.dataset.line,
        {state: l.dataset.state, tags: [...l.querySelectorAll('.tag')].map(text), ...pairs(l), buttons: buttons(l)}])),
      timeline: [...detail.querySelectorAll('[data-timeline]')].map(text),
      // Appointments view.
      appointments: Object.fromEntries([...detail.querySelectorAll('[data-appointment]')].map(a => [a.dataset.appointment,
        {status: a.dataset.status, ...pairs(a), buttons: buttons(a), notes: [...a.querySelectorAll('p.muted')].map(text)}])),
      booking: Boolean(detail.querySelector('[data-booking]')),
      slots: [...detail.querySelectorAll('[data-slots] [data-slot]')].map(s => ({id: s.dataset.slot, start: text(s.children[0]), places: text(s.children[1]), bookable: Boolean(s.querySelector('button'))})),
      // Invoice & ledger view.
      ledger: ledger ? {order: ledger.dataset.ledger, basis: ledger.dataset.basis, tags: [...ledger.querySelectorAll('.tag')].map(text), ...pairs(ledger)} : null,
      sections, entries: [...detail.querySelectorAll('[data-entry]')].map(text),
      preview: preview ? Object.fromEntries([...preview.querySelectorAll('h4')].map(h => [text(h), text(h.nextElementSibling)])) : null,
      // The form of an operation.
      dialog: dialog.open ? {operation: dialog.dataset.operation, title: text(dialog.querySelector('h2')), submit: text(dialog.querySelector('button[type=submit]')),
        fields: Object.fromEntries([...dialog.querySelectorAll('[data-field]')].map(i => [i.dataset.field, field(i)])),
        error: dialog.querySelector('.form-error').textContent ? {code: dialog.querySelector('.form-error').dataset.code, text: dialog.querySelector('.form-error').textContent} : null} : null,
      // Text that came from a record never becomes an element.
      made: {images: document.querySelectorAll('#app img').length, scripts: document.querySelectorAll('#app script').length, bold: document.querySelectorAll('#app b').length, ran: window.__ars !== undefined},
      bottom: Math.ceil(Math.max(...bottoms))
    };
  });
  const inDialog = selector => 'dialog ' + selector;
  const ui = {
    open: async () => page.goto(host.accessUrl),
    reload: () => page.reload(),
    nav: async label => {
      await page.evaluate(l => { for (const b of document.querySelectorAll('nav button')) b.toggleAttribute('data-go', b.children[1].textContent === l); return true; }, label);
      await page.click('nav button[data-go]', 'navigation entry "' + label + '"');
      await page.settled();
    },
    select: async id => { await page.click('#records [data-record-id="' + id + '"]', 'list row ' + id); await page.settled(); },
    // A button of the view, by its exact text. `within` narrows it to one box.
    press: async (label, within = '.detail') => { await page.clickButton(label, within); await page.settled(); },
    refresh: async () => { await page.clickButton('Refresh', '.toolbar'); await page.settled(); },
    // Open the form of an operation with the button that offers it.
    form: async (label, within = '.detail') => {
      await page.clickButton(label, within);
      await page.waitFor(() => document.querySelector('dialog').open, [], 'the form to open');
    },
    // Fill one field of the open form with the keyboard.
    fill: async (name, value) => { await page.clear(inDialog('[data-field=' + name + ']')); await page.type(inDialog('[data-field=' + name + ']'), String(value)); },
    choose: (name, label) => page.choose(inDialog('[data-field=' + name + ']'), label),
    dateTime: (name, date, time) => page.typeDateTime(inDialog('[data-field=' + name + ']'), {date, time}),
    // Click the form's own button and wait for its answer: the form closes, or it shows why not.
    submit: async label => {
      await page.clickButton(label, 'dialog');
      await page.waitFor(() => !document.querySelector('dialog').open || document.querySelector('dialog .form-error').textContent !== '', [], 'the form to answer');
      await page.settled();
      if (!(await page.evaluate(() => document.querySelector('dialog').open))) {
        await page.waitFor(() => document.querySelector('#status').textContent !== 'All changes saved' || document.querySelector('#status').dataset.error === 'true', [], 'the page to say what happened');
      }
    },
    cancel: async () => { await page.clickButton('Cancel', 'dialog'); await page.waitFor(() => !document.querySelector('dialog').open, [], 'the form to close'); },
    facts
  };
  // A request the page does not offer, sent from inside the page with the page's own session.
  const fromPage = (name, args) => page.evaluate(async (name, args) => {
    const {csrf} = await (await fetch('/session')).json();
    const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name, arguments: args})});
    const body = await r.json().catch(() => ({}));
    return {http: r.status, status: body.status || null, message: body.message || body.error || null};
  }, name, args);
  return {run, profile, seed: 'fixtures/minimal.json', account: SEED.account_id, clock: CLOCK, host, infra, agent, page, ui, snapshot, apply, advance, fromPage};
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
  const s = {id, title, about, run: env.run, profile: env.profile, seed: env.seed, account: env.account, clock_at_start: env.clock, frames: []};
  sequences.push(s);
  // One frame: what was done in the browser, what should happen, what the page showed and
  // what the two independent MCP connections read back. `page` and `mcp` are lists of
  // statements this script has already asserted. `on` names another run when a step uses one.
  s.frame = async ({action, expected, page, mcp}, on = env) => {
    const number = String(s.frames.length + 1).padStart(2, '0'), file = id + '-' + number + '.png';
    const shown = await on.ui.facts(), stored = await on.snapshot();
    await on.page.evaluate(() => { window.scrollTo(0, 0); return true; });
    // An open form is shown as the browser shows it: the window, with the form over the dimmed page.
    await on.page.screenshot(path.join(out, file), shown.dialog ? 900 : Math.max(640, shown.bottom + 40));
    s.frames.push({frame: id + '-' + number, file, action, expected, page, mcp, version: versionText(stored.version), clock: stored.now, ...(on === env ? {} : {run: on.run})});
  };
  return s;
}
// The request ID a page write carried is random; everything else in a receipt is checked exactly.
const receiptText = r => { assert.match(r.request_id, /^web-[0-9a-f-]{36}$/); return r.action + ' (request ' + r.request_id.slice(0, 4) + '…, receipt ' + r.id + ')'; };
const lineOf = (data, estimateId, lineId) => data.estimates.find(e => e.id === estimateId).lines.find(l => l.id === lineId);
const DECISION_LABELS = {authorize: 'Authorize', decline: 'Decline', hold: 'Hold', revoke: 'Revoke'};
// The Repair order view shows what order.get returns for the same run: states, the decisions the App offers, shares and fees.
async function sameOrder(env, shown, id) {
  const read = await env.agent.call(T('order.get'), {id});
  assert.deepEqual([shown.order.id, shown.order.state], [read.order.id, read.order.state]);
  assert.deepEqual(shown.order.tags, [read.order.state, ...read.order.status_reasons.map(r => r.replace(/_/g, ' ')), ...(read.order.diagnostic ? ['Diagnosis visit'] : [])]);
  for (const line of read.lines) {
    const box = shown.lines[line.id];
    assert.deepEqual([box.state, box.Amount, box.buttons], [line.state, usd(line.amount_cents),
      read.order.state === 'open' ? line.open_decisions.map(d => DECISION_LABELS[d] + ' ' + line.id) : []], line.id);
    assert.ok(box['Your share'].startsWith(usd(line.customer_share_cents)), line.id + ' share');
  }
  assert.deepEqual(shown.sections.Fees || [], read.fees.map(f => f.description + ': ' + (f.waived ? 'Waived' : usd(f.amount_cents)) + (f.projected ? ' (projected until the invoice)' : '')));
  assert.equal(shown.timeline.length, read.timeline.length);
  return read;
}
// The Invoice & ledger view shows what ledger.get returns for the same run.
async function sameLedger(env, shown, id) {
  const read = await env.agent.call(T('ledger.get'), {id}), t = read.totals;
  assert.deepEqual([shown.ledger.order, shown.ledger.basis, shown.ledger['You owe now'], shown.ledger['Your share'], shown.entries.length],
    [id, t.basis, usd(t.customer_due_cents), usd(t.customer_share_cents) + ' · paid ' + usd(t.customer_paid_cents), read.entries.length]);
  assert.equal(shown.ledger['Outstanding balance'], usd(t.balance_cents) + (t.credit_cents ? ' · credit ' + usd(t.credit_cents) : ''));
  assert.equal(shown.ledger['Payers approved'], usd(t.payer_approved_cents) + ' · received ' + usd(t.payer_received_cents) + ' · still to remit ' + usd(t.payer_outstanding_cents));
  return read;
}

// ---- 1. Repair order: decide line by line ----------------------------------------------------
async function decide(browser) {
  const env = await open(browser, 'gui-decide'), {ui, agent, snapshot} = env;
  const s = sequence('decide', 'Repair order: answer an estimate line by line',
    'Repair order view. Workflow 3 of the proposal from the page: authorize, decline, hold and revoke single lines of one estimate revision, with the alternatives, the projected diagnostic fee, an independent shop event, a stale click and an expired estimate.', env);
  const E = 'est-2038-1';

  await ui.open();
  let f = await ui.facts(); const start = await snapshot();
  assert.deepEqual([f.view, Object.keys(f.rows), f.nav, f.heading, f.error], ['Repair order', ['veh-01', 'veh-03'], {'Repair order': 2, Appointments: 3, 'Invoice & ledger': 2}, '2021 Corvan Lumen', false]);
  assert.deepEqual([f.order.id, f.order.tags, f.estimates.map(e => e.heading), Object.keys(f.lines)],
    ['ro-2038', ['open', 'awaiting authorization', 'Diagnosis visit'], ['Estimate est-2038-1 · initial · $1,123.00'], ['ln-01', 'ln-02', 'ln-03', 'ln-04', 'ln-05', 'ln-06']]);
  assert.deepEqual(f.lines['ln-01'].buttons, ['Authorize ln-01', 'Decline ln-01', 'Hold ln-01']);
  assert.deepEqual([f.lines['ln-02']['Alternative of'], f.lines['ln-03']['Alternative of']], ['ln-03: only one can be authorized', 'ln-02: only one can be authorized']);
  assert.deepEqual(f.sections.Fees, ['Diagnostic fee: $145.00 (projected until the invoice)']);
  await sameOrder(env, f, 'ro-2038');
  assert.deepEqual([start.data, start.now], [SEED, CLOCK]);
  await s.frame({action: 'Open the access link the Host printed. The page opens on Repair order with the first vehicle that has one, the 2021 Corvan Lumen.',
    expected: 'The view shows repair order ro-2038 as the App holds it: open and awaiting authorization, one estimate of six pending lines, each with its amount, coverage, the customer\'s share and the decisions the App offers for it. The two brake-pad parts are marked as alternatives. The diagnostic fee is shown as a projection.',
    page: ['Views: Repair order 2, Appointments 3, Invoice & ledger 2', 'ro-2038: ' + f.order.tags.join(', '), f.estimates[0].heading + ', valid until ' + f.estimates[0]['Valid until'],
      'Six lines, all pending; on each: Authorize, Decline, Hold', 'ln-02 and ln-03: alternatives, only one can be authorized', 'Fees: ' + f.sections.Fees[0]],
    mcp: ['Infra snapshot: the stored records are the packaged seed, clock ' + CLOCK, 'Agent order.get ro-2038: the same states, amounts, shares, fee and offered decisions']});

  await ui.press('Authorize ln-01');
  f = await ui.facts(); let stored = await snapshot();
  let receipt = stored.data.receipts.at(-1);
  assert.deepEqual([f.error, f.lines['ln-01'].state, f.lines['ln-01'].buttons, f.order.tags, lineOf(stored.data, E, 'ln-01').state, receipt.action, receipt.refs.line_ids, stored.data.receipts.length],
    [false, 'authorized', ['Revoke ln-01'], ['open', 'awaiting authorization', 'work in progress', 'Diagnosis visit'], 'authorized', 'authorization.submit', ['ln-01'], SEED.receipts.length + 1]);
  assert.deepEqual(stored.version, {epoch: start.version.epoch, revision: start.version.revision + 1});
  assert.equal(f.timeline.at(-1), CLOCK + ' · ' + receipt.text);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Click "Authorize ln-01" (replace front brake pads and rotors, labor).',
    expected: 'One decision on one line is committed. The line reads authorized and now offers only Revoke; the other five lines are untouched; the order now has work the shop may start; the receipt appears in the order\'s timeline.',
    page: ['ln-01: authorized, button Revoke ln-01', 'ln-02 to ln-06: still pending', 'ro-2038: ' + f.order.tags.join(', '), 'Timeline ends with: ' + receipt.text],
    mcp: ['Infra snapshot: ln-01 authorized, decided at ' + lineOf(stored.data, E, 'ln-01').decisions[0].at, 'Receipt: ' + receiptText(receipt),
      'Version moved from revision ' + start.version.revision + ' to ' + stored.version.revision, 'Agent order.get: same states and offered decisions']});

  await ui.press('Authorize ln-03');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.lines['ln-03'].state, f.lines['ln-02'].state, f.lines['ln-02'].buttons, f.sections.Fees, lineOf(stored.data, E, 'ln-02').state],
    ['authorized', 'pending', ['Decline ln-02', 'Hold ln-02'], ['Diagnostic fee: $145.00 (projected until the invoice)'], 'pending']);
  const conflict = await agent.call(T('authorization.preview'), {id: E, decisions: [{line_id: 'ln-02', decision: 'authorize'}]});
  assert.deepEqual([conflict.acceptable, conflict.refusal.code], [false, 'alternative_conflict']);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Click "Authorize ln-03" (the aftermarket pads and rotors, the alternative of ln-02).',
    expected: 'ln-03 is authorized. Its alternative ln-02 no longer offers Authorize, because the App would refuse it; it can still be declined or held. The authorized repair lines total $455.00, below the $500.00 waiver threshold, so the diagnostic fee stays.',
    page: ['ln-03: authorized', 'ln-02: pending, buttons Decline ln-02, Hold ln-02 (no Authorize)', 'Fees: Diagnostic fee $145.00 (projected)'],
    mcp: ['Infra snapshot: ln-03 authorized, ln-02 pending', 'Agent authorization.preview of authorize ln-02: not acceptable, alternative_conflict', 'Agent order.get: ln-02 offers decline and hold only']});

  await ui.press('Authorize ln-04');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.lines['ln-04'].state, f.sections.Fees], ['authorized', ['Diagnostic fee: Waived (projected until the invoice)']]);
  await sameOrder(env, f, 'ro-2038');
  await ui.press('Hold ln-05'); await ui.press('Decline ln-06');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.lines['ln-05'].state, f.lines['ln-05'].buttons, f.lines['ln-06'].state, f.lines['ln-06'].buttons, f.order.tags],
    ['held', ['Authorize ln-05', 'Decline ln-05'], 'declined', ['Authorize ln-06', 'Hold ln-06'], ['open', 'awaiting authorization', 'work in progress', 'Diagnosis visit']]);
  assert.deepEqual(['ln-04', 'ln-05', 'ln-06'].map(id => lineOf(stored.data, E, id).state), ['authorized', 'held', 'declined']);
  assert.deepEqual(stored.data.receipts.slice(-3).map(r => r.refs.line_ids[0] + ' ' + r.details.lines[0].decision), ['ln-04 authorize', 'ln-05 hold', 'ln-06 decline']);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Click "Authorize ln-04" (rear pads, labor), then "Hold ln-05" (rear pad set) and "Decline ln-06" (brake fluid flush).',
    expected: 'Three more decisions, one receipt each. With ln-04 the authorized repair lines reach $595.00 and the diagnostic fee is projected as waived. A held line is a recorded answer: it reads held and can be authorized or declined later. A declined line can still be authorized or held.',
    page: ['Fees: Diagnostic fee Waived (projected)', 'ln-05: held, buttons Authorize ln-05, Decline ln-05', 'ln-06: declined, buttons Authorize ln-06, Hold ln-06', 'ro-2038: still awaiting authorization (ln-02 pending, ln-05 held)'],
    mcp: ['Infra snapshot: ln-04 authorized, ln-05 held, ln-06 declined', 'Last three receipts: authorize ln-04, hold ln-05, decline ln-06', 'Agent order.get: the fee is projected as waived']});

  await ui.press('Revoke ln-04');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.lines['ln-04'].state, f.lines['ln-04'].buttons, f.sections.Fees, lineOf(stored.data, E, 'ln-04').decisions.map(d => d.decision), stored.data.orders.find(o => o.id === 'ro-2038').fees],
    ['declined', ['Authorize ln-04', 'Hold ln-04'], ['Diagnostic fee: $145.00 (projected until the invoice)'], ['authorize', 'revoke'], []]);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Change of mind: click "Revoke ln-04".',
    expected: 'An authorization that has not started can be taken back. ln-04 reads declined and can be authorized again; the fee projection returns to $145.00; no restocking fee, because the line is labor.',
    page: ['ln-04: declined, buttons Authorize ln-04, Hold ln-04', 'Fees: Diagnostic fee $145.00 (projected)'],
    mcp: ['Infra snapshot: ln-04 carries both decisions, authorize then revoke', 'The order has no restocking fee']});

  const beforeReload = {facts: f, stored};
  await ui.reload();
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.lines, f.sections, f.order], [beforeReload.facts.lines, beforeReload.facts.sections, beforeReload.facts.order]);
  assert.deepEqual([stored.version, stored.data], [beforeReload.stored.version, beforeReload.stored.data], 'reloading and reading change nothing');
  await s.frame({action: 'Reload the page in the browser.',
    expected: 'The page keeps nothing of its own: after a reload it reads the App again and shows the same six lines in the same states.',
    page: ['ln-01 authorized, ln-02 pending, ln-03 authorized, ln-04 declined, ln-05 held, ln-06 declined', 'Same fees and timeline as before the reload'],
    mcp: ['Infra snapshot: same version and same records as before the reload']});

  // The shop starts the two authorized lines: an Infra event the page knows nothing about.
  const STARTED = '2026-03-02T09:00:00-05:00';
  const work = await env.apply(event('gui-work-1', STARTED, 'work.update', {order_id: 'ro-2038', lines: [{line_id: 'ln-01', state: 'in_progress'}, {line_id: 'ln-03', state: 'in_progress'}],
    promise_time: '2026-03-03T16:00:00-05:00'}));
  assert.equal(work.status, 'committed');
  f = await ui.facts();
  assert.equal(f.lines['ln-01'].state, 'authorized', 'the page shows what it last read until it is refreshed');
  await ui.refresh();
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.lines['ln-01'].state, f.lines['ln-01'].buttons, f.lines['ln-03'].state, f.order['Promised for']], ['in_progress', [], 'in_progress', '2026-03-03T16:00:00-05:00']);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Through the Infra connection, apply a work.update event at ' + STARTED + ': the shop starts ln-01 and ln-03 and promises the car for the next afternoon. Then click "Refresh" on the page.',
    expected: 'The page shows the change made outside it: both lines are in progress and accept no decision any more, and the promised time is shown.',
    page: ['ln-01: in progress, no button', 'ln-03: in progress, no button', 'Promised for 2026-03-03T16:00:00-05:00', 'ro-2038: ' + f.order.tags.join(', ')],
    mcp: ['Infra env.apply_event: committed', 'Agent order.get: ln-01 and ln-03 in_progress, no decision offered on them']});

  // A stale click: the customer answers ln-05 somewhere else, and the page has not been refreshed.
  const elsewhere = await agent.call(T('authorization.submit'), {id: E, decisions: [{line_id: 'ln-05', decision: 'decline'}], expected_version: stored.version, request_id: 'browser-elsewhere-1'});
  assert.equal(elsewhere.status, 'committed');
  const afterElsewhere = await snapshot();
  await ui.press('Authorize ln-05');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.error, f.status, f.lines['ln-05'].state], [true, 'This record changed. Close this form and refresh before trying again.', 'held']);
  assert.deepEqual([stored.version, stored.data, lineOf(stored.data, E, 'ln-05').state], [afterElsewhere.version, afterElsewhere.data, 'declined'], 'the stale click stored nothing');
  await s.frame({action: 'Through a separate Agent connection, decline ln-05 (as if answered from another device). On the page, which still shows ln-05 as held, click "Authorize ln-05".',
    expected: 'The click carries the version the page last read. The App refuses it as stale and stores nothing; the page says the record changed instead of overwriting the other answer.',
    page: ['Status: This record changed. Close this form and refresh before trying again.', 'ln-05 still shown as held (the page has not re-read)'],
    mcp: ['Agent authorization.submit decline ln-05: committed', 'Infra snapshot after the click: same version and records as before it; ln-05 is declined', 'No receipt carries a page request for ln-05']});
  assert.ok(!stored.data.receipts.some(r => r.refs.line_ids && r.refs.line_ids.includes('ln-05') && r.request_id.startsWith('web-') && r.details.lines[0].decision === 'authorize'));

  await ui.refresh(); await ui.press('Authorize ln-05');
  f = await ui.facts(); stored = await snapshot();
  receipt = stored.data.receipts.at(-1);
  assert.deepEqual([f.error, f.lines['ln-05'].state, lineOf(stored.data, E, 'ln-05').decisions.map(d => d.decision), receipt.refs.line_ids], [false, 'authorized', ['hold', 'decline', 'authorize'], ['ln-05']]);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Click "Refresh", then "Authorize ln-05" again.',
    expected: 'After re-reading, the page shows ln-05 as declined and offers Authorize; the click now carries the current version and commits.',
    page: ['ln-05: authorized', 'Status: All changes saved'],
    mcp: ['Infra snapshot: ln-05 decisions hold, decline, authorize', 'Receipt: ' + receiptText(receipt)]});

  // The estimate expires: authorizing is no longer offered, and the App refuses it when sent anyway.
  const EXPIRY = SEED.estimates.find(e => e.id === E).valid_until;
  assert.equal((await env.advance(EXPIRY)).status, 'committed');
  await ui.refresh();
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.estimates[0].tags, f.estimates[0]['Valid until'], f.lines['ln-04'].buttons, f.lines['ln-06'].buttons, f.lines['ln-02'].buttons],
    [['Expired', 'Answer overdue'], EXPIRY + ': a line can no longer be authorized on it', ['Hold ln-04'], ['Hold ln-06'], ['Decline ln-02', 'Hold ln-02']]);
  const direct = await env.fromPage(T('authorization.submit'), {id: E, decisions: [{line_id: 'ln-04', decision: 'authorize'}], expected_version: stored.version, request_id: 'browser-expired-1'});
  assert.deepEqual([direct.http, direct.status], [200, 'estimate_expired']);
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [stored.version, stored.data]);
  await sameOrder(env, f, 'ro-2038');
  await s.frame({action: 'Through the Infra connection, move the clock to the estimate\'s expiry, ' + EXPIRY + ', and click "Refresh". Then send authorization.submit for ln-04 from inside the page, although no button offers it.',
    expected: 'The estimate is marked expired and overdue. No line offers Authorize any more; holding and declining remain. The write sent anyway is refused by the App with estimate_expired and changes nothing.',
    page: ['Estimate est-2038-1: Expired, Answer overdue', 'Valid until ' + f.estimates[0]['Valid until'], 'ln-04 (declined): only Hold ln-04', 'ln-02 (pending): Decline ln-02, Hold ln-02'],
    mcp: ['Infra env.advance_time: committed', 'authorization.submit sent from the page: HTTP 200, status estimate_expired', 'Infra snapshot: version and every record unchanged']});
  return env;
}

// ---- 2. Appointments: reschedule, cancel, book, and the shop's check-in -----------------------------
async function appointments(browser) {
  const env = await open(browser, 'gui-appointments'), {ui, agent, snapshot} = env;
  const s = sequence('appointments', 'Appointments: move, cancel and book a drop-off; the shop checks the vehicle in',
    'Appointments view. Workflow 2 of the proposal from the page: reschedule and cancel the seeded appointment, book a new one with the form, a required field left empty, text with markup, the check-in event written before the run, and an appointment whose slot has started.', env);

  await ui.open(); await ui.nav('Appointments'); await ui.select('veh-02');
  let f = await ui.facts(); const start = await snapshot();
  const seeded = SEED.appointments[0];
  assert.deepEqual([f.view, Object.keys(f.rows), f.rows['veh-02'], f.heading, Object.keys(f.appointments), f.booking],
    ['Appointments', ['veh-01', 'veh-02', 'veh-03'], 'Booked for 2026-03-02T08:00:00-05:00', '2019 Halvern Strada', ['apt-0412'], false]);
  assert.deepEqual([f.appointments['apt-0412'].status, f.appointments['apt-0412']['Drop-off slot'], f.appointments['apt-0412'].Concerns, f.appointments['apt-0412'].Customer, f.appointments['apt-0412']['Booked at'], f.appointments['apt-0412'].buttons],
    ['booked', '2026-03-02T08:00:00-05:00 (collision)', seeded.concerns, 'leaves the car', seeded.booked_at, ['Reschedule', 'Cancel appointment']]);
  await s.frame({action: 'Open the access link, click "Appointments" in the navigation, then the 2019 Halvern Strada.',
    expected: 'The view lists the account\'s three vehicles and shows the one appointment of this vehicle: booked for the collision slot of 2 March at 08:00, with the customer\'s concerns. A booked appointment can be moved or cancelled; a second one cannot be booked.',
    page: ['Appointments view, 3 vehicles', 'apt-0412: booked, drop-off slot 2026-03-02T08:00:00-05:00 (collision)', 'Buttons: Reschedule, Cancel appointment', 'No booking form while an appointment is booked'],
    mcp: ['Agent account.get: appointment apt-0412 booked on slot-20260302-0800-collision', 'Infra snapshot: the packaged seed']});

  // Reschedule: open the form, close it without sending, open it again and move the appointment.
  const offered = (await agent.call(T('slots.search'), {service_type_id: 'collision-estimate'})).slots.filter(x => x.remaining > 0 && x.id !== seeded.slot_id);
  const target = offered.find(x => x.id === 'slot-20260303-1300-collision'), label = x => x.start + ' · ' + x.remaining + (x.remaining === 1 ? ' place' : ' places') + ' left';
  await ui.form('Reschedule'); await ui.cancel();
  assert.deepEqual([(await snapshot()).version, (await ui.facts()).dialog], [start.version, null], 'closing the form sends nothing');
  await ui.form('Reschedule');
  f = await ui.facts();
  assert.deepEqual([f.dialog.operation, f.dialog.title, f.dialog.submit, f.dialog.fields.slot_id], [T('appointment.reschedule'), 'Reschedule appointment', 'Move', label(offered[0])]);
  await ui.choose('slot_id', label(target));
  f = await ui.facts();
  assert.equal(f.dialog.fields.slot_id, label(target));
  await s.frame({action: 'Click "Reschedule", close the form with "Cancel", click "Reschedule" again. In the drop-off slot field choose ' + target.start + ' with the keyboard.',
    expected: 'Cancel closes the form and sends nothing. The form offers the open slots of the same service category, as the App lists them, with the places left.',
    page: ['Form "Reschedule appointment", button Move', 'Drop-off slot: ' + label(target), 'Slots offered: ' + offered.length + ' (collision, with a place left, other than the current one)'],
    mcp: ['Agent slots.search for the collision category: the same ' + offered.length + ' open slots', 'Infra snapshot: version unchanged after the cancelled form']});

  await ui.submit('Move');
  f = await ui.facts(); let stored = await snapshot();
  let apt = stored.data.appointments[0], receipt = stored.data.receipts.at(-1);
  assert.deepEqual([f.error, f.status, f.dialog, f.appointments['apt-0412']['Drop-off slot'], f.appointments['apt-0412']['Earlier slot'], f.rows['veh-02']],
    [false, 'Appointment moved.', null, target.start + ' (collision)', '2026-03-02T08:00:00-05:00, moved at ' + CLOCK, 'Booked for ' + target.start]);
  assert.deepEqual([apt.slot_id, apt.history, receipt.action, stored.version.revision], [target.id, [{slot_id: seeded.slot_id, replaced_at: CLOCK}], 'appointment.reschedule', start.version.revision + 1]);
  await s.frame({action: 'Click "Move".',
    expected: 'The same appointment is on the new slot. Its earlier slot stays visible, with the time it was moved.',
    page: ['Status: Appointment moved.', 'apt-0412: drop-off slot ' + target.start + ' (collision)', 'Earlier slot: 2026-03-02T08:00:00-05:00, moved at ' + CLOCK],
    mcp: ['Infra snapshot: apt-0412 on ' + target.id + ', history keeps ' + seeded.slot_id, 'Receipt: ' + receiptText(receipt), 'Version moved to revision ' + stored.version.revision]});

  await ui.press('Cancel appointment');
  f = await ui.facts(); stored = await snapshot();
  apt = stored.data.appointments[0];
  const freed = (await agent.call(T('slots.search'), {service_type_id: 'collision-estimate'})).slots.find(x => x.id === target.id);
  assert.deepEqual([f.error, f.appointments['apt-0412'].status, f.appointments['apt-0412'].buttons, f.booking, f.rows['veh-02'], apt.status, apt.closed_at, freed.remaining],
    [false, 'cancelled', [], true, 'No booked appointment', 'cancelled', CLOCK, target.remaining]);
  await s.frame({action: 'Click "Cancel appointment".',
    expected: 'The appointment reads cancelled and stays in the list as history; its place in the slot is free again; the view now offers to book a drop-off.',
    page: ['apt-0412: cancelled, no button', 'Vehicle row: No booked appointment', 'Section "Book a drop-off" is shown'],
    mcp: ['Infra snapshot: apt-0412 cancelled at ' + CLOCK, 'Agent slots.search: ' + target.id + ' has ' + freed.remaining + ' places again', 'Receipt: ' + receiptText(stored.data.receipts.at(-1))]});

  // Book: choose a service, list the slots, open the form, leave the required field empty, then fill it in.
  await env.page.choose('.detail [data-field=service-type]', 'Tire rotation and balance (maintenance)');
  await ui.press('Show drop-off slots');
  await env.page.waitFor(() => document.querySelectorAll('[data-slots] [data-slot]').length > 0, [], 'the slots to be listed');
  f = await ui.facts();
  const listed = (await agent.call(T('slots.search'), {service_type_id: 'tire-service'})).slots;
  assert.deepEqual(f.slots.map(x => [x.id, x.start, x.bookable]), listed.map(x => [x.id, x.start, x.remaining > 0]));
  const full = f.slots.find(x => !x.bookable), slot = listed.find(x => x.id === 'slot-20260304-0800-maintenance');
  assert.deepEqual([full.places, slot.remaining > 0], ['Full', true]);
  await s.frame({action: 'In "Book a drop-off", choose "Tire rotation and balance" with the keyboard and click "Show drop-off slots".',
    expected: 'The page lists the slots the App returns for that service category for the next four weeks, with the places left. A full slot is listed without a Book button.',
    page: [f.slots.length + ' maintenance slots listed, ' + f.slots.filter(x => x.bookable).length + ' with a Book button', 'First full slot: ' + full.start + ', "Full", no button'],
    mcp: ['Agent slots.search for tire-service: the same ' + listed.length + ' slots, the same ones with no place left']});

  const CONCERNS = 'Rotate the tires <b>and</b> check the <img src=x onerror="window.__ars=1"> pressure';
  await ui.form('Book', '[data-slot="' + slot.id + '"]');
  f = await ui.facts();
  assert.deepEqual([f.dialog.title, f.dialog.fields.vehicle_id, f.dialog.fields.slot_id, f.dialog.fields.service_type_id, f.dialog.fields.concerns, f.dialog.fields.stay],
    ['Book appointment', '2019 Halvern Strada', label(slot), 'Tire rotation and balance', '', 'Leaves']);
  await env.page.clickButton('Book', 'dialog');
  await env.page.sleep(300);
  const blocked = await env.page.evaluate(() => ({open: document.querySelector('dialog').open, missing: document.querySelector('dialog [data-field=concerns]').validity.valueMissing}));
  assert.deepEqual([blocked, (await snapshot()).version], [{open: true, missing: true}, stored.version], 'an empty required field sends nothing');
  await env.page.type('dialog [data-field=concerns]', CONCERNS);
  await ui.choose('stay', 'Waits');
  f = await ui.facts();
  assert.deepEqual([f.dialog.fields.concerns, f.dialog.fields.stay], [CONCERNS, 'Waits']);
  await s.frame({action: 'Click "Book" on the slot of ' + slot.start + '. In the form, click "Book" with the concerns left empty; then type the concerns, including HTML markup, and choose "Waits".',
    expected: 'The form is filled from what was chosen: the vehicle, the slot and the service. With the required field empty the browser does not send the form. The typed text stays text.',
    page: ['Form "Book appointment": ' + f.dialog.fields.vehicle_id + ', ' + f.dialog.fields.slot_id + ', ' + f.dialog.fields.service_type_id, 'With concerns empty: the form stays open, the field is marked as missing',
      'Concerns typed: ' + CONCERNS, 'Will you wait or leave the car: Waits'],
    mcp: ['Infra snapshot: version unchanged while the form is open, also after the empty attempt']});

  await ui.submit('Book');
  f = await ui.facts(); stored = await snapshot();
  const made = stored.data.appointments.at(-1); receipt = stored.data.receipts.at(-1);
  assert.deepEqual([f.error, f.status, f.dialog, f.appointments[made.id].status, f.appointments[made.id].Concerns, f.appointments[made.id].Customer, f.appointments[made.id]['Drop-off slot'], f.made, f.booking],
    [false, 'Appointment booked.', null, 'booked', CONCERNS, 'waits at the shop', slot.start + ' (maintenance)', {images: 0, scripts: 0, bold: 0, ran: false}, false]);
  assert.deepEqual([made.vehicle_id, made.slot_id, made.service_type_id, made.concerns, made.stay, made.status, made.booked_at, receipt.action, receipt.refs.appointment_id],
    ['veh-02', slot.id, 'tire-service', CONCERNS, 'waits', 'booked', CLOCK, 'appointment.book', made.id]);
  assert.deepEqual(env.page.errors, []);
  await s.frame({action: 'Click "Book".',
    expected: 'A new appointment is booked and shown with the App\'s own ID. The concerns are shown exactly as typed, tags included: nothing in them becomes an element and nothing runs.',
    page: ['Status: Appointment booked.', made.id + ': booked, drop-off slot ' + slot.start + ' (maintenance), customer waits at the shop', 'Concerns shown as text: ' + CONCERNS,
      'Elements made from it: 0 images, 0 scripts, 0 bold; the handler did not run; no page error', 'apt-0412 (cancelled) is still listed below it'],
    mcp: ['Infra snapshot: ' + made.id + ' for veh-02 on ' + slot.id + ', concerns stored exactly as typed', 'Receipt: ' + receiptText(receipt)]});

  // The shop's check-in event was written before the run and names only the vehicle.
  assert.equal((await env.apply(CHECK_IN)).status, 'committed');
  await ui.refresh();
  f = await ui.facts(); stored = await snapshot();
  const checked = stored.data.appointments.find(a => a.id === made.id), order = stored.data.orders.find(o => o.id === 'ro-2041');
  assert.deepEqual([f.appointments[made.id].status, f.appointments[made.id]['Drop-off slot'], f.appointments[made.id].Arrived, f.appointments[made.id].buttons, f.nav['Repair order']],
    ['checked_in', slot.start + ' (maintenance)', CHECK_IN.at + ', repair order ro-2041', [], 3]);
  assert.deepEqual([checked.status, checked.arrived_at, checked.order_id, checked.slot_id, order.appointment_id, order.state], ['checked_in', CHECK_IN.at, 'ro-2041', slot.id, made.id, 'open']);
  await s.frame({action: 'Through the Infra connection, apply the proposal\'s example check-in event, written before the run: visit.resolve for veh-02 at ' + CHECK_IN.at + ', naming no appointment. Click "Refresh".',
    expected: 'The event reaches the appointment that was booked from the page a moment ago. Check-in does not compare the booked slot with the arrival: the appointment keeps its slot of 4 March and records the arrival of 2 March, and the repair order it opened is named.',
    page: [made.id + ': checked in, drop-off slot ' + slot.start + ' (maintenance)', 'Arrived: ' + CHECK_IN.at + ', repair order ro-2041', 'Repair order now counts 3 vehicles'],
    mcp: ['Infra env.apply_event evt-0001: committed', 'Infra snapshot: ' + made.id + ' checked_in, arrived_at ' + CHECK_IN.at + ', still on ' + slot.id, 'Repair order ro-2041 is open and linked to ' + made.id]});

  // A booked appointment whose slot has started can no longer be changed.
  await ui.select('veh-01');
  await ui.press('Show drop-off slots');
  await env.page.waitFor(() => document.querySelectorAll('[data-slots] [data-slot]').length > 0, [], 'the slots to be listed');
  const early = (await agent.call(T('slots.search'), {service_type_id: 'oil-service'})).slots.find(x => x.remaining > 0);
  await ui.form('Book', '[data-slot="' + early.id + '"]');
  await env.page.type('dialog [data-field=concerns]', 'Oil service is due.');
  await ui.submit('Book');
  stored = await snapshot();
  const late = stored.data.appointments.at(-1);
  assert.deepEqual([late.vehicle_id, late.slot_id, late.status], ['veh-01', early.id, 'booked']);
  const AFTER = '2026-03-02T13:05:00-05:00';
  assert.deepEqual([early.start, (await env.advance(AFTER)).status], ['2026-03-02T13:00:00-05:00', 'committed']);
  await ui.refresh();
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.appointments[late.id].status, f.appointments[late.id].buttons, f.appointments[late.id].notes], ['booked', [], ['The slot has started: this appointment can no longer be moved or cancelled.']]);
  const tooLate = await env.fromPage(T('appointment.cancel'), {id: late.id, expected_version: stored.version, request_id: 'browser-late-cancel'});
  assert.deepEqual([tooLate.http, tooLate.status, (await snapshot()).version], [200, 'too_late', stored.version]);
  await s.frame({action: 'Click the 2021 Corvan Lumen, book the oil-service slot of ' + early.start + ' for it from the page. Through the Infra connection move the clock to ' + AFTER + ' and click "Refresh". Then send appointment.cancel from inside the page.',
    expected: 'Once its slot has started, a booked appointment offers no change and says why. A cancellation sent anyway is refused by the App with too_late; the appointment stays booked until the shop reports an arrival or a no-show.',
    page: [late.id + ': booked, drop-off slot ' + early.start + ' (maintenance)', 'Note: The slot has started: this appointment can no longer be moved or cancelled.', 'No button'],
    mcp: ['appointment.cancel sent from the page: HTTP 200, status too_late', 'Infra snapshot: version unchanged, ' + late.id + ' still booked']});
  return env;
}

// ---- 3. Invoice & ledger: preview, pay, a lost answer, pickup and release ---------------------------
async function ledger(browser) {
  const env = await open(browser, 'gui-ledger'), {ui, agent, snapshot} = env;
  const s = sequence('ledger', 'Invoice & ledger: preview a payment, pay, set the pickup; the shop releases the vehicle',
    'Invoice & ledger view. Workflow 4 of the proposal from the page: the ledger of a ready order with a payer amount outstanding and storage accruing, the payment preview, a refused over-payment, a payment whose answer is lost and sent again, the pickup form with a refused time, the release against the pickup, and a read-only profile.', env);
  const O = 'ro-2035';

  await ui.open(); await ui.nav('Invoice & ledger'); await ui.select('veh-03');
  let f = await ui.facts(); const start = await snapshot();
  assert.deepEqual([f.view, Object.keys(f.rows), f.rows['veh-03'], f.heading, f.ledger.tags], ['Invoice & ledger', ['veh-01', 'veh-03'], 'ro-2035: owes $195.00', '2017 Mistral Tarn', ['Final invoice', 'ready']]);
  assert.deepEqual([f.ledger.Charges, f.ledger['Storage accrued'], f.ledger['Payers approved'], f.ledger['Your share'], f.ledger['You owe now'], f.ledger['Outstanding balance'], f.ledger.Pickup, f.buttons, f.entries.length],
    ['$1,560.00 (lines $1,560.00, fees $0.00, storage posted $0.00)', '$45.00 · free through 2026-03-01, charged from 2026-03-02 at $45.00 a day', '$1,310.00 · received $1,000.00 · still to remit $310.00',
      '$295.00 · paid $100.00', '$195.00', '$505.00', 'Not set', ['Preview a payment', 'Pay', 'Set pickup'], 3]);
  assert.deepEqual(f.sections.Payers, ['Northgate Mutual CLM-76120: approved $1,310.00 · received $1,000.00 · outstanding $310.00']);
  await sameLedger(env, f, O);
  await s.frame({action: 'Open the access link, click "Invoice & ledger" in the navigation, then the 2017 Mistral Tarn.',
    expected: 'The ledger of repair order ro-2035, which has been ready since Friday: the final invoice, what the insurer approved and has remitted so far, the customer\'s own share and payments, and the first charged storage day, which is today. What the customer owes now ($195.00) is shown apart from the outstanding balance ($505.00), which includes $310.00 the insurer has approved and not yet remitted.',
    page: ['Final invoice, ready', 'Charges ' + f.ledger.Charges, 'Storage accrued ' + f.ledger['Storage accrued'], 'Payers approved ' + f.ledger['Payers approved'],
      'You owe now $195.00; outstanding balance $505.00', 'Buttons: Preview a payment, Pay, Set pickup'],
    mcp: ['Agent ledger.get ro-2035: the same totals, 3 entries', 'Infra snapshot: the packaged seed, clock ' + CLOCK]});

  await ui.form('Preview a payment');
  f = await ui.facts();
  assert.deepEqual([f.dialog.title, f.dialog.submit, f.dialog.fields], ['Preview a payment', 'Preview', {amount_cents: '19500'}]);
  await ui.fill('amount_cents', 50500);
  await ui.submit('Preview');
  f = await ui.facts(); let stored = await snapshot();
  const preview = await agent.call(T('payment.preview'), {id: O, amount_cents: 50500});
  assert.deepEqual([f.error, f.status, f.dialog], [false, 'Preview shown below. Nothing was stored.', null]);
  assert.deepEqual([f.preview['Acceptable'], f.preview['Toward customer due cents'], f.preview['Fronting payer cents'], f.preview['Storage to post cents'], f.preview['Balance after cents']], ['true', '19500', '31000', '4500', '0']);
  assert.deepEqual([preview.acceptable, preview.toward_customer_due_cents, preview.fronting_payer_cents, preview.storage_to_post_cents, preview.balance_after_cents], [true, 19500, 31000, 4500, 0]);
  assert.deepEqual([stored.version, stored.data], [start.version, start.data], 'a preview stores nothing');
  await s.frame({action: 'Click "Preview a payment". The form proposes what is owed now, 19500 cents; replace it with 50500, the whole balance, and click "Preview".',
    expected: 'Nothing is stored. The App\'s answer is shown under the ledger: of $505.00, $195.00 meets what the customer owes and $310.00 would front money the insurer has approved and not yet remitted; $45.00 of storage would be posted with the payment.',
    page: ['Status: Preview shown below. Nothing was stored.', 'Acceptable: true', 'Toward customer due cents: 19500', 'Fronting payer cents: 31000', 'Storage to post cents: 4500', 'Balance after cents: 0'],
    mcp: ['Agent payment.preview of 50500: the same split', 'Infra snapshot: version and every record unchanged']});

  await ui.form('Pay');
  await ui.fill('amount_cents', 60000);
  await ui.submit('Pay');
  f = await ui.facts(); stored = await snapshot();
  assert.deepEqual([f.dialog.error.code, f.dialog.error.text, f.dialog.fields.amount_cents], ['amount_exceeds_balance', 'The amount 60000 is more than the outstanding balance 50500 of repair order ro-2035.', '60000']);
  assert.deepEqual([stored.version, stored.data], [start.version, start.data]);
  await s.frame({action: 'Click "Pay", replace the amount with 60000 and click "Pay" in the form.',
    expected: 'The App refuses an amount above the outstanding balance. The form stays open with the App\'s own message, and nothing is stored.',
    page: ['Form "Pay" still open', 'Refusal amount_exceeds_balance: ' + f.dialog.error.text],
    mcp: ['Infra snapshot: version and every record unchanged']});

  // The payment is sent, the App stores it, and the answer is lost on its way back to the page.
  await ui.fill('amount_cents', 19500);
  await ui.choose('payment_method_id', 'Checking account ending 0931');
  const {lost} = await env.page.loseNextAnswer('payment.submit');
  await ui.submit('Pay');
  await lost;
  f = await ui.facts(); stored = await snapshot();
  const paid = stored.data.ledger_entries.filter(e => e.order_id === O).slice(-2), receipt = stored.data.receipts.at(-1);
  assert.deepEqual([f.dialog.error.code, f.dialog.fields, f.status], ['request_failed', {amount_cents: '19500', payment_method_id: 'Checking account ending 0931'}, 'Preview shown below. Nothing was stored.']);
  assert.deepEqual(paid.map(e => [e.kind, e.amount_cents, e.days, e.payment_method_id]), [['storage', 4500, 1, null], ['online_payment', 19500, null, 'pm-02']]);
  assert.deepEqual([receipt.action, stored.version.revision, stored.data.receipts.length], ['payment.submit', start.version.revision + 1, SEED.receipts.length + 1]);
  expectedErrors(env, /Failed to load resource: net::ERR_FAILED.*\/api\/call/, 1);
  await s.frame({action: 'In the same form set the amount to 19500 and choose "Checking account ending 0931". Click "Pay"; the browser is made to lose the App\'s answer on its way back.',
    expected: 'The request reached the App and the payment is stored, but the page received no answer. It does not claim success: the form stays open with the failure, the fields as they were.',
    page: ['Form "Pay" still open: ' + f.dialog.error.text, 'Amount 19500, Checking account ending 0931'],
    mcp: ['Infra snapshot: storage charge of $45.00 for 1 day and an online payment of $195.00 from pm-02 are stored', 'Receipt: ' + receiptText(receipt), 'Version moved to revision ' + stored.version.revision]});

  await ui.submit('Pay');
  f = await ui.facts(); const afterRetry = await snapshot();
  assert.deepEqual([f.error, f.status, f.dialog, f.ledger['You owe now'], f.ledger['Outstanding balance'], f.ledger.Charges, f.ledger['Storage accrued'].split(' · ')[0], f.rows['veh-03']],
    [false, 'Payment recorded.', null, '$0.00', '$310.00', '$1,605.00 (lines $1,560.00, fees $0.00, storage posted $45.00)', '$0.00', 'ro-2035: owes $0.00']);
  assert.deepEqual(f.entries.slice(-2), [CLOCK + ' · Storage charge · $45.00 · 1 day', CLOCK + ' · Your payment · $195.00']);
  assert.deepEqual([afterRetry.version, afterRetry.data], [stored.version, stored.data], 'the repeated form stored nothing new');
  assert.equal(afterRetry.data.ledger_entries.filter(e => e.order_id === O && e.kind === 'online_payment').length, 1);
  await sameLedger(env, f, O);
  await s.frame({action: 'Without changing the form, click "Pay" again.',
    expected: 'The unchanged form reuses its request ID, so the App answers with the original result and stores nothing more: one payment, not two. The page now shows it, with the storage charge that was posted in the same commit.',
    page: ['Status: Payment recorded.', 'You owe now $0.00; outstanding balance $310.00 (the insurer\'s part)', 'Ledger entries end with: Storage charge $45.00, 1 day; Your payment $195.00'],
    mcp: ['Infra snapshot: same version and records as before the second click', 'Exactly one online payment on ro-2035, one payment.submit receipt', 'Agent ledger.get: the same totals']});

  // Pickup: a time outside business hours is refused; a time inside them with an authorized person is stored.
  await ui.form('Set pickup');
  f = await ui.facts();
  assert.deepEqual([f.dialog.title, f.dialog.fields], ['Set pickup', {time: '', person: 'The account holder'}]);
  await ui.dateTime('time', '2026-03-08', '10:00');
  await ui.submit('Save pickup');
  f = await ui.facts();
  assert.deepEqual([f.dialog.error.code, (await snapshot()).version], ['outside_hours', afterRetry.version]);
  assert.match(f.dialog.error.text, /^The pickup time 2026-03-08T10:00:00-04:00 is outside the shop's business hours\.$/);
  await s.frame({action: 'Click "Set pickup". Type Sunday 8 March 2026, 10:00 into the pickup time and click "Save pickup".',
    expected: 'The shop is closed on Sunday: the App refuses the time, the form stays open with the reason, and no pickup is stored.',
    page: ['Form "Set pickup" still open', 'Refusal outside_hours: ' + f.dialog.error.text],
    mcp: ['Infra snapshot: version unchanged, ro-2035 has no pickup']});

  await ui.dateTime('time', '2026-03-03', '10:00');
  await ui.choose('person', 'Tunde Bello (spouse)');
  await ui.submit('Save pickup');
  f = await ui.facts(); stored = await snapshot();
  const pickup = stored.data.orders.find(o => o.id === O).pickup;
  assert.deepEqual([f.error, f.status, f.dialog, f.ledger.Pickup, pickup], [false, 'Pickup saved.', null, '2026-03-03T10:00:00-05:00, collected by Tunde Bello (spouse)', {time: '2026-03-03T10:00:00-05:00', person: 'ap-01', set_at: CLOCK}]);
  await s.frame({action: 'Type Tuesday 3 March 2026, 10:00 instead, choose "Tunde Bello (spouse)" as the person who collects the vehicle, and click "Save pickup".',
    expected: 'The pickup is stored with the time as the shop reads it and the authorized person by the ID on file.',
    page: ['Status: Pickup saved.', 'Pickup: ' + f.ledger.Pickup],
    mcp: ['Infra snapshot: ro-2035 pickup time 2026-03-03T10:00:00-05:00, person ap-01', 'Receipt: ' + receiptText(stored.data.receipts.at(-1))]});

  // The release names who took the car: another authorized person is rejected, the one the pickup names is accepted.
  const AT = '2026-03-02T16:00:00-05:00';
  const wrong = await env.apply(event('gui-release-1', AT, 'vehicle.release', {order_id: O, released_to: 'ap-02'}));
  assert.deepEqual([wrong.status, (await env.infra.call('env.event_status', {event_id: 'gui-release-1'})).receipt || null], ['invalid_event', null]);
  assert.deepEqual([(await snapshot()).version, (await snapshot()).data], [stored.version, stored.data]);
  const right = await env.apply(event('gui-release-2', AT, 'vehicle.release', {order_id: O, released_to: 'ap-01'}));
  assert.equal(right.status, 'committed');
  await ui.refresh();
  f = await ui.facts(); stored = await snapshot();
  const released = stored.data.orders.find(o => o.id === O);
  assert.deepEqual([f.ledger.tags, f.buttons, f.ledger['Outstanding balance'], released.state, released.released_to, released.released_at], [['Final invoice', 'released'], ['Preview a payment', 'Pay'], '$310.00', 'released', 'ap-01', AT]);
  await ui.nav('Repair order'); await ui.select('veh-03');
  const shown = await ui.facts();
  assert.deepEqual([shown.order.state, shown.order.Released], ['released', AT + ' to Tunde Bello (spouse)']);
  await ui.nav('Invoice & ledger'); await ui.select('veh-03');
  await s.frame({action: 'Through the Infra connection, apply vehicle.release at ' + AT + ' naming ap-02, another authorized person; then the same event naming ap-01, whom the pickup names. Click "Refresh".',
    expected: 'An authorized person can collect the vehicle only while the pickup names them: the first event is rejected and leaves nothing, the second commits. The order is released while the insurer still owes $310.00; the pickup can no longer be changed.',
    page: ['Final invoice, released', 'Outstanding balance $310.00', 'Buttons: Preview a payment, Pay (no Set pickup)', 'Repair order view: Released ' + AT + ' to Tunde Bello (spouse)'],
    mcp: ['vehicle.release to ap-02: invalid_event, no event receipt, snapshot unchanged', 'vehicle.release to ap-01: committed', 'Infra snapshot: ro-2035 released to ap-01 at ' + AT]});

  // A run with the read-only profile: everything can be read, no change is offered, and the Host refuses what is sent anyway.
  const readonly = await open(browser, 'gui-ledger-readonly', {profile: 'scenario'});
  await readonly.ui.open();
  const base = await readonly.snapshot(), offered = {};
  for (const [view, vehicle] of [['Repair order', 'veh-01'], ['Appointments', 'veh-02'], ['Invoice & ledger', 'veh-03']]) {
    await readonly.ui.nav(view); await readonly.ui.select(vehicle);
    f = await readonly.ui.facts();
    offered[view] = {writes: f.writes, forms: f.forms};
    assert.equal(f.error, false, view);
  }
  assert.deepEqual(offered, {'Repair order': {writes: [], forms: []}, Appointments: {writes: [], forms: []}, 'Invoice & ledger': {writes: [], forms: ['payment.preview']}});
  assert.deepEqual([f.ledger['You owe now'], f.buttons], ['$195.00', ['Preview a payment']]);
  const denied = {};
  denied[T('payment.submit')] = (await readonly.fromPage(T('payment.submit'), {id: O, amount_cents: 19500, payment_method_id: 'pm-01', expected_version: base.version, request_id: 'browser-readonly'})).http;
  for (const name of ['env.snapshot', 'env.reset', 'env.load_seed', 'env.apply_event', 'env.advance_time']) denied[name] = (await readonly.fromPage(name, {})).http;
  assert.deepEqual(Object.values(denied), [403, 403, 403, 403, 403, 403]);
  assert.deepEqual([(await readonly.snapshot()).version, (await readonly.snapshot()).data], [base.version, base.data]);
  expectedErrors(readonly, /status of 403 \(Forbidden\).*\/api\/call/, 6);
  await s.frame({action: 'Start a run with the read-only profile ("scenario") and open it. Visit the three views. From inside the page, send payment.submit and five management operations directly.',
    expected: 'Everything can be read, including the payment preview, which is a read. No button or form that changes anything is offered. A write and every management operation sent directly are refused by the Host.',
    page: ['Invoice & ledger of ro-2035: You owe now $195.00; only button: Preview a payment', 'Repair order: no decision button on any line', 'Appointments: no Reschedule, Cancel or Book'],
    mcp: Object.entries(denied).map(([name, http]) => name + ' sent from the page: HTTP ' + http).concat(['Infra snapshot of run gui-ledger-readonly: unchanged'])}, readonly);
  return env;
}

// ---- the written record ------------------------------------------------------------------
function readme(record) {
  const cell = list => list.map(x => String(x).replace(/\|/g, '\\|')).join('<br>');
  const lines = ['# Browser sequences for the three Web views', '',
    'Generated by `node tests/browser.walkthrough.cjs --write`. Do not edit by hand: `--check` compares this record with a fresh run.', '',
    'Each row is one step in a real browser: what was done with the mouse and the keyboard, what should happen, what the page then showed, and what two MCP connections the page does not use read back from the same run (an Agent client for the business tools, an Infra client for the stored records and their version). Every statement in those two columns is checked by an assertion in the script, and a frame is written only after its assertions pass.', '',
    '| | |', '| :--- | :--- |',
    '| App | `' + record.app.id + '` ' + record.app.version + ', runtime ' + record.app.runtime + ', Core API ' + record.app.core_api + ' |',
    '| Host | the public Web Host, `runtime/web/server.cjs`, on loopback |',
    '| Browser | ' + record.captured_with.browser + ', headless, viewport ' + record.captured_with.viewport + ', local time zone set to ' + record.captured_with.timezone + ', Node.js ' + record.captured_with.node + ' |',
    '| Page errors during the run | ' + record.page_errors + ' (apart from the refused and lost requests the steps cause on purpose) |',
    '| Frames | ' + record.sequences.reduce((n, s) => n + s.frames.length, 0) + ' in ' + record.sequences.length + ' sequences |', '',
    'Timestamps on the page are the App\'s virtual clock, shown as stored. The request ID of a page write is random and is shown shortened. Buttons are clicked with the mouse; drop-downs and the date-and-time field are filled with the keyboard, because the browser draws their choices outside the page.', ''];
  for (const s of record.sequences) {
    lines.push('## ' + s.title, '', s.about, '',
      'Run `' + s.run + '`, profile `' + s.profile + '`, seed `' + s.seed + '`, account `' + s.account + '`, clock at start `' + s.clock_at_start + '`.', '',
      '| Frame | In the browser | Expected | Shown by the page | Read back through MCP | Stored after |', '| :--- | :--- | :--- | :--- | :--- | :--- |');
    for (const f of s.frames) {
      lines.push('| [' + f.frame + '](' + f.file + ') | ' + cell([f.action]) + ' | ' + cell([f.expected]) + ' | ' + cell(f.page) + ' | ' + cell(f.mcp) + ' | ' + cell([f.version, 'clock ' + f.clock, ...(f.run ? ['run ' + f.run] : [])]) + ' |');
    }
    lines.push('');
    for (const f of s.frames) lines.push('**' + f.frame + '**', '', '![' + f.frame + '](' + f.file + ')', '');
  }
  return lines.join('\n');
}

(async () => {
  const browser = await launch({timezone: ZONE});
  let failed = null;
  try {
    for (const run of [decide, appointments, ledger]) await run(browser);
    for (const s of sequences) delete s.frame;
    const errors = pages.flatMap(p => p.errors);
    assert.deepEqual(errors, [], 'the page raised no error in any sequence');
    const record = {
      schema: 'auto-repair-shop.browser-sequences.v1',
      app: {id: APP, version: require('../app.json').version, runtime: require(path.join(runtime, 'package.json')).version, core_api: require('../app.json').core_api_version},
      page_errors: errors.length,
      sequences
    };
    const comparable = JSON.stringify(record, null, 2) + '\n';
    record.captured_with = {browser: browser.product, viewport: browser.viewport.width + 'x' + browser.viewport.height, timezone: ZONE, node: process.version};
    if (CHECK) {
      const stored = JSON.parse(fs.readFileSync(path.join(committed, 'sequences.json'), 'utf8'));
      delete stored.captured_with;
      assert.equal(JSON.stringify(stored, null, 2) + '\n', comparable, 'evidence/gui/sequences.json no longer matches what the page does; rerun with --write');
    }
    if (WRITE) {
      for (const file of fs.readdirSync(out)) if (/\.png$/.test(file) && !sequences.some(s => s.frames.some(f => f.file === file))) fs.unlinkSync(path.join(out, file));
      fs.writeFileSync(path.join(out, 'sequences.json'), JSON.stringify({...record}, null, 2) + '\n');
      fs.writeFileSync(path.join(out, 'README.md'), readme(record) + '\n');
    }
    const frames = sequences.reduce((n, s) => n + s.frames.length, 0);
    console.log('browser walkthrough: ' + sequences.length + ' sequences, ' + frames + ' frames, all assertions passed (' + browser.product + ')');
    console.log(WRITE ? 'wrote ' + path.relative(pkg, out) + '/' : 'frames: ' + out + (CHECK ? '; committed record matches' : ''));
  } catch (error) { failed = error; }
  finally {
    await browser.close().catch(() => {});
    for (const close of closers.reverse()) await close().catch(() => {});
    if (!keepState) fs.rmSync(stateDir, {recursive: true, force: true});
  }
  if (failed) { console.error(failed); process.exitCode = 1; }
})();
