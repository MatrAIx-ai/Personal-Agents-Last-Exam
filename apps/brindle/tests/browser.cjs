#!/usr/bin/env node
'use strict';
// Usage: node apps/brindle/tests/browser.cjs [--report FILE] [--evidence DIR]. Without Playwright or a browser it prints SKIP and exits 77.
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');

const SKIPPED = 77;
const DIR = path.resolve(__dirname, '..');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  if (!['--report', '--evidence'].includes(process.argv[i]) || !process.argv[i + 1]) { console.error('Usage: node tests/browser.cjs [--report FILE] [--evidence DIR]'); process.exit(2); }
  args[process.argv[i].slice(2)] = path.resolve(process.argv[i + 1]);
}
let chromium, startBrindle, Client;
try { ({chromium} = require('playwright')); }
catch { console.log('SKIP: the pinned Playwright package is not installed. Run npm ci at the repository root.'); process.exit(SKIPPED); }
try {
  ({startBrindle} = require('../examples/web.cjs'));
  const runtime = process.env.PALE_RUNTIME_ROOT ? path.resolve(process.env.PALE_RUNTIME_ROOT) : path.resolve(DIR, '../../runtime');
  ({Client} = require(path.join(runtime, 'client.cjs')));
} catch (e) { console.log('SKIP: the public runtime is not available (' + e.message + '). Run inside the PALE checkout or set PALE_RUNTIME_ROOT.'); process.exit(SKIPPED); }

const read = file => JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
const checks = [], consoleNotes = [];
let current = '';
function check(name, condition, got) {
  checks.push({name: current + name, status: condition ? 'passed' : 'failed'});
  if (!condition) throw new Error(current + name + (got === undefined ? '' : '\n  got: ' + JSON.stringify(got).slice(0, 600)));
}
const money = n => Number(n).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const DESKTOP = {width: 1048, height: 1739}, MOBILE = {width: 390, height: 844};
const LEAK = /\b(undefined|null|NaN)\b|\b(txn|pay|dsp|stm|off|pts|ntf)-[a-z]?\d[\w-]*|\b[a-z]+_[a-z_]+\b|\b\d{4}-\d{2}-\d{2}\b|brindle\./;

async function launch() {
  const options = {headless: true};
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) options.executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  else if (process.env.BRINDLE_BROWSER_CHANNEL) options.channel = process.env.BRINDLE_BROWSER_CHANNEL;
  return chromium.launch(options);
}

async function open(browser, {profile = 'sandbox', viewport, label, data = 'evaluation'}) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brindle-browser-'));
  const host = await startBrindle({run: 'browser-' + label, stateDir, profile, data});
  const infra = new Client('brindle', 'infra', host.run, stateDir, 'brindle-browser-infra', {registry: host.registry});
  const agent = new Client('brindle', 'agent', host.run, stateDir, 'brindle-browser-readback', {registry: host.registry});
  await infra.initialize(); await agent.initialize();
  const context = await browser.newContext({viewport, timezoneId: 'Asia/Tokyo'});
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(host.accessUrl);
  await page.locator('#app[aria-busy="false"] main').waitFor();
  const t = {host, infra, agent, page, context, errors, stateDir, viewport, mobile: viewport.width < 600};
  t.get = async (name, a = {}) => { const r = await agent.call('brindle.' + name, a); assert.equal(r.status, 'ok', name + ' ' + JSON.stringify(r)); return r; };
  t.version = async () => (await infra.call('env.snapshot')).version;
  t.snapshot = async () => (await infra.call('env.snapshot')).snapshot;
  t.mcp = async (name, a) => agent.call('brindle.' + name, {...a, expected_version: await t.version(), request_id: 'mcp-' + name + '-' + Date.now()});
  t.event = async event => { const r = await infra.call('env.apply_event', {expected_version: await t.version(), event}); assert.equal(r.status, 'committed', JSON.stringify(r)); return r; };
  t.advance = async iso => { const r = await infra.call('env.advance_time', {expected_version: await t.version(), virtual_now: iso, request_id: 'adv-' + iso.replace(/\W/g, '')}); assert.equal(r.status, 'committed', JSON.stringify(r)); };
  t.go = async route => { await page.goto(host.url + route); await t.settled(); };
  t.settled = async () => {
    await page.locator('#app[aria-busy="false"] main').waitFor(); await page.waitForTimeout(80);
    if (viewport.width < 600) { const w = await page.evaluate(() => document.documentElement.scrollWidth); check('the page at ' + new URL(page.url()).pathname + ' is not wider than 390 px', w <= viewport.width + 1, w); }
  };
  t.text = async (locator = page.locator('main')) => (await locator.innerText()).replace(/\s+/g, ' ');
  t.close = async () => { await context.close(); await agent.close(); await infra.close(); await host.close(); fs.rmSync(stateDir, {recursive: true, force: true}); };
  const shotNo = {}, seen = {};
  t.shot = async (folder, name, focus) => {
    const words = (await page.locator('body').innerText()).replace(/\s+/g, ' '), bad = words.match(/\b(undefined|null|NaN)\b/);
    check('the ' + folder + ' ' + name + ' state shows no null, undefined or NaN', !bad, bad && bad[0]);
    const badAttr = await page.evaluate(() => { for (const n of document.querySelectorAll('*')) for (const a of n.attributes) if (/\b(null|undefined|NaN)\b/.test(a.value)) return n.tagName + ' ' + a.name + '="' + a.value + '"'; return null; });
    check('the ' + folder + ' ' + name + ' state has no attribute value null, undefined or NaN', !badAttr, badAttr);
    const wide = await page.evaluate(() => [document.documentElement.scrollWidth, ...[...document.querySelectorAll('input, select, textarea, button')].filter(n => n.offsetParent || n.closest('dialog[open]')).map(n => Math.ceil(n.getBoundingClientRect().right))].filter(x => x > innerWidth + 1));
    check('the ' + folder + ' ' + name + ' state has no form control or page wider than the window', wide.length === 0, wide);
    if (focus) await focus.scrollIntoViewIfNeeded().catch(() => {});
    if (!args.evidence) return;
    const dir = path.join(args.evidence, t.mobile ? 'mobile' : 'desktop', folder);
    fs.mkdirSync(dir, {recursive: true});
    shotNo[folder] = (shotNo[folder] || 0) + 1;
    const buffer = await page.screenshot({path: path.join(dir, String(shotNo[folder]).padStart(2, '0') + '-' + name + '.jpg'), type: 'jpeg', quality: 72});
    const key = require('node:crypto').createHash('sha256').update(buffer).digest('hex');
    seen[folder] = seen[folder] || new Map();
    if (!/after-reload/.test(name)) check('the ' + folder + ' ' + name + ' picture differs from the other pictures of its sequence', !seen[folder].has(key), seen[folder].get(key));
    seen[folder].set(key, name);
  };
  t.saveJson = (folder, name, value) => {
    if (!args.evidence) return;
    const dir = path.join(args.evidence, t.mobile ? 'mobile' : 'desktop', folder);
    fs.mkdirSync(dir, {recursive: true});
    fs.writeFileSync(path.join(dir, name + '.json'), JSON.stringify(value, null, 2) + '\n');
  };
  return t;
}

