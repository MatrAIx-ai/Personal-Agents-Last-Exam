'use strict';
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const { start } = require('../../../runtime/web/server.cjs');
const { Client } = require('../../../runtime/client.cjs');
const { loadSeed } = require('../src/load-seed.cjs');

async function run() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'kc-gui-'));
  const shots = path.join(work, '.artifacts', 'keelcard');
  fs.mkdirSync(shots, { recursive: true });
  const host = await start({ app: 'keelcard', run: 'kc-browser', stateDir: path.join(work, 'state'), profile: 'sandbox' });
  const infra = new Client('keelcard', 'infra', host.run, host.stateDir, 'browser-check', { registry: host.registry });
  let browser;
  try {
    await infra.initialize();
    browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, timezoneId: 'America/Los_Angeles' });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('requestfailed', req => errors.push(req.method() + ' ' + new URL(req.url()).pathname + ' ' + req.failure().errorText));
    page.on('response', res => { if (res.status() >= 400) errors.push(res.status() + ' ' + new URL(res.url()).pathname); });
    const button = (name, parent = page) => parent.getByRole('button', { name, exact: true });
    const heading = name => page.getByRole('heading', { name, exact: true, level: 1 }).waitFor();
    const visible = text => page.getByText(text, { exact: true }).first().waitFor();
    const dialog = page.getByRole('dialog');
    const capture = name => page.screenshot({ path: path.join(shots, name + '.png') });
    const visit = route => page.goto(host.url + route);
    const nav = name => page.getByRole('navigation').getByRole('link', { name, exact: true }).click();
    const submit = async name => {
      await button(name, dialog).click();
      await dialog.waitFor({ state: 'hidden' });
      await page.waitForFunction(() => !document.querySelector('main').inert);
    };
    const confirm = async (name, accept = name) => { await button(name).click(); await submit(accept); };
    const read = async (name, args = {}) => {
      const result = await host.client.call('keelcard.' + name, args);
      assert.equal(result.status, 'ok', name);
      return result;
    };
    const write = async (name, args, status = 'committed') => {
      const { version } = await read('controls.get');
      const result = await host.client.call('keelcard.' + name, { ...args, expected_version: version, request_id: randomUUID() });
      assert.equal(result.status, status, name);
      return result;
    };
    const snapshot = async () => (await infra.call('env.snapshot')).snapshot;
    const requests = async () => (await read('controls.requests.list')).requests;
    const loadHousehold = async (data, binding, policies) => {
      const snap = await infra.call('env.snapshot');
      const loaded = await loadSeed(infra, { expected_version: snap.version, request_id: randomUUID(), data,
        binding, policies: policies || snap.snapshot.policies, virtual_now: data.initial_clock });
      assert.equal(loaded.status, 'ready', loaded.message);
    };
    const codeFor = async id => (await snapshot()).data.change_requests.find(r => r.change_request_id === id).code;
    const enterCode = async code => {
      await button('Enter code').click();
      await dialog.getByLabel('6-digit email code').fill(code);
      await submit('Confirm code');
    };
    const assertFits = async () => assert.ok(await page.evaluate(() =>
      document.documentElement.scrollWidth <= innerWidth), 'Horizontal overflow at ' + new URL(page.url()).pathname);

    await page.goto(host.accessUrl);
    await heading('Welcome back');
    const controls = await read('controls.get');
    await visible(controls.account.owner_name);
    assert.equal(new URL(page.url()).hash, '');
    await capture('01-welcome');
    await button('Continue').click();
    await heading('Cards');
    assert.equal(await page.locator('.card-tile').count(), controls.cards.length);
    await capture('02-cards');
    const search = page.getByRole('searchbox', { name: 'Search cards' });
    await search.fill('unmatched wallet');
    await visible('No matching cards');
    await button('Clear filters').click();
    assert.equal(await page.locator('.card-tile').count(), controls.cards.length);

    await button('Create card').click();
    await dialog.getByLabel('Card nickname').fill('Rail pass');
    await dialog.getByLabel('Card type').selectOption('category_locked');
    await dialog.getByLabel('Transport', { exact: true }).check();
    for (const [label, amount] of [['Per transaction', '50'], ['Daily', '100'], ['Monthly', '150'], ['Lifetime', '201']]) {
      await dialog.getByLabel(label + ' ($)', { exact: true }).fill(amount);
    }
    const denied = page.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON().name === 'keelcard.cards.create');
    await button('Create card', dialog).click();
    assert.equal((await (await denied).json()).status, 'delegate_card_limit_exceeded');
    await dialog.getByRole('alert').getByText(/owner ceiling/i).waitFor();
    assert.equal((await read('cards.list')).cards.length, controls.cards.length);
    await capture('03-create-denied');
    await dialog.getByLabel('Lifetime ($)').fill('200');

    // Drop the usable reply after the real Host commits. Keep the session and the form alive.
    const deliveries = [];
    const loseReply = async route => {
      const body = route.request().postDataJSON();
      if (body.name !== 'keelcard.cards.create') return route.continue();
      deliveries.push(body.arguments);
      const response = await route.fetch();
      const result = await response.json();
      assert.equal(result.status, 'committed');
      if (deliveries.length === 1) return route.fulfill({ response, body: '{' });
      assert.equal(result.duplicate, true);
      return route.fulfill({ response });
    };
    await page.route('**/api/call', loseReply);
    await button('Create card', dialog).click();
    await visible('The response was interrupted. Retry with the same values to check the result.');
    assert.equal((await read('cards.list')).cards.length, controls.cards.length + 1);
    await submit('Create card');
    await page.unroute('**/api/call', loseReply);
    assert.equal(deliveries.length, 2);
    assert.deepEqual(deliveries[1], deliveries[0]);
    await heading('Rail pass');
    const id = new URL(page.url()).pathname.split('/').pop();
    const card = async () => (await read('cards.get', { card_id: id })).card;
    const created = await card();
    assert.deepEqual(created.categories, ['transport']);
    assert.deepEqual(created.limits, { per_transaction: 5000, per_day: 10000, per_month: 15000, lifetime: 20000 });
    assert.equal((await read('transactions.list', { card_id: id })).transactions.length, 0);
    await visible('No transactions yet');
    await visible('Rail pass ending in ' + created.last_four + ' is ready.');
    await capture('04-created');

    await confirm('Pause card');
    assert.equal((await card()).status, 'paused');
    await confirm('Resume card');
    assert.equal((await card()).status, 'active');
    await button('Reveal details').click();
    assert.equal((await snapshot()).data.reveals.length, 0);
    await button('Reveal details', dialog).click();
    await button('Hide details').waitFor();
    const revealed = (await snapshot()).data;
    assert.equal(revealed.reveals.at(-1).card_id, id);
    const secret = revealed.cards.find(c => c.card_id === id);
    const formatted = secret.number.match(/.{4}/g).join(' ');
    await visible(formatted);
    await visible(secret.security_code);
    await visible(secret.expiry.slice(5) + '/' + secret.expiry.slice(2, 4));
    await button('Hide details').click();
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(!(await page.locator('body').innerText()).includes(formatted));

    const editLimit = async value => {
      await button('Edit per transaction').click();
      await dialog.getByLabel('New limit ($)').fill(value);
      await submit('Save limit');
    };
    await editLimit('30');
    assert.equal((await card()).limits.per_transaction, 3000);
    await editLimit('40');
    let request = (await requests()).at(-1);
    assert.equal(request.status, 'pending_verification');
    assert.equal(request.to_cents, 4000);
    await visible('Pending verification');
    const correct = await codeFor(request.change_request_id);
    await enterCode(correct === '000000' ? '000001' : '000000');
    assert.equal((await requests()).at(-1).attempts_used, 1);
    await visible('Incorrect code. 2 attempts remaining.');
    assert.equal((await card()).limits.per_transaction, 3000);
    await capture('05-verification');
    await enterCode(correct);
    assert.equal((await requests()).at(-1).status, 'applied');
    assert.equal((await card()).limits.per_transaction, 4000);

    for (const kind of ['merchant', 'category']) {
      const group = page.locator('.block-group').filter({ has: button('Block ' + kind) });
      await button('Block ' + kind, group).click();
      const selected = await dialog.getByRole('combobox').inputValue();
      await submit('Block ' + kind);
      const blocked = async () => (await read('controls.get'))[kind + '_blocks'].includes(selected);
      assert.ok(await blocked());
      await button('Request unblock', group).last().click();
      await submit('Request unblock');
      request = (await requests()).at(-1);
      assert.equal(request.field, kind + '_unblock');
      await enterCode(await codeFor(request.change_request_id));
      assert.equal(await blocked(), false);
    }

    await button('Rename').click();
    await dialog.getByLabel('Card nickname').fill('Monthly rail pass');
    await write('cards.update', { card_id: id, nickname: 'Changed elsewhere' });
    await button('Save', dialog).click();
    await visible('This changed elsewhere. Review the latest state and try again.');
    assert.equal(await dialog.getByLabel('Card nickname').inputValue(), 'Monthly rail pass');
    assert.equal((await card()).nickname, 'Changed elsewhere');
    await submit('Save');
    await heading('Monthly rail pass');
    assert.equal((await card()).nickname, 'Monthly rail pass');
    await page.reload();
    await heading('Monthly rail pass');
    await write('cards.update', { card_id: id, nickname: 'Transit wallet' });
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await heading('Transit wallet');
    await button('Close card').click();
    await dialog.getByText(/permanent/i).waitFor();
    await capture('06-close-confirmation');
    await page.keyboard.press('Escape');
    assert.equal((await card()).status, 'active');
    await confirm('Close card');
    assert.equal((await card()).status, 'closed');
    await visible('This card is permanently closed.');
    await nav('Cards');
    await page.getByLabel('Card status').selectOption('closed');
    assert.equal(await page.locator('.card-tile').count(), 1);
    await page.locator('.card-tile').click();
    await heading('Transit wallet');
    await page.getByRole('link', { name: 'View card activity' }).click();
    await visible('No matching transactions');
    await button('Clear filters').click();

    const tx = (await read('transactions.list')).transactions.at(-1);
    await page.getByLabel('Card', { exact: true }).selectOption(tx.card_id);
    await page.getByLabel('Status', { exact: true }).selectOption('captured');
    await page.getByRole('searchbox').fill(tx.merchant_name);
    await page.locator('.transaction-row[href="/transactions/' + tx.authorization_id + '"]').click();
    await heading('Transaction details');
    const detail = (await read('transactions.get', { authorization_id: tx.authorization_id })).transaction;
    assert.match(await page.locator('main').innerText(), /E[SD]T/);
    const limitText = (detail.limits_in_force.per_transaction / 100).toFixed(2);
    await visible('$' + limitText);
    await button('Open dispute').click();
    await dialog.getByLabel('Reason').selectOption({ index: 1 });
    const reason = await dialog.getByLabel('Reason').inputValue();
    await dialog.getByLabel('Note').fill('The receipt lists a different amount.');
    await submit('Submit dispute');
    const disputes = async () => (await read('disputes.list', { authorization_id: tx.authorization_id })).disputes;
    assert.equal((await disputes()).at(-1).reason, reason);
    assert.equal((await disputes()).at(-1).status, 'submitted');
    await capture('07-dispute');
    await confirm('Withdraw dispute');
    assert.equal((await disputes()).at(-1).status, 'withdrawn');
    await visible('Withdrawn');
    await nav('Transactions');
    await page.getByLabel('Status', { exact: true }).selectOption('declined');
    const declines = (await read('declines.list')).declines;
    assert.equal(await page.locator('.transaction-row').count(), declines.length);
    await page.locator('.transaction-row').first().click();
    await visible('Exceeds transaction limit');

    await nav('Statements');
    const statements = (await read('statements.list')).statements;
    await page.locator('.statement-row').first().waitFor();
    assert.equal(await page.locator('.statement-row').count(), statements.length);
    await page.getByRole('link', { name: 'Latest statement' }).click();
    await visible('Line items');
    const stmtId = new URL(page.url()).pathname.split('/').pop();
    const stmt = (await read('statements.get', { statement_id: stmtId })).statement;
    assert.equal(await page.locator('.ledger-row').count(), stmt.entry_ids.length);
    assert.equal(stmt.line_items.reduce((a, i) => a + (i.direction === 'credit' ? 1 : -1) * i.amount_cents, stmt.opening_balance_cents), stmt.closing_balance_cents);
    await capture('08-statement');
    await nav('Account');
    await heading('Account');
    const balance = (await read('funding.get')).funding.available_cents;
    await visible((balance / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' }));
    const alerts = async () => (await read('alerts.preferences.get')).alerts;
    const receipts = page.getByRole('switch', { name: 'Receipts' });
    assert.ok(await page.getByRole('switch', { name: 'Verification codes' }).isDisabled());
    await receipts.click();
    await submit('Request change');
    assert.equal((await requests()).at(-1).alert, 'receipts');
    assert.equal((await alerts()).receipts, true);
    await enterCode(await codeFor((await requests()).at(-1).change_request_id));
    assert.equal((await alerts()).receipts, false);
    assert.equal(await receipts.getAttribute('aria-checked'), 'false');
    await receipts.click();
    await submit('Turn on');
    assert.equal((await alerts()).receipts, true);
    await button('Edit threshold').click();
    await dialog.getByLabel('Minimum decline amount ($)').fill('12.50');
    await submit('Save');
    assert.equal((await requests()).at(-1).to_cents, 1250);
    await enterCode(await codeFor((await requests()).at(-1).change_request_id));
    assert.equal((await alerts()).decline_threshold_cents, 1250);
    await capture('09-account');

    await page.setViewportSize({ width: 390, height: 844 });
    const routes = [['/cards', 'Cards'], ['/cards/' + id, 'Transit wallet'], ['/transactions', 'Transactions'],
      ['/transactions/' + tx.authorization_id, 'Transaction details'], ['/statements', 'Statements'],
      ['/statements/' + stmtId, 'October 2026'], ['/account', 'Account'], ['/', 'Welcome back']];
    for (const [route, title] of routes) {
      await visit(route);
      await heading(title);
      await assertFits();
      if (route === '/cards') await capture('10-mobile-cards');
    }
    await page.goBack();
    await heading('Account');
    await page.goForward();
    await heading('Welcome back');
    await button('Continue').click();
    await heading('Cards');
    await button('Create card').click();
    await assertFits();
    await page.keyboard.press('Escape');
    assert.deepEqual(await page.evaluate(() => [Object.keys(localStorage), Object.keys(sessionStorage)]), [[], ['keelcard-entered']]);

    // Switch the isolated run to the supplied owner-approval household through Infra.
    const data = require('../fixtures/delegate.json');
    const binding = require('../fixtures/delegate-binding.json');
    await loadHousehold(data, binding);
    const ownerCard = data.cards[0];
    await visit('/cards/' + ownerCard.card_id);
    await heading(ownerCard.nickname);
    assert.ok(await button('Reveal details').isDisabled());
    await visible('Only the account owner can approve this request.');
    assert.equal(await button('Enter code').count(), 0);
    request = (await requests()).at(-1);
    assert.equal(request.status, 'pending_owner');
    await write('controls.confirm_change', { change_request_id: request.change_request_id, code: '000000' }, 'owner_approval_required');
    assert.equal((await requests()).at(-1).attempts_used, 0);
    await confirm('Cancel request');
    assert.equal((await requests()).at(-1).status, 'cancelled');
    await editLimit('65');
    assert.equal((await requests()).at(-1).status, 'pending_owner');
    await visible('Only the account owner can approve this request.');
    await capture('11-owner-approval');
    await assertFits();
    await loadHousehold({ ...data, cards: [], change_requests: [], fingerprints: [] },
      { ...binding, objects: { keelcard: [] } });
    await nav('Cards');
    await visible('Create your first card');
    assert.equal((await read('controls.get')).cards.length, 0);
    await page.locator('.empty').getByRole('button', { name: 'Create card' }).click();
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    await nav('Transactions');
    await visible('No transactions yet');
    assert.equal((await read('transactions.list')).transactions.length, 0);
    await nav('Statements');
    await visible('No statements yet');
    assert.equal((await read('statements.list')).statements.length, 0);

    const freelancer = require('../fixtures/freelancer.json');
    const policies = require('../fixtures/policies.json');
    await loadHousehold(freelancer, require('../fixtures/freelancer-binding.json'), { ...policies, sandbox: policies.scenario });
    await nav('Cards');
    await visible('Read-only access for this action.');
    assert.ok(await button('Create card').isDisabled());
    assert.equal(await page.locator('.card-tile').count(), (await read('controls.get')).cards.length);
    await page.setViewportSize({ width: 360, height: 800 });
    await assertFits();
    await nav('Transactions');
    await heading('Transactions');
    assert.equal(await page.locator('.transaction-row').count(),
      (await read('transactions.list')).transactions.length + (await read('declines.list')).declines.length);
    await assertFits();
    assert.deepEqual(errors, []);
    console.log('Browser checks passed. Screenshots: ' + shots);
  } finally {
    await browser?.close();
    await infra.close();
    await host.close();
    fs.rmSync(host.stateDir, { recursive: true, force: true });
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
