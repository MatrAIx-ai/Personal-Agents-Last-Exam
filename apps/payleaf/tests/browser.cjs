#!/usr/bin/env node
'use strict';
// Usage: node apps/payleaf/tests/browser.cjs [--report FILE] [--evidence DIR]. Without Playwright or a browser it prints SKIP and exits 77.
const assert = require('node:assert/strict'), crypto = require('node:crypto'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');

const SKIPPED = 77;
const DIR = path.resolve(__dirname, '..');
const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
  if (!['--report', '--evidence'].includes(process.argv[i]) || !process.argv[i + 1]) { console.error('Usage: node tests/browser.cjs [--report FILE] [--evidence DIR]'); process.exit(2); }
  args[process.argv[i].slice(2)] = path.resolve(process.argv[i + 1]);
}
let chromium, startPayleaf, Client;
try { ({chromium} = require('playwright')); }
catch { console.log('SKIP: the pinned Playwright package is not installed. Run npm ci at the repository root.'); process.exit(SKIPPED); }
try {
  ({startPayleaf} = require('../examples/web.cjs'));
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
const hours = n => Number(n).toLocaleString('en-US', {minimumFractionDigits: 1, maximumFractionDigits: 1}) + ' h';

async function launch() {
  const options = {headless: true};
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) options.executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  else if (process.env.PAYLEAF_BROWSER_CHANNEL) options.channel = process.env.PAYLEAF_BROWSER_CHANNEL;
  return chromium.launch(options);
}