const button = (t, name) => t.page.getByRole('button', {name, exact: true});
const dialogOf = t => t.page.getByRole('dialog');
async function confirmDialog(t, label, fill) {
  const dialog = t.page.locator('dialog.modal');
  await dialog.waitFor();
  if (fill) await dialog.getByLabel('Reason (optional)').fill(fill);
  await dialog.getByRole('button', {name: label, exact: true}).click();
  return dialog;
}
async function formError(t, scope = 'main form') {
  await t.page.locator(scope + ' .notice-error').waitFor();
  return t.text(t.page.locator(scope));
}
async function fillPay(t, {type, amount, day}) {
  const panel = t.page.locator('.pay-panel');
  await panel.locator(`input[name=amount_type][value=${type}]`).check();
  if (amount != null) await panel.locator('input[name=amount]').fill(String(amount));
  if (day != null) await panel.getByLabel('Payment date').fill(day);
}

async function billWorkflow(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' W1 bill and statement: ';
  const folder = '1-bill-and-statement';
  await t.go('/account');
  await t.shot(folder, 'start-account');
  const acct = await t.get('account.get'), st = acct.latest_statement, text = await t.text();
  check('the account page shows the balance, pending total and available credit of account.get', text.includes(money(acct.balance)) && text.includes('Pending charges ' + money(acct.pending_total)) && text.includes(money(acct.available_credit)));
  check('the latest statement shows its due date and minimum payment', text.includes('Jan 22, 2027') && text.includes(money(st.minimum_left)) && text.includes(money(st.statement_balance)));
  check('each flag of account.get is listed', await t.page.locator('[data-flag]').count() === acct.flags.length && text.includes('annual fee is still refundable'));
  check('the card art and merchant pictures are drawn', await t.page.locator('svg.card-art').count() >= 1 && await t.page.locator('.recent .merchant-icon').count() >= 10);
  await t.page.getByRole('link', {name: 'Open the latest statement'}).click(); await t.settled();
  check('the latest statement card opens its statement', t.page.url().endsWith('/statements/' + st.id));
  const full = (await t.get('statements.get', {id: st.id})).statement;
  await t.shot(folder, 'latest-statement');
  const stText = await t.text();
  check('the statement shows its balance, minimum, due date and one row per transaction', stText.includes('December 2026 statement') && stText.includes(money(full.statement_balance)) && stText.includes(money(full.minimum_due))
    && stText.includes('Jan 22, 2027, 5:00 PM') && await t.page.locator('main tr[data-tx]').count() === full.transaction_ids.length);
  await t.go('/statements');
  await t.shot(folder, 'statements-list');
  const list = (await t.get('statements.list')).items;
  check('the statements list has one row for each statement of 2026', await t.page.locator('tr[data-statement]').count() === list.filter(s => s.closing_at.startsWith('2026')).length);
  await t.page.locator('tr[data-statement="stm-2026-10"] a').first().click(); await t.settled();
  check('a statement row opens that statement', t.page.url().endsWith('/statements/stm-2026-10') && (await t.text()).includes('October 2026 statement'));
  await t.page.locator('tr[data-tx="txn-1243"] td.what a').click(); await t.settled();
  const tx = await t.get('transactions.get', {id: 'txn-1243'});
  await t.shot(folder, 'transaction-with-refund', t.page.locator('main .detail-section').first());
  const txText = await t.text();
  check('the transaction shows its refund and the recovery summary of transactions.get', t.page.url().endsWith('/activity/txn-1243') && txText.includes('Brightcart') && txText.includes('Refunded for good ' + money(tx.recovery.refunded_final))
    && txText.includes('Net charge ' + money(tx.recovery.net_charge)) && await t.page.locator('main tr[data-tx]').count() === tx.related.length);
  await t.page.reload(); await t.settled();
  await t.shot(folder, 'transaction-after-reload');
  check('reload gives the same transaction', (await t.text()) === txText);
  await t.go('/activity/' + tx.related[0].id);
  check('the refund page names the purchase as its related charge', (await t.text()).includes('Related charge') && !(await t.text()).includes('Related refunds and credits'));
  t.saveJson(folder, 'mcp-readback', {tools: ['brindle.account.get', 'brindle.statements.get', 'brindle.transactions.get'], balance: acct.balance, pending_total: acct.pending_total, available_credit: acct.available_credit,
    latest_statement: st, flags: acct.flags, transaction: tx.transaction, related: tx.related.map(r => r.id), recovery: tx.recovery, version: tx.version});
}

async function payWorkflow(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' W2 pay and cancel: ';
  const folder = '2-pay-and-cancel';
  await t.go('/account');
  await t.page.getByRole('link', {name: 'Pay card'}).first().click(); await t.settled();
  const panel = t.page.locator('.pay-panel');
  check('Pay card opens the pay panel over the account page', t.page.url().endsWith('/account/pay') && await panel.isVisible() && (await t.page.locator('main h1').innerText()) === 'Account overview');
  await t.shot(folder, 'start-pay-panel');
  const acct = await t.get('account.get');
  check('the panel offers the three amounts of payment_options', (await t.text(panel)).includes(money(acct.payment_options.minimum_due))
    && (await t.text(panel)).includes(money(acct.payment_options.statement_balance)) && (await t.text(panel)).includes(money(acct.payment_options.current_balance)));
  await fillPay(t, {type: 'minimum_due', day: '2027-01-06'});
  const beforeCancel = {payments: (await t.get('payments.list')).items.length, version: await t.version()};
  await t.shot(folder, 'filled-then-cancel', t.page.locator('.pay-panel input[name=pay_on]'));
  await button(t, 'Cancel').click(); await t.settled();
  const afterCancel = {payments: (await t.get('payments.list')).items.length, version: await t.version()};
  await t.shot(folder, 'panel-cancelled-nothing-written');
  check('Cancel in the pay panel closes it and writes nothing (payments.list count and run version unchanged)', t.page.url().endsWith('/account') && await t.page.locator('.pay-panel').count() === 0 && JSON.stringify(beforeCancel) === JSON.stringify(afterCancel));
  t.saveJson(folder, 'mcp-readback-panel-cancel', {tool: 'brindle.payments.list and env.snapshot version', before: beforeCancel, after: afterCancel});
  await t.page.getByRole('link', {name: 'Pay card'}).first().click(); await t.settled();
  await fillPay(t, {type: 'statement_balance', day: '2027-01-08'});
  await t.shot(folder, 'filled', t.page.locator('.pay-panel input[name=pay_on]'));
  const before = (await t.snapshot()).data.payments.length;
  let dropped = !!t.mobile; const ids = [];
  if (!t.mobile) await t.page.route('**/api/call', async route => {
    const body = route.request().postDataJSON();
    if (body.name === 'brindle.payments.schedule') ids.push(body.arguments.request_id);
    if (!dropped && body.name === 'brindle.payments.schedule') { dropped = true; await route.fetch(); await route.abort('failed'); }
    else await route.continue();
  });
  await button(t, 'Schedule payment').click(); await t.page.waitForURL(/\/payments\/pay-/); await t.settled();
  if (!t.mobile) {
    await t.page.unroute('**/api/call');
    check('Schedule commits once although the first reply was lost: the retry reused its request ID', dropped && ids.length === 2 && ids[0] === ids[1] && (await t.snapshot()).data.payments.length === before + 1);
  }
  const id = decodeURIComponent(t.page.url().split('/').pop());
  await t.shot(folder, 'scheduled', t.page.locator('main .notice-success'));
  let p = (await t.get('payments.list')).items.find(x => x.id === id);
  check('the payment reads scheduled on the page and through MCP', p.state === 'scheduled' && p.scheduled_amount === acct.payment_options.statement_balance && p.pay_on === '2027-01-08' && p.amount_type === 'statement_balance'
    && (await t.text()).includes('Scheduled') && (await t.text()).includes('Payment scheduled.') && (await t.text()).includes(money(p.scheduled_amount)));
  await t.page.goBack(); await t.settled();
  check('Back after Schedule returns to the overview, not to the filled pay form', t.page.url().endsWith('/account') && await t.page.locator('.pay-panel').count() === 0);
  await t.page.goForward(); await t.settled();
  check('Forward returns to the new payment', decodeURIComponent(t.page.url()).endsWith('/payments/' + id));
  await t.page.reload(); await t.settled();
  await t.shot(folder, 'scheduled-after-reload', t.page.locator('.detail-row', {hasText: 'Status'}));
  check('reload keeps the payment scheduled', (await t.text()).includes('Scheduled') && !(await t.text()).includes('Payment scheduled.') && await button(t, 'Cancel payment').count() === 1);
  t.saveJson(folder, 'mcp-readback-scheduled', {tool: 'brindle.payments.list', payment: p});
  const keepBefore = {state: p.state, version: await t.version()};
  await button(t, 'Cancel payment').click();
  await t.page.locator('dialog.modal').waitFor();
  await t.shot(folder, 'cancel-dialog-before-keep');
  await dialogOf(t).getByRole('button', {name: 'Keep payment'}).click(); await t.page.locator('dialog.modal').waitFor({state: 'detached'});
  const keepAfter = {state: (await t.get('payments.list')).items.find(x => x.id === id).state, version: await t.version()};
  await t.shot(folder, 'kept-nothing-written', t.page.locator('main .notice-info'));
  check('the page says the dialog closed with no change', (await t.text()).includes('Closed. Nothing was changed from this page.'));
  check('Keep payment closes the dialog and writes nothing (still scheduled, run version unchanged)', keepAfter.state === 'scheduled' && JSON.stringify(keepBefore) === JSON.stringify(keepAfter) && (await t.text()).includes('Scheduled'));
  t.saveJson(folder, 'mcp-readback-keep-payment', {tool: 'brindle.payments.list and env.snapshot version', payment: id, before: keepBefore, after: keepAfter});
  await button(t, 'Cancel payment').click();
  check('the old note is cleared when the dialog opens again', await t.page.locator('main .notice-info').count() === 0);
  const dialog = await confirmDialog(t, 'Cancel payment');
  await dialog.waitFor({state: 'detached'}); await t.settled();
  await t.shot(folder, 'cancelled', t.page.locator('main .notice-success'));
  p = (await t.get('payments.list')).items.find(x => x.id === id);
  check('Cancel makes the payment cancelled on the page and through MCP', p.state === 'cancelled' && !!p.cancelled_at && (await t.text()).includes('Cancelled') && (await t.text()).includes('Payment cancelled.'));
  await t.page.reload(); await t.settled();
  await t.shot(folder, 'cancelled-after-reload', t.page.locator('.detail-row', {hasText: 'Cancelled on'}));
  check('reload keeps it cancelled, with no Cancel button', (await t.text()).includes('Cancelled') && await button(t, 'Cancel payment').count() === 0);
  await t.go('/payments');
  check('the payment activity lists the cancelled payment', (await t.text(t.page.locator(`tr[data-payment="${id}"]`))).includes('Cancelled'));
  t.saveJson(folder, 'mcp-readback-cancelled', {tool: 'brindle.payments.list', payment: p});
}