async function open(browser, {profile = 'sandbox', viewport, label, data = 'fixture'}) {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'payleaf-browser-'));
  const host = await startPayleaf({run: 'browser-' + label, stateDir, profile, data});
  const infra = new Client('payleaf', 'infra', host.run, stateDir, 'payleaf-browser-infra', {registry: host.registry});
  const agent = new Client('payleaf', 'agent', host.run, stateDir, 'payleaf-browser-readback', {registry: host.registry});
  await infra.initialize(); await agent.initialize();
  const context = await browser.newContext({viewport, timezoneId: 'Asia/Tokyo'});
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(host.accessUrl);
  await page.locator('#app[aria-busy="false"] main').waitFor();
  const t = {host, infra, agent, page, context, errors, stateDir, viewport, mobile: viewport.width < 600};
  t.get = async (name, a = {}) => { const r = await agent.call('payleaf.' + name, a); assert.equal(r.status, 'ok', name + ' ' + JSON.stringify(r)); return r; };
  t.version = async () => (await infra.call('env.snapshot')).version;
  t.snapshot = async () => (await infra.call('env.snapshot')).snapshot;
  t.mcp = async (name, a) => agent.call('payleaf.' + name, {...a, expected_version: await t.version(), request_id: 'mcp-' + name + '-' + Date.now()});
  t.event = async event => { const r = await infra.call('env.apply_event', {expected_version: await t.version(), event}); assert.equal(r.status, 'committed', JSON.stringify(r)); return r; };
  t.advance = async iso => { const r = await infra.call('env.advance_time', {expected_version: await t.version(), virtual_now: iso, request_id: 'adv-' + iso.replace(/\W/g, '')}); assert.equal(r.status, 'committed', JSON.stringify(r)); };
  t.go = async route => { await page.goto(host.url + route); await t.settled(); };
  t.settled = async () => { await page.locator('#app[aria-busy="false"] main').waitFor(); await page.waitForTimeout(80); };
  t.text = async (locator = page.locator('main')) => (await locator.innerText()).replace(/\s+/g, ' ');
  t.close = async () => { await context.close(); await agent.close(); await infra.close(); await host.close(); fs.rmSync(stateDir, {recursive: true, force: true}); };
  const shotNo = {}, shotHashes = {};
  t.shot = async (folder, name, focus, sameAs) => {
    const words = (await page.locator('body').innerText()).replace(/\s+/g, ' ');
    const empty = words.match(/\b(null|undefined|NaN)\b/);
    check('state ' + folder + '/' + name + ' shows no null, undefined or NaN', !empty, empty && words.slice(Math.max(0, empty.index - 60), empty.index + 20));
    const attrs = await badAttributes(page);
    check('state ' + folder + '/' + name + ' has no attribute value null, undefined or NaN', attrs.length === 0, attrs);
    if (!args.evidence) return;
    const dir = path.join(args.evidence, t.mobile ? 'mobile' : 'desktop', folder);
    fs.mkdirSync(dir, {recursive: true});
    if (focus) await focus.scrollIntoViewIfNeeded().catch(() => {});
    shotNo[folder] = (shotNo[folder] || 0) + 1;
    const bytes = await page.screenshot({path: path.join(dir, String(shotNo[folder]).padStart(2, '0') + '-' + name + '.jpg'), type: 'jpeg', quality: 72});
    const hash = crypto.createHash('sha256').update(bytes).digest('hex'), seen = shotHashes[folder] ||= new Map();
    if (sameAs) check('screenshot ' + folder + '/' + name + ' is the same picture as ' + sameAs, seen.get(hash) === sameAs, seen.get(hash));
    else check('screenshot ' + folder + '/' + name + ' differs from every earlier screenshot of its sequence', !seen.has(hash), seen.get(hash));
    seen.set(hash, name);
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
async function confirmDialog(t, label, reason) {
  const dialog = t.page.getByRole('dialog');
  await dialog.waitFor();
  if (reason) await dialog.getByLabel('Reason (optional)').fill(reason);
  await dialog.getByRole('button', {name: label, exact: true}).click();
  return dialog;
}

async function dashboardWorkflow(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' W1 dashboard: ';
  await t.go('/home');
  await t.shot('1-dashboard', 'start-home');
  const emp = await t.get('employment.get'), cal = (await t.get('calendar.list')).items, bal = (await t.get('leave.balances')).items;
  const stubs = (await t.get('pay_statements.list')).items, win = (await t.get('benefits.windows')).items, notes = (await t.get('notifications.list')).items;
  const next = cal.find(e => e.state === 'planned'), latest = stubs[stubs.length - 1];
  const text = await t.text();
  check('the next pay date and its cut-off come from calendar.list', text.includes('Fri, Nov 6, 2026') && next.pay_date === '2026-11-06' && text.includes('Cut-off passed Nov 3, 2026, 5:00 PM'));
  check('each flag of employment.get is listed', emp.flags.length === 2 && (await t.page.locator('.flag-list li').count()) === emp.flags.length);
  check('each leave balance shows its available hours', bal.every(b => text.includes(b.name) && text.includes(hours(b.available) + ' available')));
  check('the latest pay stub shows its net pay', text.includes(money(latest.net_pay)));
  check('the enrollment window shows its plan year and state', text.includes('Plan year ' + win[win.length - 1].plan_year) && text.includes('Open now'));
  check('the latest notifications are listed, newest first', (await t.page.locator('.news li').first().innerText()).includes(notes[notes.length - 1].title));
  await t.page.reload(); await t.settled();
  await t.shot('1-dashboard', 'after-reload', null, 'start-home');
  check('reload gives the same dashboard', (await t.text()).includes('Fri, Nov 6, 2026'));
  await t.shot('1-dashboard', 'latest-notifications', t.page.locator('.news'));
  check('the What\'s happening card lists the five newest notifications', await t.page.locator('.news li').count() === Math.min(5, notes.length));
  t.saveJson('1-dashboard', 'mcp-readback-dashboard', {tools: ['payleaf.employment.get', 'payleaf.calendar.list', 'payleaf.leave.balances'], flags: emp.flags, next_pay: next, available: Object.fromEntries(bal.map(b => [b.leave_type_id, b.available])), version: emp.version});
  await t.page.locator('.news a').first().click(); await t.settled();
  check('a notification opens its record', (await t.page.locator('main h1').innerText()).includes('Benefits'));
  await t.go('/home');
  await t.page.getByRole('link', {name: 'Open pay stub'}).click(); await t.settled();
  check('Open pay stub opens the latest pay stub', t.page.url().endsWith('/pay/stubs/' + latest.id));
}

async function fillLeave(t, type, start, end) {
  await t.page.getByLabel('Time off type').selectOption(type);
  await t.page.getByLabel('First day').fill(start);
  await t.page.getByLabel('Last day').fill(end);
  await t.page.locator('.preview .strong[data-after], .preview .problems').first().waitFor();
  await t.page.waitForTimeout(400);
}

async function leaveWorkflow(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' W2 leave: ';
  await t.go('/time-off');
  await t.shot('2-leave', 'start-my-time-off');
  const before = (await t.get('leave.balances')).items.find(b => b.leave_type_id === 'vacation');
  check('the vacation card shows the available hours of leave.balances', (await t.text(t.page.locator('[data-type="vacation"]'))).includes(hours(before.available)));
  await t.page.getByRole('link', {name: 'Request time off'}).first().click(); await t.settled();
  check('Request time off opens the form', t.page.url().endsWith('/time-off/request'));
  const count = (await t.snapshot()).data.leave_requests.length;
  for (const [code, start, end, title, shot] of [['too_late', '2026-11-10', '2026-11-10', 'Too late.', 'error-too-late'], ['insufficient_balance', '2026-12-07', '2026-12-09', 'Not enough hours.', 'error-insufficient-balance'],
    ['conflict', '2026-11-23', '2026-11-23', 'Days overlap.', 'error-conflict'], ['invalid_window', '2026-12-09', '2026-12-07', 'Check the dates.', 'error-invalid-window']]) {
    await fillLeave(t, 'vacation', start, end);
    check(code + ': the summary lists the broken rule before sending', await t.page.locator(`.problems li[data-code="${code}"]`).count() === 1);
    await button(t, 'Send request').click(); await t.page.locator('.form-message .notice-error').waitFor();
    await t.shot('2-leave', shot, t.page.locator('.form-message'));
    check(code + ': Send shows the App error and adds no request', (await t.text(t.page.locator('.form-message'))).includes(title) && (await t.snapshot()).data.leave_requests.length === count);
    await t.go('/time-off/request');
  }
  await fillLeave(t, 'vacation', '2026-11-10', '2026-11-10');
  await button(t, 'Send request').click(); await t.page.locator('.form-message .notice-error').waitFor();
  await fillLeave(t, 'vacation', '2026-12-07', '2026-12-08');
  check('changing the days removes the old error notice', await t.page.locator('.form-message .notice-error').count() === 0);
  await t.page.getByLabel('Note to your manager (optional)').fill('Two days for a family visit.');
  await t.shot('2-leave', 'preview-before-after', t.page.locator('.preview'));
  check('the summary shows 16.0 h and the hours before and after', (await t.text(t.page.locator('.preview'))).includes('16.0 h on 2 working days') && (await t.page.locator('[data-before]').innerText()) === hours(before.available) && (await t.page.locator('[data-after]').innerText()) === hours(before.available - 16));
  await button(t, 'Send request').click(); await t.page.waitForURL(/\/time-off\/requests\/lv-/); await t.settled();
  const id = decodeURIComponent(t.page.url().split('/').pop());
  await t.shot('2-leave', 'sent-pending');
  let r = (await t.get('leave.list')).items.find(x => x.id === id);
  check('the request reads pending on the page and through MCP', r.state === 'pending' && r.hours === 16 && (await t.text()).includes('Waiting for approval') && (await t.text()).includes('Request sent.'));
  await t.page.reload(); await t.settled();
  await t.shot('2-leave', 'pending-after-reload');
  check('reload keeps the request pending', (await t.text()).includes('Waiting for approval') && !(await t.text()).includes('Request sent.'));
  await t.go('/time-off');
  check('the vacation card now shows the hours held by the request', (await t.text(t.page.locator('[data-type="vacation"]'))).includes(hours(before.available - 16)));
  await t.go('/time-off/requests/' + id);
  await button(t, 'Cancel request').click();
  const dialog = await confirmDialog(t, 'Cancel request', 'The visit moved.');
  await dialog.waitFor({state: 'detached'}); await t.settled();
  await t.shot('2-leave', 'cancelled');
  r = (await t.get('leave.list')).items.find(x => x.id === id);
  const after = (await t.get('leave.balances')).items.find(b => b.leave_type_id === 'vacation');
  check('Cancel makes the request cancelled with its reason, and the hours are free again', r.state === 'cancelled' && r.cancel_reason === 'The visit moved.' && after.available === before.available && (await t.text()).includes('Cancelled') && (await t.text()).includes('free again'));
  await t.page.reload(); await t.settled();
  await t.shot('2-leave', 'cancelled-after-reload');
  check('reload keeps it cancelled, with no Cancel button', (await t.text()).includes('Cancelled') && await button(t, 'Cancel request').count() === 0);
  t.saveJson('2-leave', 'mcp-readback-' + id, {tool: 'payleaf.leave.list', request: r, vacation_available: after.available, version: (await t.get('employment.get')).version});

  current = (t.mobile ? 'mobile' : 'desktop') + ' W2 leave errors: ';
  await t.go('/time-off/request');
  await fillLeave(t, 'vacation', '2026-12-14', '2026-12-14');
  const other = await t.mcp('leave.request', {id: 'sick', start: '2026-11-04', end: '2026-11-04', hours_per_day: 4});
  check('a separate MCP write commits while the form is open', other.status === 'committed');
  const n = (await t.snapshot()).data.leave_requests.length;
  await button(t, 'Send request').click(); await t.page.locator('.form-message .notice-error').waitFor();
  await t.shot('2-leave', 'error-stale-form', t.page.locator('.form-message'));
  await t.page.getByLabel('Note to your manager (optional)').fill('Still here.');
  check('the stale notice of the leave form stays while typing', (await t.text(t.page.locator('.form-message'))).includes('Someone changed this first.'));
  check('stale_version: the old form shows the conflict and writes nothing', (await t.text(t.page.locator('.form-message'))).includes('Someone changed this first.') && (await t.snapshot()).data.leave_requests.length === n);
  await t.go('/time-off/requests/lv-0012');
  await button(t, 'Cancel request').click();
  const gone = await t.mcp('leave.cancel', {id: 'lv-0012'});
  check('the request is cancelled over MCP while the dialog is open', gone.status === 'committed');
  await confirmDialog(t, 'Cancel request');
  await t.page.locator('.dialog-error .notice-error').waitFor();
  await t.shot('2-leave', 'error-invalid-state');
  check('invalid_state: cancelling a request that changed meanwhile shows the App error', (await t.text(t.page.locator('.dialog-error'))).includes('This changed meanwhile.'));
  await t.page.getByRole('dialog').getByLabel('Reason (optional)').fill('x');
  check('typing in the dialog removes the old error notice', await t.page.locator('.dialog-error .notice-error').count() === 0);
  await t.page.getByRole('dialog').getByRole('button', {name: 'Back'}).click();
  await t.go('/time-off/requests/lv-0012');
  check('after a refresh the page shows the request as cancelled', (await t.text()).includes('Cancelled'));
}

async function payWorkflow(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' W3 pay: ';
  await t.go('/pay');
  await t.shot('3-pay-deposit', 'start-pay-stubs');
  const stubs = (await t.get('pay_statements.list')).items, latest = stubs[stubs.length - 1];
  check('the pay stubs list has one row for each stub of the year', await t.page.locator('tr[data-stub]').count() === stubs.filter(s => s.pay_date.startsWith('2026')).length);
  await t.page.locator(`tr[data-stub="${latest.id}"] a`).click(); await t.settled();
  const s = (await t.get('pay_statements.get', {id: latest.id})).statement;
  await t.shot('3-pay-deposit', 'pay-stub');
  const text = await t.text();
  check('the pay stub shows its earnings, taxes, deductions and deposits', [...s.earnings, ...s.taxes, ...s.deductions].every(l => text.includes(l.text)) && s.deposits.every(d => text.includes(money(d.amount))) && text.includes(money(s.net_pay)));
  await t.page.reload(); await t.settled();
  check('reload gives the same pay stub', (await t.text()).includes(money(s.net_pay)));
  await t.page.getByRole('link', {name: 'Direct deposit', exact: true}).click(); await t.settled();
  await t.shot('3-pay-deposit', 'deposit-start');
  check('the deposit page shows the accounts in use and no waiting change', (await t.text()).includes('Everyday checking') && await t.page.locator('.change-card.waiting').count() === 0);
  await t.page.getByRole('link', {name: 'Change deposit setup'}).click(); await t.settled();
  const depositDialog = t.page.getByRole('dialog', {name: 'Change deposit setup'});
  check('Change deposit setup opens a dialog over the Direct deposit page', await depositDialog.isVisible() && t.page.url().endsWith('/pay/deposit/edit') && (await t.page.locator('main h1').innerText()) === 'Direct deposit');
  check('the amount field is hidden and off for the account that gets the rest of the pay', await t.page.locator('input[name=value]').nth(1).isDisabled() && !(await t.page.locator('input[name=value]').nth(1).isVisible()));
  const changes = (await t.snapshot()).data.changes.length;
  const share = n => t.page.locator('select[name=share]').nth(n), value = n => t.page.locator('input[name=value]').nth(n);
  const fieldErrors = () => t.page.locator('.field-error').count();
  await share(0).selectOption('percent'); await value(0).fill('60');
  await button(t, 'Add account').click();
  await t.page.locator('input[name=label]').nth(2).fill('Travel savings'); await t.page.locator('input[name=last4]').nth(2).fill('8080');
  await share(2).selectOption('percent'); await value(2).fill('60');
  await button(t, 'Save deposit setup').click(); await t.page.locator('.dialog-error .notice-error').waitFor();
  await t.shot('3-pay-deposit', 'error-invalid-split');
  check('invalid_split: percents above 100 in total are refused by the App and nothing is saved', (await t.text(t.page.locator('.dialog-error'))).includes('Check the split.') && (await t.snapshot()).data.changes.length === changes);
  await t.page.locator('[data-remove]').nth(2).click();
  check('fixing the split removes the old error notice in the dialog', await t.page.locator('.dialog-error .notice-error').count() === 0);
  await share(0).selectOption('amount'); await value(0).fill('300');
  await share(1).selectOption('amount'); await value(1).fill('500');
  await button(t, 'Save deposit setup').click(); await t.page.locator('.field-error').first().waitFor();
  check('no account for the rest of the pay: the page marks How much and sends nothing', (await t.text(t.page.getByRole('dialog'))).includes('One account must get the rest of the pay.') && (await t.snapshot()).data.changes.length === changes);
  await share(1).selectOption('remainder');
  check('choosing the rest of the pay again removes the How much messages', await fieldErrors() === 0);
  await t.page.locator('input[name=label]').nth(1).fill('');
  await t.page.locator('input[name=last4]').nth(1).fill('12a4');
  await button(t, 'Save deposit setup').click(); await t.page.locator('.field-error').first().waitFor();
  check('an empty name and bad digits are marked next to their fields', (await t.text(t.page.getByRole('dialog'))).includes('Give the account a name.') && (await t.text(t.page.getByRole('dialog'))).includes('Type the last 4 digits of the account.') && await fieldErrors() === 2);
  await t.page.locator('input[name=label]').nth(1).fill('Harbor credit union');
  check('typing a name removes the name message only', await fieldErrors() === 1);
  await t.page.locator('input[name=last4]').nth(1).fill('6612');
  check('typing 4 digits removes the last message and the red borders', await fieldErrors() === 0 && await t.page.locator('[aria-invalid]').count() === 0);
  await t.shot('3-pay-deposit', 'edit-dialog');
  let dropped = false; const ids = [];
  await t.page.route('**/api/call', async route => {
    const body = route.request().postDataJSON();
    if (body.name === 'payleaf.deposit.update') ids.push(body.arguments.request_id);
    if (!dropped && body.name === 'payleaf.deposit.update') { dropped = true; await route.fetch(); await route.abort('failed'); }
    else await route.continue();
  });
  await button(t, 'Save deposit setup').click(); await t.page.waitForURL(/\/pay\/deposit$/); await t.settled();
  await t.page.unroute('**/api/call');
  check('Save commits once although the first reply was lost: the retry reused its request ID', dropped && ids.length === 2 && ids[0] === ids[1] && (await t.snapshot()).data.changes.length === changes + 1);
  await t.shot('3-pay-deposit', 'saved-waiting', t.page.locator('.change-card.waiting'));
  let set = (await t.get('settings.get')).settings.deposit;
  check('the new setup reads waiting for the pay of Nov 20 on the page and through MCP', set.waiting && set.waiting.applies_to.pay_date === '2026-11-20' && set.waiting.value.accounts[1].last4 === '6612'
    && (await t.text(t.page.locator('.change-card.waiting'))).includes('Fri, Nov 20, 2026') && (await t.text(t.page.locator('.change-card.waiting'))).includes('Harbor credit union'));
  await t.page.reload(); await t.settled();
  await t.shot('3-pay-deposit', 'waiting-after-reload', t.page.locator('.change-card.waiting'));
  check('reload keeps the waiting change', await t.page.locator('.change-card.waiting').count() === 1);
  await t.page.goBack(); await t.settled();
  check('Back after the save does not open the edit dialog again', await t.page.getByRole('dialog').count() === 0 && !t.page.url().endsWith('/edit'));
  await t.page.goForward(); await t.settled();
  t.saveJson('3-pay-deposit', 'mcp-readback-waiting', {tool: 'payleaf.settings.get', deposit: set});
  await button(t, 'Cancel change').click();
  let dialog = await confirmDialog(t, 'Cancel change');
  await dialog.waitFor({state: 'detached'}); await t.settled();
  set = (await t.get('settings.get')).settings.deposit;
  const cancelled = (await t.get('changes.list', {setting: 'deposit'})).items.at(-1);
  await t.shot('3-pay-deposit', 'change-cancelled', t.page.locator(`tr[data-change="${cancelled.id}"]`));
  check('Cancel change removes the waiting change; the earlier setup applies again', set.waiting === null && cancelled.state === 'cancelled' && await t.page.locator('.change-card.waiting').count() === 0 && (await t.text()).includes('earlier deposit setup applies again'));
  await t.page.reload(); await t.settled();
  check('reload shows the cancelled change in the history', (await t.text(t.page.locator(`tr[data-change="${cancelled.id}"]`))).includes('Cancelled'));
  t.saveJson('3-pay-deposit', 'mcp-readback-cancelled', {tool: 'payleaf.settings.get and payleaf.changes.list', waiting: set.waiting, change: cancelled});

  current = (t.mobile ? 'mobile' : 'desktop') + ' W3 deposit errors: ';
  await t.go('/pay/deposit/edit');
  const other = await t.mcp('retirement.set', {id: (await t.get('employment.get')).account_id, percent: 7});
  check('a separate MCP write commits while the deposit form is open', other.status === 'committed');
  await button(t, 'Save deposit setup').click(); await t.page.locator('.dialog-error .notice-error').waitFor();
  await t.shot('3-pay-deposit', 'error-stale-form');
  await t.page.locator('input[name=label]').nth(0).fill('Joint savings account');
  check('the stale notice stays while typing, because the dialog is still out of date', (await t.text(t.page.locator('.dialog-error'))).includes('Someone changed this first.'));
  check('stale_version: the old deposit dialog shows the conflict', (await t.text(t.page.locator('.dialog-error'))).includes('Someone changed this first.') && (await t.get('settings.get')).settings.deposit.waiting === null);
  await t.go('/pay/deposit/edit');
  await button(t, 'Save deposit setup').click(); await t.page.waitForURL(/\/pay\/deposit$/); await t.settled();
  const waiting = (await t.get('settings.get')).settings.deposit.waiting;
  await button(t, 'Cancel change').click();
  check('the change is cancelled over MCP while the dialog is open', (await t.mcp('changes.cancel', {id: waiting.id})).status === 'committed');
  await confirmDialog(t, 'Cancel change'); await t.page.locator('.dialog-error .notice-error').waitFor();
  await t.shot('3-pay-deposit', 'error-invalid-state');
  check('invalid_state: a change that is no longer waiting cannot be cancelled', (await t.text(t.page.locator('.dialog-error'))).includes('This changed meanwhile.'));
  await t.page.getByRole('dialog').getByRole('button', {name: 'Back'}).click();
}

async function tooLate(t) {
  current = 'W3 too_late: ';
  await t.go('/pay/deposit/edit');
  await button(t, 'Save deposit setup').click(); await t.page.waitForURL(/\/pay\/deposit$/); await t.settled();
  const waiting = (await t.get('settings.get')).settings.deposit.waiting;
  await t.advance('2026-11-17T17:30:00-05:00');
  await button(t, 'Cancel change').click();
  await confirmDialog(t, 'Cancel change'); await t.page.locator('.dialog-error .notice-error').waitFor();
  await t.shot('3-pay-deposit', 'error-too-late');
  const now = (await t.get('changes.list', {setting: 'deposit'})).items.find(c => c.id === waiting.id);
  check('too_late: after the cut-off passes, Cancel change shows the App error and the change stays', (await t.text(t.page.locator('.dialog-error'))).includes('Too late.') && now.state === 'locked');
  await t.page.getByRole('dialog').getByRole('button', {name: 'Back'}).click();
  await t.go('/pay/deposit');
  check('after a refresh the change reads Locked, with no Cancel button', await t.page.locator('.change-card.locked').count() === 1 && await button(t, 'Cancel change').count() === 0);
}

async function otherPages(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' other pages: ';
  for (const [route, heading, name] of [['/pay/calendar', 'Pay calendar', 'calendar'], ['/time-off/history', 'Time off history', 'leave-history'], ['/my-info', 'My info', 'my-info'], ['/benefits', 'Benefits', 'benefits'], ['/pay/questions', 'Pay questions', 'pay-questions']]) {
    await t.go(route);
    await t.shot('4-other-pages', name);
    check(route + ' shows its heading', (await t.page.locator('main h1').first().innerText()).includes(heading));
  }
  const cal = (await t.get('calendar.list')).items.filter(e => e.pay_date.startsWith('2026'));
  await t.go('/pay/calendar');
  check('the pay calendar lists every pay date of the year', await t.page.locator('main tbody tr').count() === cal.length);
  const inq = (await t.get('inquiries.list')).items;
  await t.go('/pay/questions');
  check('the pay questions page lists every question', await t.page.locator('[data-inquiry]').count() === inq.length);
  await t.go('/time-off/history?year=2026&type=sick&state=denied');
  await t.shot('4-other-pages', 'empty-filter');
  check('a filter with no match shows the empty state', (await t.text()).includes('No requests match these filters.'));
  await t.go('/pay/stubs/ps-zzzz');
  check('not_found: an unknown pay stub shows Pay stub not found', (await t.text()).includes('Pay stub not found') && (await t.text()).includes('No pay stub has this address.'));
  await t.go('/time-off/requests/lv-zzzz');
  check('an unknown leave request shows Request not found', (await t.text()).includes('Request not found'));
  await t.go('/nowhere');
  check('an unknown address shows Page not found', (await t.text()).includes('Page not found'));
}

async function badAttributes(page) {
  return page.evaluate(() => [...document.querySelectorAll('*')].flatMap(n => [...n.attributes].filter(a => /\b(null|undefined|NaN)\b/.test(a.value)).map(a => n.tagName.toLowerCase() + '[' + a.name + '="' + a.value.slice(0, 40) + '"]')).slice(0, 10));
}

const LEAK = /\b(undefined|null|NaN)\b|\b(lv|ps|pd|chg|dep|inq|els|win|ntf|le)-[\w]+\d\b|\b[a-z]+_[a-z_]+\b|payleaf\.|inputSchema/;

async function badNumbers(t) {
  current = (t.mobile ? 'mobile' : 'desktop') + ' bad numbers: ';
  const count = (await t.snapshot()).data.leave_requests.length;
  await t.go('/time-off/request');
  await fillLeave(t, 'vacation', '2026-12-07', '2026-12-07');
  for (const value of ['', '0', '-1', '9', '100', '1e1', '0.25']) {
    await t.page.getByLabel('Hours each working day').fill(value);
    await t.page.waitForTimeout(400);
    const field = await t.text(t.page.locator('.field:has(#leave-hours)'));
    check('hours ' + JSON.stringify(value) + ': a plain message is shown next to the field', field.includes('from 0.1 to 8, with at most one decimal') && (await t.text(t.page.locator('.preview'))).includes('Fix the marked field'));
    await button(t, 'Send request').click(); await t.page.waitForTimeout(300);
    const text = await t.text(t.page.locator('main'));
    check('hours ' + JSON.stringify(value) + ': Send shows the message once, no schema text, and writes nothing', !/inputSchema|invalid_arguments/.test(text) && text.split('Hours each working day must be').length === 2 && await t.page.locator('.form-message .notice-error').count() === 0 && (await t.snapshot()).data.leave_requests.length === count);
  }
  if (!t.mobile) await t.shot('7-bad-input', 'leave-hours-too-large');
  await t.page.getByLabel('Hours each working day').fill('7.5'); await t.page.waitForTimeout(400);
  check('a valid value removes the field message', await t.page.locator('.field-error').count() === 0 && (await t.text(t.page.locator('.preview'))).includes('7.5 h'));
  await t.page.getByLabel('Hours each working day').fill('8');
  for (const [label, value] of [['First day', '0026-12-14'], ['First day', '1969-12-01'], ['First day', '2024-12-31'], ['Last day', '0026-12-15']]) {
    await t.go('/time-off/request');
    await t.page.getByLabel('Time off type').selectOption('vacation');
    await t.page.getByLabel('First day').fill(label === 'Last day' ? '2026-12-14' : value);
    if (label === 'Last day') await t.page.getByLabel('Last day').fill(value);
    await t.page.waitForTimeout(400);
    await button(t, 'Send request').click(); await t.page.waitForTimeout(300);
    const field = t.page.locator('.field:has(#' + (label === 'Last day' ? 'leave-end' : 'leave-start') + ')');
    const text = await t.text(t.page.locator('main'));
    check(label + ' ' + value + ': the date field is marked with one plain message and nothing is written', await field.locator('[aria-invalid]').count() === 1 && (await t.text(field)).includes('Type a real date from Jan 1, 2025 on') && text.split('Type a real date').length === 2 && !/nothing was saved|inputSchema/.test(text) && (await t.snapshot()).data.leave_requests.length === count);
    if (!t.mobile && value === '0026-12-14') await t.shot('7-bad-input', 'leave-date-two-digit-year');
  }
  await t.page.getByLabel('First day').fill('2026-12-14'); await t.page.getByLabel('Last day').fill('2026-12-14'); await t.page.waitForTimeout(400);
  check('a real date removes the date message', await t.page.locator('.field-error').count() === 0);
  const changes = (await t.snapshot()).data.changes.length;
  await t.go('/pay/deposit/edit');
  for (const [share, value] of [['percent', '150'], ['percent', '0'], ['percent', '12.25'], ['amount', '0'], ['amount', '-5'], ['amount', '1.234'], ['amount', '']]) {
    await t.page.locator('select[name=share]').nth(0).selectOption(share);
    await t.page.locator('input[name=value]').nth(0).fill(value);
    await button(t, 'Save deposit setup').click(); await t.page.locator('.field-error').first().waitFor();
    const text = await t.text(t.page.getByRole('dialog'));
    check(share + ' ' + JSON.stringify(value) + ': a plain field message, no schema text, nothing saved', text.includes(share === 'percent' ? 'A percent must be a number from 0.1 to 100' : 'An amount must be a number from 0.01 to 100,000,000') && !/inputSchema|invalid_arguments/.test(text) && (await t.snapshot()).data.changes.length === changes);
    if (!t.mobile && share === 'percent' && value === '150') await t.shot('7-bad-input', 'deposit-percent-150');
  }
  await t.page.locator('input[name=value]').nth(0).fill('250');
  check('a valid amount removes the amount message and its red border', await t.page.locator('.field-error').count() === 0 && await t.page.locator('[aria-invalid]').count() === 0);
  await t.page.getByRole('dialog').getByRole('button', {name: 'Back'}).click(); await t.settled();
}

async function evaluationRun(browser) {
  current = 'evaluation data: ';
  const t = await open(browser, {viewport: {width: 1440, height: 900}, label: 'evaluation', data: 'evaluation'});
  try {
    const answered = (await t.get('notifications.list')).items.filter(n => n.kind === 'inquiry.answered');
    check('the evaluation data has answered pay questions', answered.length > 0, answered.length);
    for (const route of ['/home', '/time-off', '/time-off/history', '/pay', '/pay/questions', '/pay/deposit', '/pay/calendar', '/benefits', '/my-info']) {
      await t.go(route);
      const words = await t.text(t.page.locator('body')), leak = words.match(LEAK);
      check(route + ' shows no record ID, enum name or empty value', !leak, leak && words.slice(Math.max(0, leak.index - 60), leak.index + 30));
    }
    await t.go('/home');
    await t.shot('8-evaluation-data', 'home-news', t.page.locator('.news'));
    check('an answered question names the pay stub by its date', /answered your question on the pay stub of [A-Z][a-z]{2} \d{1,2}, 20\d\d/.test(await t.text(t.page.locator('.news'))));
    check('no unexpected browser errors', t.errors.length === 0, t.errors);
  } finally { await t.close(); }
}

async function sharedState(t) {
  current = 'shared state: ';
  await t.go('/time-off');
  const made = await t.mcp('leave.request', {id: 'sick', start: '2026-11-05', end: '2026-11-05', hours_per_day: 8, note: 'Dentist.'});
  check('a separate MCP leave request commits', made.status === 'committed');
  await t.page.reload(); await t.settled();
  check('a reload shows the request made over MCP', await t.page.locator(`[data-request="${made.id}"]`).count() === 1);
  const event = read('examples/scenario.json');
  await t.event(event);
  await t.go('/home');
  await t.shot('5-shared-state', 'home-after-pay-run-event');
  check('after the scenario pay run event, the home page shows the next pay date of Nov 20', (await t.text()).includes('Fri, Nov 20, 2026'));
  await t.go('/pay');
  check('the new pay stub of the event is listed', await t.page.locator(`tr[data-stub="${event.payload.statement_id}"]`).count() === 1);
  current = 'no pay run planned: ';
  await t.advance('2027-02-10T10:00:00-05:00');
  const id = (await t.get('employment.get')).account_id;
  const dep = await t.mcp('deposit.update', {id, accounts: [{label: 'Everyday checking', kind: 'checking', last4: '7731', remainder: true}]});
  const ret = await t.mcp('retirement.set', {id, percent: 7});
  check('with no planned pay run, MCP changes wait with no pay date', dep.status === 'committed' && dep.applies_to === null && ret.status === 'committed' && ret.applies_to === null, [dep, ret]);
  for (const route of ['/home', '/pay/deposit', '/my-info']) {
    await t.go(route);
    check(route + ' opens and says no pay run is planned', (await t.page.locator('main h1').innerText()) !== 'Something went wrong' && /no pay run is planned|when a pay run is planned/i.test(await t.text()));
  }
  await t.go('/pay/deposit');
  await t.shot('5-shared-state', 'waiting-without-pay-date', t.page.locator('.change-card.waiting'));
  await button(t, 'Cancel change').click();
  const dialog = await confirmDialog(t, 'Cancel change');
  await dialog.waitFor({state: 'detached'}); await t.settled();
  check('Cancel change works on a change with no pay date', (await t.get('settings.get')).settings.deposit.waiting === null && (await t.text()).includes('Change cancelled.'));
  await t.go('/pay/deposit/edit');
  await button(t, 'Save deposit setup').click(); await t.page.waitForURL(/\/pay\/deposit$/); await t.settled();
  check('Save works with no planned pay run and says it waits for the next one', (await t.text()).includes('waiting for the next planned pay run'));
  check('no unexpected browser errors', t.errors.length === 0, t.errors);
}

async function mobileMenu(t) {
  current = 'mobile: ';
  await t.go('/home');
  const nav = t.page.getByRole('navigation', {name: 'Payleaf'});
  const shown = async () => { const box = await nav.boundingBox(); return !!box && box.x + box.width > 1; };
  check('the navigation is folded behind Menu', !(await shown()));
  await t.page.getByRole('button', {name: 'Menu'}).click(); await t.page.waitForTimeout(300);
  await t.shot('0-navigation', 'menu-open');
  check('Menu opens the navigation', await shown());
  await t.page.keyboard.press('Escape'); await t.page.waitForTimeout(300);
  check('Escape closes the menu and returns focus to Menu', !(await shown()) && await t.page.getByRole('button', {name: 'Menu'}).evaluate(b => b === document.activeElement && b.getAttribute('aria-expanded') === 'false'));
  await t.page.getByRole('button', {name: 'Menu'}).click(); await t.page.waitForTimeout(300);
  await nav.getByRole('link', {name: 'Pay', exact: true}).click(); await t.settled();
  check('a menu link opens its page', t.page.url().endsWith('/pay'));
  for (const route of ROUTES) {
    await t.go(route);
    const width = await t.page.evaluate(() => document.documentElement.scrollWidth);
    check(route + ' does not scroll sideways at 390 px', width <= 392, width);
  }
}

async function scenarioRun(browser) {
  current = 'scenario run: ';
  const t = await open(browser, {profile: 'scenario', viewport: {width: 1440, height: 900}, label: 'scenario'});
  try {
    await t.go('/time-off');
    await t.shot('6-read-only', 'time-off');
    check('a read-only banner is shown and Request time off and Cancel are hidden', (await t.text(t.page.locator('body'))).includes('Read-only run') && await t.page.getByRole('link', {name: /Request time off/}).count() === 0 && await t.page.getByRole('button', {name: /^Cancel/}).count() === 0);
    await t.go('/time-off/request');
    check('the request form keeps the preview and hides Send', await button(t, 'Send request').count() === 0 && (await t.text()).includes('Sending is off'));
    await t.go('/pay/deposit');
    await t.shot('6-read-only', 'deposit');
    check('the deposit page hides Change deposit setup', await t.page.getByRole('link', {name: 'Change deposit setup'}).count() === 0);
    await t.go('/pay/deposit/edit');
    check('a direct visit of the edit route opens no dialog and says saving is off', await t.page.getByRole('dialog').count() === 0 && (await t.text()).includes('Saving is off in this run'));
    await t.go('/time-off/requests/lv-0012');
    check('the request page hides Cancel request', await button(t, 'Cancel request').count() === 0);
    const status = await t.page.evaluate(async () => {
      const {csrf} = await (await fetch('/session')).json();
      const r = await fetch('/api/call', {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify({name: 'payleaf.leave.cancel', arguments: {id: 'lv-0012', expected_version: {epoch: 1, revision: 0}, request_id: 'forced'}})});
      return [r.status, (await r.json()).error];
    });
    check('a direct write request is refused by the Host, not only hidden', status[0] === 403 && /not permitted/.test(status[1]), status);
    check('the request is unchanged', (await t.get('leave.list')).items.find(r => r.id === 'lv-0012').state === 'pending');
    consoleNotes.push('scenario run: the forced write logged an expected 403 in the console');
    const unexpected = t.errors.filter(e => !/403/.test(e));
    check('no unexpected browser errors', unexpected.length === 0, unexpected);
  } finally { await t.close(); }
}

const ROUTES = ['/home', '/my-info', '/time-off', '/time-off/request', '/time-off/history', '/time-off/history?view=balance', '/time-off/requests/lv-0009', '/pay', '/pay/stubs/ps-2026-22',
  '/pay/deposit', '/pay/deposit/edit', '/pay/calendar', '/pay/questions', '/benefits', '/benefits?year=2026'];

async function interactionSweep(t) {
  current = 'interaction: ';
  const visited = new Set(), report = [];
  for (const route of ROUTES) {
    await t.go(route);
    const heading = await t.page.locator('main h1').first().innerText();
    const hrefs = await t.page.locator('a[data-link]').evaluateAll(as => [...new Set(as.map(a => a.getAttribute('href')))]);
    const buttons = await t.page.locator('main button').evaluateAll(bs => bs.map(b => (b.getAttribute('aria-label') || b.innerText).trim()).filter(Boolean));
    for (const href of hrefs) {
      if (visited.has(href)) continue;
      if (href === route) { report.push({from: route, link: href, page: heading, note: 'link to the page itself'}); continue; }
      visited.add(href);
      await t.go(route);
      await t.page.locator(`a[data-link][href=${JSON.stringify(href)}]`).first().evaluate(a => a.click());
      await t.settled();
      const target = await t.page.locator('main h1').first().innerText();
      const url = new URL(t.page.url());
      check('link ' + href + ' from ' + route + ' opens a page', !!target && url.pathname + url.search === href, t.page.url());
      await t.page.goBack(); await t.settled();
      check('Back from ' + href + ' returns to ' + route, (await t.page.locator('main h1').first().innerText()) === heading);
      await t.page.goForward(); await t.settled();
      check('Forward returns to ' + href, (await t.page.locator('main h1').first().innerText()) === target);
      await t.go(href);
      check('a direct visit of ' + href + ' gives the same page', (await t.page.locator('main h1').first().innerText()) === target);
      report.push({from: route, link: href, page: target});
    }
    const words = await t.text(t.page.locator('body'));
    const leak = words.match(/\b(undefined|null|NaN)\b|\b(lv|ps|pd|chg|dep|inq|els|win|ntf|le)-[\w]+\d\b|\b[a-z]+_[a-z_]+\b|payleaf\./);
    check(route + ' shows no raw ID, enum name or empty value', !leak, leak && leak[0]);
    const attrs = await badAttributes(t.page);
    check(route + ' has no attribute value null, undefined or NaN', attrs.length === 0, attrs);
    report.push({page: route, buttons});
  }
  await t.go('/time-off/history');
  await t.page.getByLabel('Show').selectOption('balance'); await t.settled();
  check('the Show filter switches to balance changes', t.page.url().includes('view=balance') && (await t.text()).includes('Earned this pay period'));
  await t.page.getByLabel('Type').selectOption('sick'); await t.settled();
  check('the Type filter keeps one leave type', t.page.url().includes('type=sick') && (await t.page.locator('main tbody tr').allInnerTexts()).every(x => x.includes('Sick leave')));
  await t.page.goBack(); await t.settled();
  check('Back returns to the previous filter', !t.page.url().includes('type=sick') && t.page.url().includes('view=balance'));
  await t.go('/time-off/history');
  await t.page.getByLabel('Status').selectOption('taken'); await t.settled();
  check('the Status filter keeps taken requests only', (await t.page.locator('main tbody .badge').allInnerTexts()).every(x => x === 'Taken'));
  await t.page.getByLabel('Year').selectOption('2026'); await t.settled();
  check('the Year filter keeps the state filter', t.page.url().includes('state=taken'));
  await t.go('/pay/calendar');
  await t.page.getByLabel('Year').selectOption('2027'); await t.settled();
  check('the pay calendar year filter shows 2027', t.page.url().endsWith('year=2027') && (await t.text()).includes('in 2027'));
  await t.go('/benefits');
  await t.page.getByLabel('Plan year').selectOption('2026'); await t.settled();
  check('the plan year filter opens the 2026 window', (await t.text()).includes('Enrollment for 2026'));
  await t.go('/pay/deposit/edit');
  check('a direct visit of /pay/deposit/edit opens the dialog over the Direct deposit page', await t.page.getByRole('dialog', {name: 'Change deposit setup'}).isVisible());
  await button(t, 'Add account').click();
  check('Add account adds a third account and then turns off', await t.page.locator('fieldset.account-edit').count() === 3 && await button(t, 'Add account').isDisabled());
  await t.page.locator('[data-remove]').nth(2).click();
  check('Remove takes the account away', await t.page.locator('fieldset.account-edit').count() === 2);
  await t.page.getByRole('dialog').getByRole('button', {name: 'Back'}).click(); await t.settled();
  check('Back in the deposit dialog closes it and returns to /pay/deposit with nothing saved', await t.page.getByRole('dialog').count() === 0 && t.page.url().endsWith('/pay/deposit') && (await t.get('settings.get')).settings.deposit.waiting === null);
  await t.go('/time-off/requests/lv-0009');
  const backBefore = (await t.get('leave.list')).version;
  await button(t, 'Cancel request').click();
  await t.page.getByRole('dialog').getByRole('button', {name: 'Back'}).click();
  const backAfter = await t.get('leave.list');
  t.saveJson('2-leave', 'mcp-readback-cancel-back', {tool: 'payleaf.leave.list', step: 'Cancel request, then Back in the dialog', request: backAfter.items.find(r => r.id === 'lv-0009'), version_before: backBefore, version_after: backAfter.version});
  check('the version is the same before and after Back', JSON.stringify(backBefore) === JSON.stringify(backAfter.version));
  check('Back in the cancel dialog closes it and changes nothing', await t.page.getByRole('dialog').count() === 0 && (await t.get('leave.list')).items.find(r => r.id === 'lv-0009').state === 'approved');
  await t.go('/time-off');
  await t.page.getByRole('button', {name: 'Cancel Vacation Nov 23 to Nov 27, 2026'}).click();
  check('Cancel on a list row opens the confirmation for that request', (await t.text(t.page.getByRole('dialog'))).includes('Vacation, Nov 23 to Nov 27, 2026, 24.0 h'));
  await t.page.getByRole('dialog').getByRole('button', {name: 'Back'}).click();
  check('Back closes it and the request stays approved', await t.page.getByRole('dialog').count() === 0 && (await t.get('leave.list')).items.find(r => r.id === 'lv-0009').state === 'approved');
  await t.page.getByRole('link', {name: 'My info: Kai Moreno'}).click(); await t.settled();
  check('the name in the top bar opens My info', t.page.url().endsWith('/my-info'));
  await t.go('/');
  check('the root address opens Home', t.page.url().endsWith('/home'));
  return report;
}

(async () => {
  const report = {schema: 'payleaf.gui-browser.v1', checked_at: new Date().toISOString(), node: process.version, checks, passed: false};
  let browser;
  try { browser = await launch(); }
  catch (e) { console.log('SKIP: no browser could start (' + e.message.split('\n')[0] + '). Run npx playwright install chromium, or set PAYLEAF_BROWSER_CHANNEL=chrome.'); process.exit(SKIPPED); }
  report.browser = browser.version();
  try {
    for (const [label, viewport] of [['desktop', {width: 1440, height: 900}], ['mobile', {width: 390, height: 844}]]) {
      const t = await open(browser, {viewport, label});
      try {
        if (t.mobile) await mobileMenu(t);
        await dashboardWorkflow(t);
        await leaveWorkflow(t);
        await payWorkflow(t);
        await otherPages(t);
        await badNumbers(t);
        if (!t.mobile) { report.interaction = await interactionSweep(t); await tooLate(t); }
        current = label + ' ';
        const unexpected = t.errors.filter(e => !/ERR_FAILED/.test(e));
        if (t.errors.length > unexpected.length) consoleNotes.push(label + ': the dropped Save reply logged an expected net::ERR_FAILED in the console');
        check('no unexpected browser errors', unexpected.length === 0, unexpected);
      } finally { await t.close(); }
    }
    {
      const t = await open(browser, {viewport: {width: 1440, height: 900}, label: 'shared'});
      try { await sharedState(t); } finally { await t.close(); }
    }
    await scenarioRun(browser);
    await evaluationRun(browser);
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