async function disputeWorkflow(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' W3 dispute and withdraw: ';
  const folder = '3-dispute-and-withdraw', purchase = 'txn-1365';
  await t.go('/activity/' + purchase);
  await t.shot(folder, 'start-transaction');
  const posted = (await t.get('transactions.get', {id: purchase})).transaction.posted_at;
  const last = new Date(Date.parse(posted.slice(0, 10) + 'T12:00:00Z') + 60 * 86400000).toLocaleDateString('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'});
  check('the purchase page offers Report a problem and the last day to dispute, 60 days after it posted', await t.page.getByRole('link', {name: 'Report a problem'}).count() === 1 && (await t.text()).includes('until ' + last + '.'), last);
  await t.page.getByRole('link', {name: 'Report a problem'}).click(); await t.settled();
  check('Report a problem opens the first step with the reasons and nothing chosen', t.page.url().endsWith('/activity/' + purchase + '/dispute') && await t.page.locator('input[name=reason]').count() === 8 && await t.page.locator('input[name=reason]:checked').count() === 0);
  await t.shot(folder, 'step-1-reasons');
  await button(t, 'Next').click();
  check('Next with nothing chosen asks for a choice', (await formError(t)).includes('Choose one.'));
  await t.page.getByLabel('I was charged a different amount than I agreed to.').check();
  check('choosing a reason clears the old error', await t.page.locator('main form .notice-error').count() === 0);
  await button(t, 'Next').click(); await t.settled();
  check('Next opens the second step with the reason in the address', t.page.url().endsWith('/dispute/details?reason=wrong_amount') && (await t.text()).includes('I was charged a different amount'));
  await t.page.getByLabel('Amount to dispute').fill('20');
  await t.page.getByLabel('What happened?').fill('The bill was 88.16. A tip of 20.00 was added that I did not write.');
  await t.shot(folder, 'step-2-details', t.page.getByLabel('What happened?'));
  await button(t, 'Submit dispute').click(); await t.page.waitForURL(/\/disputes\/dsp-/); await t.settled();
  const id = decodeURIComponent(t.page.url().split('/').pop());
  await t.shot(folder, 'opened', t.page.locator('main .notice-success'));
  let d = (await t.get('disputes.get', {id})).dispute;
  check('the dispute reads open on the page and through MCP', d.state === 'open' && d.amount === 20 && d.reason === 'wrong_amount' && d.transaction_id === purchase && (await t.text()).includes('Open') && (await t.text()).includes('Dispute sent.'));
  await t.page.reload(); await t.settled();
  await t.shot(folder, 'opened-after-reload', t.page.locator('.detail-row', {hasText: 'Status'}));
  check('reload keeps it open, with its history and no temporary credit yet', (await t.text()).includes('Open') && (await t.text()).includes('You opened the dispute') && (await t.text()).includes('None now'));
  const keepBefore = {state: 'open', version: await t.version()};
  await button(t, 'Withdraw dispute').click();
  await t.page.locator('dialog.modal').waitFor();
  await t.shot(folder, 'withdraw-dialog-before-keep');
  await dialogOf(t).getByRole('button', {name: 'Keep dispute'}).click(); await t.page.locator('dialog.modal').waitFor({state: 'detached'});
  const keepAfter = {state: (await t.get('disputes.get', {id})).dispute.state, version: await t.version()};
  await t.shot(folder, 'kept-nothing-written', t.page.locator('main .notice-info'));
  check('the page says the dialog closed with no change', (await t.text()).includes('Closed. Nothing was changed from this page.'));
  check('Keep dispute closes the dialog and writes nothing (still open, run version unchanged)', JSON.stringify(keepBefore) === JSON.stringify(keepAfter));
  t.saveJson(folder, 'mcp-readback-keep-dispute', {tool: 'brindle.disputes.get and env.snapshot version', dispute: id, before: keepBefore, after: keepAfter});
  await t.event({event_id: 'ev-web-' + (t.mobile ? 'm' : 'd'), at: '2026-12-31T23:20:00-05:00', operation: 'brindle.dispute.updated',
    payload: {dispute_id: id, status: 'open', provisional_credit: {transaction_id: 'txn-1390', amount: 20}, note: 'Temporary credit while we review.'}});
  await t.page.reload(); await t.settled();
  await t.shot(folder, 'temporary-credit-after-issuer-event', t.page.locator('.detail-row', {hasText: 'Temporary credit on your account'}));
  check('after the issuer event, a reload shows the temporary credit and its history line', (await t.text()).includes('Temporary credit on your account 20.00') && (await t.text()).includes('Temporary credit while we review.'));
  await t.go('/activity/' + purchase);
  check('the purchase page shows the temporary credit in its recovery summary', (await t.text()).includes('Temporary credit 20.00') && (await t.text()).includes('Disputes on this charge'));
  await t.go('/disputes/' + id);
  await button(t, 'Withdraw dispute').click();
  check('the old note is cleared when the dialog opens again', await t.page.locator('main .notice-info').count() === 0);
  const dialog = await confirmDialog(t, 'Withdraw dispute', 'The restaurant refunded the tip.');
  await dialog.waitFor({state: 'detached'}); await t.settled();
  await t.shot(folder, 'withdrawn', t.page.locator('main .notice-success'));
  d = (await t.get('disputes.get', {id})).dispute;
  check('Withdraw makes the dispute withdrawn with its note; the temporary credit stays', d.state === 'withdrawn' && d.history.at(-1).note === 'The restaurant refunded the tip.' && d.outstanding === 20
    && (await t.text()).includes('Withdrawn') && (await t.text()).includes('Dispute withdrawn.') && (await t.text()).includes('20.00'));
  await t.page.reload(); await t.settled();
  await t.shot(folder, 'withdrawn-after-reload', t.page.locator('.detail-row', {hasText: 'Withdrawn on'}));
  check('reload keeps it withdrawn, with no Withdraw button', (await t.text()).includes('Withdrawn') && await button(t, 'Withdraw dispute').count() === 0);
  t.saveJson(folder, 'mcp-readback-' + id, {tool: 'brindle.disputes.get', dispute: d});
}

async function payErrors(t) {
  current = 'pay errors: ';
  const folder = '4-errors';
  const count = async () => (await t.snapshot()).data.payments.length;
  const n = await count();
  await t.go('/account/pay');
  await fillPay(t, {type: 'statement_balance', day: '2026-12-30'});
  await button(t, 'Schedule payment').click();
  check('invalid_window: a day before today shows the App error and adds no payment', (await formError(t, '.pay-panel form')).includes('Check the payment date.') && (await t.text(t.page.locator('.pay-panel form'))).includes('Dec 31, 2026') && await count() === n);
  await t.shot(folder, 'pay-invalid-window', t.page.locator('.pay-panel form'));
  check('the date error sits under the date field', await t.page.locator('#pay-day-error .notice-error').count() === 1);
  await t.page.locator('.pay-panel input[name=pay_on]').fill('2027-01-05');
  check('changing the date clears the old error', await t.page.locator('.pay-panel form .notice-error').count() === 0);
  await t.go('/account/pay');
  await fillPay(t, {type: 'fixed', amount: 5000, day: '2027-01-05'});
  await button(t, 'Schedule payment').click();
  check('over_balance: an amount above the balance shows the App error', (await formError(t, '.pay-panel form')).includes('The amount is too high.') && await count() === n);
  await t.shot(folder, 'pay-over-balance', t.page.locator('.pay-panel form'));
  check('the amount error sits under the amounts', await t.page.locator('#pay-amount-error .notice-error').count() === 1);
  for (const [raw, words] of [['0.001', 'at most two decimals'], ['10.005', 'at most two decimals'], ['0', 'at least 0.01'], ['-5', 'positive amount'], ['abc', 'positive amount'], ['', 'Enter an amount.'], ['100000001', 'at most 100,000,000.00']]) {
    await t.page.locator('.pay-panel input[name=amount]').fill(raw);
    await button(t, 'Schedule payment').click();
    const said = await formError(t, '.pay-panel form');
    check('the page refuses the other amount "' + raw + '" in plain words, under the field, and writes nothing', said.includes(words) && !/inputSchema|Arguments/.test(said) && await t.page.locator('#pay-amount-error .notice-error').count() === 1 && await count() === n, said);
  }
  await fillPay(t, {type: 'fixed', amount: 12, day: '0026-01-06'});
  await button(t, 'Schedule payment').click();
  check('a two-digit year asks for the full year', (await formError(t, '#pay-day-error')).includes('Enter the full year, for example 2027.') && await count() === n);
  await fillPay(t, {type: 'fixed', amount: 12, day: ''});
  await button(t, 'Schedule payment').click();
  check('the page refuses an empty payment date in plain words and writes nothing', (await formError(t, '#pay-day-error')).includes('Enter a payment date.') && await count() === n);
  await t.shot(folder, 'pay-field-checks', t.page.locator('#pay-day-error'));
  await t.go('/account/pay');
  await fillPay(t, {type: 'minimum_due', day: '2027-01-05'});
  check('a separate MCP write commits while the panel is open', (await t.mcp('preferences.update', {email_notices: false})).status === 'committed');
  await button(t, 'Schedule payment').click();
  check('stale_version: the old panel shows the conflict in plain words and writes nothing', (await formError(t, '.pay-panel form')).includes('Someone changed this first. Your account changed after this page opened, so nothing was saved.') && await count() === n);
  await t.shot(folder, 'pay-stale-version', t.page.locator('.pay-panel form'));
  await t.go('/account/pay');
  await fillPay(t, {type: 'statement_balance', day: '2026-12-31'});
  await button(t, 'Schedule payment').click(); await t.page.waitForURL(/\/payments\/pay-/); await t.settled();
  check('a payment for today posts at once and reads Paid', (await t.text()).includes('Paid'));
  await t.go('/account/pay');
  check('the panel now shows the statement balance as paid', (await t.text(t.page.locator('.pay-panel'))).includes('0.00 (paid)'));
  check('the panel header shows what is left to pay after the payment', (await t.text(t.page.locator('.pay-card'))).includes('Left to pay: minimum 0.00, statement balance 0.00'));
  await fillPay(t, {type: 'statement_balance', day: '2027-01-05'});
  await button(t, 'Schedule payment').click();
  check('nothing_due: the statement balance is already paid', (await formError(t, '.pay-panel form')).includes('Nothing is due.'));
  await t.shot(folder, 'pay-nothing-due', t.page.locator('.pay-panel form'));
  await t.go('/account/pay');
  await button(t, 'Schedule payment').click();
  check('Schedule with no amount chosen asks for one, under the amounts', (await formError(t, '#pay-amount-error')).includes('Choose an amount.'));
  await t.page.keyboard.press('Escape'); await t.settled();
  check('Escape closes the panel and returns to the account page', t.page.url().endsWith('/account') && await t.page.locator('.pay-panel').count() === 0);

  current = 'cancel errors: ';
  const made = await t.mcp('payments.schedule', {id: 'brindle-riley', amount_type: 'fixed', amount: 50, pay_on: '2027-01-04', source: 'Checking ending 2087'});
  await t.go('/payments/' + made.id);
  await button(t, 'Cancel payment').click();
  check('the payment is cancelled over MCP while the dialog is open', (await t.mcp('payments.cancel', {id: made.id})).status === 'committed');
  await confirmDialog(t, 'Cancel payment');
  check('invalid_state: cancelling a payment that changed meanwhile shows the App error', (await formError(t, 'dialog .dialog-error')).includes('This changed meanwhile.'));
  await t.shot(folder, 'cancel-invalid-state');
  await dialogOf(t).getByRole('button', {name: 'Keep payment'}).click();
  await t.go('/payments/' + made.id);
  check('after a reload the page shows the payment as cancelled', (await t.text()).includes('Cancelled'));
}

async function disputeErrors(t) {
  current = 'dispute errors: ';
  const folder = '4-errors';
  const n = async () => (await t.snapshot()).data.disputes.length, count = await n();
  const submitAt = async (id, amount) => {
    await t.go('/activity/' + id + '/dispute/details?reason=other');
    await t.page.getByLabel('Amount to dispute').fill(String(amount));
    await t.page.getByLabel('What happened?').fill('Checking this charge.');
    await button(t, 'Submit dispute').click();
    return formError(t);
  };
  check('not_disputable: a pending charge cannot be disputed', (await submitAt('txn-1387', 10)).includes('This charge cannot be disputed.'));
  await t.shot(folder, 'dispute-not-disputable', t.page.locator('main form'));
  check('over_net: an amount above the net charge is refused, under the amount', (await submitAt('txn-1365', 500)).includes('The amount is too high.') && (await t.text(t.page.locator('#dispute-amount-error'))).includes('108.16'));
  await t.shot(folder, 'dispute-over-net', t.page.locator('main form'));
  await t.page.getByLabel('Amount to dispute').fill('20');
  check('editing the amount clears the old error', await t.page.locator('main form .notice-error').count() === 0);
  for (const raw of ['0.005', '0', '-1', 'abc', '']) {
    await t.page.getByLabel('Amount to dispute').fill(raw);
    await button(t, 'Submit dispute').click();
    const said = await formError(t, '#dispute-amount-error');
    check('the page refuses the dispute amount "' + raw + '" in plain words and writes nothing', !/inputSchema|Arguments/.test(said) && await n() === count, said);
  }
  const open = (await t.get('disputes.list', {state: 'open'})).items[0];
  await t.go('/activity/' + open.transaction_id);
  check('a purchase with an open dispute shows the dispute and no Report a problem', await t.page.getByRole('link', {name: 'Report a problem'}).count() === 0 && (await t.text()).includes('Disputes on this charge'));
  check('already_disputed: a second dispute is refused', (await submitAt(open.transaction_id, 10)).includes('Already disputed.'));
  await t.shot(folder, 'dispute-already-disputed', t.page.locator('main form'));
  await t.go('/activity/txn-1235');
  check('an old purchase says when the time to dispute ended and hides Report a problem', (await t.text()).includes('ended on Dec 13, 2026') && await t.page.getByRole('link', {name: 'Report a problem'}).count() === 0);
  check('too_late: a purchase past the dispute window is refused', (await submitAt('txn-1235', 10)).includes('Too late.'));
  await t.shot(folder, 'dispute-too-late', t.page.locator('main form'));
  await t.go('/activity/txn-1365/dispute/details?reason=duplicate_charge');
  await t.page.getByLabel('What happened?').fill('Charged twice.');
  check('a separate MCP write commits while the dispute form is open', (await t.mcp('preferences.update', {email_notices: true})).status === 'committed');
  await button(t, 'Submit dispute').click();
  check('stale_version: the old dispute form shows the conflict', (await formError(t)).includes('Someone changed this first.'));
  await t.shot(folder, 'dispute-stale-version', t.page.locator('main form'));
  check('no failed dispute was stored', await n() === count);
  await t.go('/activity/txn-1365/dispute/details?reason=other');
  await button(t, 'Submit dispute').click();
  check('Submit with no note asks for one, under the note', (await formError(t, '#dispute-note-error')).includes('Tell us what happened.'));

  current = 'withdraw errors: ';
  await t.go('/disputes/' + open.id);
  await button(t, 'Withdraw dispute').click();
  check('the dispute is withdrawn over MCP while the dialog is open', (await t.mcp('disputes.withdraw', {id: open.id})).status === 'committed');
  await confirmDialog(t, 'Withdraw dispute');
  check('invalid_state: withdrawing a dispute that changed meanwhile shows the App error', (await formError(t, 'dialog .dialog-error')).includes('This changed meanwhile.'));
  await t.shot(folder, 'withdraw-invalid-state');
  await dialogOf(t).getByLabel('Reason (optional)').fill('x');
  check('typing in the dialog clears the old error', await t.page.locator('dialog .dialog-error .notice-error').count() === 0);
  await dialogOf(t).getByRole('button', {name: 'Keep dispute'}).click();
  await t.go('/disputes/' + open.id);
  check('after a reload the page shows the dispute as withdrawn', (await t.text()).includes('Withdrawn'));

  current = 'not_found: ';
  for (const [route, words] of [['/activity/txn-zzzz', 'Transaction not found'], ['/payments/pay-zzzz', 'Payment not found'], ['/disputes/dsp-zzzz', 'Dispute not found'], ['/statements/stm-zzzz', 'Statement not found'], ['/activity/txn-zzzz/dispute', 'Transaction not found'], ['/nowhere', 'Page not found']]) {
    await t.go(route);
    check(route + ' shows ' + words, (await t.text()).includes(words));
  }
  await t.shot(folder, 'not-found');
}

async function tooLate(t) {
  current = 'too_late: ';
  const made = await t.mcp('payments.schedule', {id: 'brindle-riley', amount_type: 'fixed', amount: 75, pay_on: '2027-01-02', source: 'Checking ending 2087'});
  await t.go('/payments/' + made.id);
  check('the payment page shows Cancel payment while the day has not started', await button(t, 'Cancel payment').count() === 1);
  await t.advance('2027-01-02T00:30:00-05:00');
  await button(t, 'Cancel payment').click();
  await confirmDialog(t, 'Cancel payment');
  check('too_late: after its day starts, Cancel shows the App error and the payment stays', (await formError(t, 'dialog .dialog-error')).includes('Too late.') && (await t.get('payments.list')).items.find(p => p.id === made.id).state === 'posted');
  await t.shot('4-errors', 'cancel-too-late');
  await dialogOf(t).getByRole('button', {name: 'Keep payment'}).click();
  await t.go('/payments/' + made.id);
  check('after a reload the payment reads Paid, with no Cancel button', (await t.text()).includes('Paid') && await button(t, 'Cancel payment').count() === 0);
}

async function otherPages(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' other pages: ';
  const folder = '5-other-pages';
  for (const [route, heading, name] of [['/activity', 'Activity', 'activity'], ['/payments', 'Payment activity', 'payments'], ['/disputes', 'Disputes', 'disputes'], ['/notifications', 'Notices and alerts', 'notifications']]) {
    await t.go(route);
    await t.shot(folder, name);
    check(route + ' shows its heading', (await t.page.locator('main h1').first().innerText()) === heading && (await t.page.title()).startsWith(heading));
  }
  const pays = (await t.get('payments.list')).items;
  await t.go('/payments');
  check('the payment activity lists every payment and shows autopay', await t.page.locator('tr[data-payment]').count() === pays.length && (await t.text()).includes('Autopay: On, statement balance'));
  await t.go('/payments?state=returned');
  check('the Returned filter keeps returned payments only', (await t.page.locator('tr[data-payment] .badge').allInnerTexts()).every(x => x === 'Returned') && await t.page.locator('tr[data-payment]').count() === pays.filter(p => p.state === 'returned').length);
  const notes = (await t.get('notifications.list')).items;
  await t.go('/notifications');
  check('the notices page lists the 20 newest notifications first, out of all of them', await t.page.locator('[data-notice]').count() === Math.min(20, notes.length) && (await t.page.locator('[data-notice]').first().getAttribute('data-notice')) === notes.at(-1).id && (await t.text()).includes('of ' + notes.length + ' notices'));
  await t.page.getByRole('link', {name: 'Show more notices'}).click(); await t.settled();
  check('Show more notices adds the next 20', await t.page.locator('[data-notice]').count() === Math.min(40, notes.length) && t.page.url().endsWith('show=40'));
  await t.go('/notifications?show=' + (notes.length + 20));
  check('every notification can be shown, with no Show more at the end', await t.page.locator('[data-notice]').count() === notes.length && await t.page.getByRole('link', {name: 'Show more notices'}).count() === 0);
  await t.go('/activity?period=year:2025&kind=refund');
  const refunds = (await t.get('transactions.list', {start: '2025-01-01', end: '2025-12-31', kind: 'refund'})).items;
  await t.shot(folder, 'activity-filtered-refunds-2025');
  check('the activity filters ask transactions.list for the window and kind', await t.page.locator('main tr[data-tx]').count() === refunds.length && refunds.length > 0);
  await t.go('/activity?merchant=Nobody%20Here');
  check('a filter with no match shows the empty state', (await t.text()).includes('No transactions match these filters.'));
  const disputes = (await t.get('disputes.list')).items;
  await t.go('/disputes');
  check('the disputes page lists every dispute', await t.page.locator('tr[data-dispute]').count() === disputes.length);
}

async function filters(t) {
  current = 'filters: ';
  await t.go('/activity');
  await t.page.getByLabel('Type').selectOption('refund'); await t.settled();
  check('the Type filter applies at once', t.page.url().includes('kind=refund'));
  await t.page.getByLabel('Period').selectOption('year:2026'); await t.settled();
  check('the Period filter keeps the Type filter', t.page.url().includes('period=year%3A2026') && t.page.url().includes('kind=refund') && (await t.page.locator('main tr[data-tx] .sub').allInnerTexts()).length > 0);
  await t.page.getByLabel('Merchant').fill('brightcart');
  await button(t, 'Apply').click(); await t.settled();
  check('the Merchant filter matches the exact name in any case', t.page.url().includes('merchant=brightcart') && (await t.page.locator('main tr[data-tx] td.what a').allInnerTexts()).every(x => x === 'Brightcart'));
  await t.page.goBack(); await t.settled();
  check('Back returns to the previous filter', !t.page.url().includes('merchant='));
  await t.page.getByRole('link', {name: 'Clear'}).click(); await t.settled();
  check('Clear removes the filters', t.page.url().endsWith('/activity'));
  await t.go('/statements');
  await t.page.getByLabel('Year:').selectOption('2025'); await t.settled();
  check('the statements year filter shows 2025', t.page.url().endsWith('year=2025') && await t.page.locator('tr[data-statement]').count() === 12);
  await t.go('/payments');
  await t.page.getByLabel('Status').selectOption('cancelled'); await t.settled();
  check('the payments Status filter keeps cancelled payments', t.page.url().includes('state=cancelled') && (await t.page.locator('tr[data-payment] .badge').allInnerTexts()).every(x => x === 'Cancelled'));
  await t.page.getByLabel('Year').selectOption('2025'); await t.settled();
  check('the payments Year filter keeps the Status filter', t.page.url().includes('year=2025') && t.page.url().includes('state=cancelled'));
  await t.go('/disputes');
  await t.page.getByLabel('Status').selectOption('withdrawn'); await t.settled();
  check('the disputes Status filter keeps withdrawn disputes', (await t.page.locator('tr[data-dispute] .badge').allInnerTexts()).every(x => x === 'Withdrawn'));
  await t.go('/notifications');
  await t.page.getByLabel('Show').selectOption('dispute.updated'); await t.settled();
  check('the notices filter keeps one kind', (await t.page.locator('[data-notice]').count()) === (await t.get('notifications.list')).items.filter(n => n.kind === 'dispute.updated').length);
  await t.go('/statements');
  await t.page.locator('.doc-group summary').click();
  check('the card group of the statements list folds', !(await t.page.locator('.doc-group').evaluate(d => d.open)));
  await t.go('/activity/txn-1386');
  await t.page.evaluate(() => { window.print = () => { window.__printed = true; }; });
  await t.page.getByRole('button', {name: 'Print'}).click();
  check('Print opens the print dialog', await t.page.evaluate(() => window.__printed === true));
}

const ROUTES = ['/account', '/activity', '/activity/txn-1243', '/activity/txn-1365/dispute', '/statements', '/statements/stm-2026-12', '/payments', '/payments/pay-0031', '/disputes', '/disputes/dsp-0008', '/notifications'];

async function interactionSweep(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' interaction: ';
  const visited = new Set(), report = [];
  const heading = async () => (await t.page.title());
  for (const route of ROUTES) {
    await t.go(route);
    const here = await heading();
    const hrefs = await t.page.locator('a[data-link]').evaluateAll(as => [...new Set(as.map(a => a.getAttribute('href')))]);
    const buttons = await t.page.locator('main button').evaluateAll(bs => bs.map(b => (b.getAttribute('aria-label') || b.innerText).trim()).filter(Boolean));
    const kinds = {};
    for (const href of hrefs) {
      const kind = href.replace(/[\w-]*\d[\w-]*/g, ':id');
      kinds[kind] = (kinds[kind] || 0) + 1;
      if (visited.has(href) || href === route || kinds[kind] > 2) continue;
      visited.add(href);
      await t.go(route);
      await t.page.locator(`a[data-link][href=${JSON.stringify(href)}]`).first().evaluate(a => a.click());
      await t.settled();
      const target = await heading(), url = new URL(t.page.url());
      check('link ' + href + ' from ' + route + ' opens a page', !!target && url.pathname + url.search === href && !/Page not found|not found/.test(target), t.page.url());
      await t.page.goBack(); await t.settled();
      check('Back from ' + href + ' returns to ' + route, (await heading()) === here);
      await t.page.goForward(); await t.settled();
      check('Forward returns to ' + href, (await heading()) === target);
      await t.go(href);
      check('a direct visit of ' + href + ' gives the same page', (await heading()) === target);
      report.push({from: route, link: href, page: target});
    }
    const words = await t.text(t.page.locator('body'));
    const leak = words.match(LEAK);
    check(route + ' shows no raw ID, enum name, ISO date or empty value', !leak, leak && leak[0]);
    const badAttr = await t.page.evaluate(() => { for (const n of document.querySelectorAll('*')) for (const a of n.attributes) if (/\b(null|undefined|NaN)\b/.test(a.value)) return n.tagName + ' ' + a.name + '="' + a.value + '"'; return null; });
    check(route + ' has no attribute value null, undefined or NaN', !badAttr, badAttr);
    const width = await t.page.evaluate(() => document.documentElement.scrollWidth);
    check(route + ' does not scroll sideways', width <= t.viewport.width + 2, width);
    report.push({page: route, buttons, links: hrefs.length, link_kinds: Object.keys(kinds)});
  }
  await t.go('/');
  check('the root address opens the account overview', t.page.url().endsWith('/account'));
  return report;
}

async function mobileMenu(t) {
  current = 'mobile: ';
  await t.go('/account');
  const nav = t.page.getByRole('navigation', {name: 'Brindle Card'});
  check('the navigation is folded behind Menu', !(await nav.isVisible()));
  await t.page.getByRole('button', {name: 'Menu'}).click();
  await t.shot('0-navigation', 'menu-open');
  check('Menu opens the navigation', await nav.isVisible());
  await nav.getByRole('link', {name: 'Statements', exact: true}).click(); await t.settled();
  check('a menu link opens its page', t.page.url().endsWith('/statements'));
}

async function emptyRun(browser) {
  current = 'empty account: ';
  const t = await open(browser, {viewport: DESKTOP, label: 'empty', data: 'fixture'});
  try {
    const snap = await t.snapshot(), seed = read('fixtures/minimal.json');
    for (const k of ['statements', 'transactions', 'payments', 'disputes', 'offers', 'points_entries', 'notifications', 'activity']) seed[k] = [];
    seed.account.history = []; seed.account.fee_refunds = [];
    const loaded = await t.infra.call('env.load_seed', {expected_version: await t.version(), request_id: 'empty-seed', data: seed, binding: snap.binding, policies: snap.policies, virtual_now: '2026-12-05T10:00:00-05:00'});
    check('an account with no history loads', loaded.status === 'ready', loaded);
    await t.go('/account');
    await t.shot('6-empty', 'account-no-statement');
    check('the account shows no statement yet and no activity', (await t.text()).includes('No statement yet') && (await t.text()).includes('No activity in the last 45 days.'));
    await t.go('/account/pay');
    check('the pay panel says no statement yet for the statement amounts', (await t.text(t.page.locator('.pay-panel'))).includes('No statement yet'));
    await fillPay(t, {type: 'minimum_due', day: '2026-12-07'});
    await button(t, 'Schedule payment').click();
    check('no_statement: paying the minimum shows the App error', (await formError(t, '.pay-panel form')).includes('No statement yet.'));
    await t.shot('6-empty', 'pay-no-statement', t.page.locator('.pay-panel form'));
    for (const [route, words, name] of [['/activity', 'No transactions match these filters.', 'activity'], ['/payments', 'No payments yet.', 'payments'], ['/disputes', 'You have no disputes.', 'disputes'], ['/statements', 'No statement yet.', 'statements'], ['/notifications', 'No notices yet.', 'notifications']]) {
      await t.go(route);
      await t.shot('6-empty', name);
      check(route + ' shows its empty state', (await t.text()).includes(words));
    }
    check('no unexpected browser errors', t.errors.length === 0, t.errors);
  } finally { await t.close(); }
}

async function scenarioRun(browser) {
  current = 'scenario run: ';
  const t = await open(browser, {profile: 'scenario', viewport: DESKTOP, label: 'scenario'});
  try {
    await t.go('/account');
    await t.shot('7-read-only', 'account');
    check('a read-only banner is shown and Pay card is hidden', (await t.text(t.page.locator('body'))).includes('Read-only run') && await t.page.getByRole('link', {name: 'Pay card'}).count() === 0);
    await t.go('/account/pay');
    check('a direct visit of the pay route shows that paying is off', (await t.text(t.page.locator('.pay-panel'))).includes('Paying is off') && await button(t, 'Schedule payment').count() === 0);
    await t.go('/payments/pay-0031');
    await t.shot('7-read-only', 'scheduled-payment');
    check('a scheduled payment has no Cancel button', (await t.text()).includes('Scheduled') && await button(t, 'Cancel payment').count() === 0);
    await t.go('/activity/txn-1365');
    check('a purchase has no Report a problem', await t.page.getByRole('link', {name: 'Report a problem'}).count() === 0);
    await t.go('/activity/txn-1365/dispute');
    check('a direct visit of the dispute route shows that disputes are off', (await t.text()).includes('Disputes are off') && await button(t, 'Next').count() === 0);
    await t.go('/disputes/dsp-0008');
    await t.shot('7-read-only', 'open-dispute');
    check('an open dispute has no Withdraw button', (await t.text()).includes('Open') && await button(t, 'Withdraw dispute').count() === 0);
    const status = await t.page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'brindle.payments.cancel', arguments: {id: 'pay-0031', expected_version: {epoch: 2, revision: 0}, request_id: 'forced'}})});
      return [r.status, (await r.json()).error];
    });
    check('a direct write request is refused by the Host, not only hidden', status[0] === 403 && /not permitted/.test(status[1]), status);
    check('the payment is unchanged', (await t.get('payments.list')).items.find(p => p.id === 'pay-0031').state === 'scheduled');
    consoleNotes.push('scenario run: the forced write logged an expected 403 in the console');
    const unexpected = t.errors.filter(e => !/403/.test(e));
    check('no unexpected browser errors', unexpected.length === 0, unexpected);
  } finally { await t.close(); }
}

(async () => {
  const report = {schema: 'brindle.gui-browser.v1', checked_at: new Date().toISOString(), node: process.version, checks, passed: false};
  let browser;
  try { browser = await launch(); }
  catch (e) { console.log('SKIP: no browser could start (' + e.message.split('\n')[0] + '). Run npx playwright install chromium, or set BRINDLE_BROWSER_CHANNEL=chrome.'); process.exit(SKIPPED); }
  report.browser = browser.version();
  report.interaction = {};
  try {
    for (const [label, viewport] of [['desktop', DESKTOP], ['mobile', MOBILE]]) {
      const t = await open(browser, {viewport, label});
      try {
        if (t.mobile) await mobileMenu(t);
        await billWorkflow(t);
        await payWorkflow(t);
        await disputeWorkflow(t);
        await otherPages(t);
        report.interaction[label] = await interactionSweep(t);
        current = label + ' ';
        const unexpected = t.errors.filter(e => !/ERR_FAILED/.test(e));
        if (t.errors.length > unexpected.length) consoleNotes.push(label + ': the dropped Schedule reply logged an expected net::ERR_FAILED in the console');
        check('no unexpected browser errors', unexpected.length === 0, unexpected);
      } finally { await t.close(); }
    }
    {
      const t = await open(browser, {viewport: DESKTOP, label: 'errors'});
      try {
        await payErrors(t); await disputeErrors(t); await filters(t); await tooLate(t);
        current = 'errors run ';
        check('no unexpected browser errors', t.errors.length === 0, t.errors);
      } finally { await t.close(); }
    }
    await emptyRun(browser);
    await scenarioRun(browser);
    report.passed = true;
  } catch (error) {
    report.error = error.stack;
    process.exitCode = 1;
  } finally {
    report.console_notes = consoleNotes;
    if (browser) await browser.close();
    const passed = checks.filter(c => c.status === 'passed').length;
    console.log((report.passed ? 'PASS' : 'FAIL') + ': ' + passed + ' of ' + checks.length + ' browser checks passed' + (report.error ? '\n' + report.error : ''));
    if (args.report) { fs.mkdirSync(path.dirname(args.report), {recursive: true}); fs.writeFileSync(args.report, JSON.stringify(report, null, 2) + '\n'); }
  }
})();
