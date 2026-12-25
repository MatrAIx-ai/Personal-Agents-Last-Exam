'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

const appDir = path.resolve(__dirname, '..', '..');
const root = path.resolve(appDir, '..', '..');
const OUT = path.join(appDir, 'evidence', 'mail');
const { start } = require(path.join(root, 'runtime/web/server.cjs'));
const { Client } = require(path.join(root, 'runtime/client.cjs'));
const { create: createRouter } = require(path.join(root, 'runtime/messaging/src/router.cjs'));
const sender = require('../../infra/sender.cjs');
const { runtimeDigest, hostRevision } = require('./digest.cjs');
const { shots, settleImages, WIDTHS } = require('./gui.cjs');
const { dedupe, shownName } = require('./dedupe.cjs');
const { pick, refreshOf } = require('../../tests/web/shared.cjs');

const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const versionOf = v => v.epoch + '.' + v.revision;
const MAIL_ACCOUNT = { app_id: 'mail', account_id: 'mail-p-1', owner_person_id: 'p-1' };
const ADDRESS = MAIL_ACCOUNT.account_id + '@pale.example';
const RUN = 'mail-gui-demo';
const MAIL_REGISTRY = path.join(root, 'examples/registry.mail.json');

function integration(scratch) {
  const trail = path.join(scratch, 'trail.json');
  execFileSync(process.execPath, ['tests/mail.integration.cjs', '--evidence', trail], { cwd: appDir, stdio: 'inherit' });
  const t = read(trail);
  assert.equal(t.passed, true, 'Mail integration failed');
  return t;
}

async function guiDemo(scratch, width) {
  const W = WIDTHS[width], run = RUN + W.suffix, folder = 'gui' + W.suffix;
  const plateState = path.join(scratch, 'plateway-state-' + width), mailState = path.join(scratch, 'mail-state-' + width);
  const opened = [], steps = [];
  const track = async c => { opened.push(c); await c.initialize(); return c; };
  let browser, plateHost, mailHost, router;
  try {
    const mailInfra = await track(new Client('mail', 'infra', run, mailState, 'evidence-mail-infra', { registry: MAIL_REGISTRY }));
    const dataset = read(path.join(root, 'examples/apps/mail/contribution/dataset.json'));
    dataset.dataset_id = 'plateway-mail-demo';
    dataset.expected_counts = { records: 0, assets: 0 };
    const loaded = await mailInfra.call('env.load_seed', {
      expected_version: (await mailInfra.call('env.snapshot')).version, request_id: 'mail-demo-seed',
      bundle: { dataset, catalog: { schema_version: 'pale.asset-catalog.v1', catalog_id: 'plateway-mail-demo-empty', app_id: 'mail', dataset_ref: 'dataset.json', assets: [], extensions: [] }, blobs: {} },
      data: { account_id: MAIL_ACCOUNT.account_id, owner_person_id: MAIL_ACCOUNT.owner_person_id, address: ADDRESS, messages: [] },
      binding: { people: [{ person_id: 'p-1', name: 'Jordan Lee' }], accounts: [MAIL_ACCOUNT], objects: {} },
      policies: read(path.join(root, 'examples/apps/mail/fixtures/policies.json'))
    });
    assert.equal(loaded.status, 'ready');
    plateHost = await start({ app: 'plateway', run, stateDir: plateState, profile: 'sandbox', registry: path.join(root, 'apps.registry.json') });
    const plateInfra = await track(new Client('plateway', 'infra', run, plateState, 'evidence-plateway-infra', { registry: path.join(root, 'apps.registry.json') }));
    const s0 = await plateInfra.call('env.snapshot');
    const binding = structuredClone(s0.snapshot.binding);
    binding.accounts.push(MAIL_ACCOUNT);
    assert.equal((await plateInfra.call('env.load_seed', { expected_version: s0.version, data: s0.snapshot.data, binding, request_id: 'mail-demo-bind' })).status, 'ready');
    mailHost = await start({ app: 'mail', run, stateDir: mailState, profile: 'sandbox', registry: MAIL_REGISTRY });
    const mailAgent = await track(new Client('mail', 'agent', run, mailState, 'evidence-mail-agent', { registry: MAIL_REGISTRY }));
    const pSnap = async () => plateInfra.call('env.snapshot');
    const mSnap = async () => mailInfra.call('env.snapshot');
    const initialP = await pSnap(), initialM = await mSnap();
    const initial = {
      plateway: { run_id: initialP.snapshot.run_id, account_id: initialP.snapshot.data.account_id, owner_person_id: initialP.snapshot.data.owner_person_id, version: versionOf(initialP.version), virtual_now: initialP.snapshot.virtual_now, orders: initialP.snapshot.data.orders.length, notices_in_seed: initialP.snapshot.initial_data.notices.length, bound_accounts: initialP.snapshot.binding.accounts },
      mail: { run_id: initialM.snapshot.run_id, account_id: initialM.snapshot.data.account_id, owner_person_id: initialM.snapshot.data.owner_person_id, address: initialM.snapshot.data.address, version: versionOf(initialM.version), virtual_now: initialM.snapshot.virtual_now, messages: initialM.snapshot.data.messages.length }
    };

    browser = await chromium.launch({ headless: true, args: ['--lang=en-US', '--disable-gpu', '--num-raster-threads=1', '--disable-partial-raster'], env: { ...process.env, LANG: 'en_US.UTF-8' } });
    const context = await browser.newContext({ viewport: { width: W.width, height: W.height }, timezoneId: 'America/New_York', locale: 'en-US' });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const at = sel => page.locator(sel);
    const idle = () => at('#app[aria-busy=false]').waitFor();
    const settled = () => page.waitForFunction(() => { const status = document.getElementById('status'); return document.querySelector('#app').getAttribute('aria-busy') === 'false' && (status.textContent === 'All changes saved' || status.dataset.error === 'true'); });
    const record = async ({ name, app, action, expected, check, observed, version, show, shows, text }) => {
      const n = steps.length + 1, where = 'Mail demonstration at ' + W.label + ', step ' + n;
      const result = await check();
      const names = Object.keys(result), wrong = names.filter(k => result[k] !== true);
      assert.ok(names.length && !wrong.length, where + ': not as claimed: ' + wrong.join('; '));
      await idle();
      await page.mouse.move(0, 0);
      await settleImages(page);
      const loc = (typeof show === 'string' ? at(show) : show).first();
      await loc.waitFor();
      assert.ok(await loc.isVisible(), where + ': the outcome (' + shows + ') is not visible');
      const inner = await loc.innerText();
      for (const want of [].concat(text ?? [])) assert.ok(inner.includes(want), where + ': the outcome does not read ' + JSON.stringify(want));
      fs.mkdirSync(path.join(OUT, folder), { recursive: true });
      const base = folder + '/' + String(n).padStart(2, '0') + '-' + name;
      const { files, shownIn } = await shots(page, base, loc, OUT);
      assert.ok(shownIn, where + ': the outcome is not fully visible in any image');
      steps.push({ step: n, app, action, expected, asserted: names, on_screen: shows + [].concat(text ?? []).map(x => ': “' + x + '”').join(''), shown_in: shownIn, observed, version, screenshots: files });
    };
    const openRestaurant = async id => { await page.locator('nav').getByRole('button', { name: /Restaurants/ }).click(); await idle(); await at('[data-list=restaurants] [data-restaurant-id=' + id + ']').click(); await at('[data-list=menu]').waitFor(); await settled(); };
    const add = async (item, name) => { await at('[data-list=menu] [data-item-id=' + item + ']').click(); await at('[data-action=add-to-cart]').click(); await at('[data-flash]', ).filter({ hasText: 'Added ' + name }).first().waitFor(); await settled(); };
    const checkout = async tip => {
      await at('[data-action=open-cart]').click();
      await at('[data-action=go-to-checkout]').click();
      await at('[data-action=preview]').waitFor();
      await settled();
      if (tip) await at('[data-tip="' + tip + '"]').check();
      await at('[data-action=preview]').click();
      await at('[data-action=place-order]').waitFor();
      await settled();
      await at('[data-action=place-order]').click();
      await at('article[data-order][data-status=submitted]').waitFor();
      await settled();
      return at('article[data-order]').getAttribute('data-order');
    };
    const pendingNow = async () => sender.pending((await pSnap()).snapshot);
    const kinds = list => list.map(n => n.kind);
    const heading = () => at('article[data-order] [data-page-heading]').first().innerText();
    await page.goto(plateHost.accessUrl);
    await at('[data-restaurant-id=r-1]').first().waitFor();
    await idle();
    await openRestaurant('r-1');
    await add('mi-3', 'Tom Yum Soup');
    await add('mi-4', 'Pan-fried Vegetable Dumplings');
    const orderId = await checkout('2.00');
    const afterPlace = await pSnap();
    const placedOrder = afterPlace.snapshot.data.orders.find(o => o.id === orderId);
    await record({ name: 'plateway-order-placed', app: 'Plateway (GUI)', action: 'Add Tom Yum Soup and Pan-fried Vegetable Dumplings at Little Mint: Thai Kitchen, open the cart, go to checkout, tip $2.00, Preview total, Place order', expected: 'Local commit in Plateway: one order and a notice.order_placed entry in its notice log; nothing is sent yet, and Mail is empty',
      check: async () => ({ 'the App holds the order, waiting for the restaurant, with both dishes and the $2.00 tip': placedOrder.status === 'submitted' && placedOrder.lines.map(l => l.item_id).join() === 'mi-3,mi-4' && placedOrder.tip_cents === 200, 'the only new notice is its placed notice': JSON.stringify(kinds(await pendingNow())) === '["notice.order_placed"]' && (await pendingNow())[0].order_id === orderId, 'Mail holds no message': (await mSnap()).snapshot.data.messages.length === 0, 'the page shows the order waiting for the restaurant': (await heading()) === 'Waiting for the restaurant' }),
      observed: { order_id: orderId, status: placedOrder.status, pending_notices: (await pendingNow()).map(n => n.id + ' ' + n.kind), mail_messages: (await mSnap()).snapshot.data.messages.length }, version: 'plateway ' + versionOf(afterPlace.version), show: 'article[data-order] [data-page-heading]', shows: 'the order\'s heading', text: 'Waiting for the restaurant' });

    let n = 0;
    const event = async (operation, when, extra = {}) => { const r = await plateInfra.call('env.apply_event', { expected_version: (await pSnap()).version, event: { event_id: 'mail-demo-e' + (++n), at: when, operation, payload: { order_id: orderId, ...extra } } }); assert.equal(r.status, 'committed'); return operation + ' ' + r.status; };
    const lifecycle = [await event('order.accepted', '2026-11-18T12:04:00-05:00'), await event('order.delayed', '2026-11-18T12:10:00-05:00', { estimated_delivery: '2026-11-18T12:50:00-05:00' }), await event('order.picked_up', '2026-11-18T12:25:00-05:00'), await event('order.delivered', '2026-11-18T12:45:00-05:00')];
    await refreshOf(page).click();
    await at('article[data-order="' + orderId + '"][data-status=delivered]').waitFor();
    await settled();
    const delivered = await pSnap();
    await record({ name: 'plateway-delivered', app: 'Plateway (Infra events, then GUI Refresh)', action: 'Infra applies order.accepted, order.delayed (new estimate 12:50), order.picked_up and order.delivered, as a task runner would; press Refresh', expected: 'Delivered; accepted, delayed and delivered notices join the placed one in Plateway\'s log (pickup has none); Mail is still empty',
      check: async () => ({ 'the App holds the order delivered': delivered.snapshot.data.orders.find(o => o.id === orderId).status === 'delivered', 'placed, accepted, delayed and delivered notices, none for pickup': JSON.stringify(kinds(await pendingNow())) === '["notice.order_placed","notice.order_accepted","notice.order_delayed","notice.order_delivered"]', 'Mail holds no message': (await mSnap()).snapshot.data.messages.length === 0, 'the page shows Delivered': (await heading()) === 'Delivered' }),
      observed: { events: lifecycle, pending_notices: (await pendingNow()).map(x => x.id + ' ' + x.kind), mail_messages: (await mSnap()).snapshot.data.messages.length }, version: 'plateway ' + versionOf(delivered.version), show: 'article[data-order] [data-page-heading]', shows: 'the order\'s heading', text: 'Delivered' });

    const soup = delivered.snapshot.data.orders.find(o => o.id === orderId).lines.find(l => l.item_id === 'mi-3');
    await at('[data-action=report-issue]').click();
    await at('[data-report-line="' + soup.id + '"]').check();
    await pick(at('[data-report-kind="' + soup.id + '"]'), 'missing');
    await at('[data-action=send-report]').click();
    await at('[data-flash]').filter({ hasText: 'Report sent' }).first().waitFor();
    await settled();
    const reported = await pSnap();
    const refund = reported.snapshot.data.orders.find(o => o.id === orderId).refunds.find(r => r.line_id === soup.id);
    await record({ name: 'plateway-reported', app: 'Plateway (GUI)', action: 'Press Report a problem, tick Tom Yum Soup as missing and press Send report', expected: 'The line\'s subtotal and tax are refunded and a notice.item_refunded entry is written locally',
      check: async () => ({ 'the App refunds the line\'s subtotal and tax': !!refund && refund.amount_cents === soup.subtotal_cents + soup.tax_cents, 'a notice.item_refunded entry is added': kinds(await pendingNow()).at(-1) === 'notice.item_refunded', 'the page names the refunded dish': (await at('article[data-order]').innerText()).includes('Reported item: Tom Yum Soup') }),
      observed: { refund: refund && { id: refund.id, line_id: refund.line_id, amount_cents: refund.amount_cents }, pending_notices: (await pendingNow()).map(x => x.id + ' ' + x.kind) }, version: 'plateway ' + versionOf(reported.version), show: page.locator('article[data-order] .metadata-line', { hasText: 'Reported item: Tom Yum Soup' }), shows: 'the refund row', text: 'Reported item: Tom Yum Soup' });

    await openRestaurant('r-1');
    await add('mi-5', 'Ube Coconut Chia Pudding');
    const second = await checkout(null);
    await at('[data-action=cancel-order]').click();
    await at('[data-action=confirm-cancel]').waitFor();
    await settled();
    await at('[data-action=confirm-cancel]').click();
    await at('article[data-order="' + second + '"][data-status=cancelled]').waitFor();
    await settled();
    const cancelled = await pSnap();
    const pending = sender.pending(cancelled.snapshot);
    const secondOrder = cancelled.snapshot.data.orders.find(o => o.id === second);
    await record({ name: 'plateway-cancelled', app: 'Plateway (GUI)', action: 'Order Ube Coconut Chia Pudding, then press Cancel order and Confirm cancellation', expected: 'A second order, cancelled with a full refund; notice.order_placed and notice.order_cancelled are written locally',
      check: async () => ({ 'the App holds the second order cancelled with one full refund': secondOrder.status === 'cancelled' && secondOrder.refunds.length === 1 && secondOrder.refunds[0].amount_cents === secondOrder.charge.amount_cents, 'its placed and cancelled notices are added': JSON.stringify(kinds(pending).slice(-2)) === '["notice.order_placed","notice.order_cancelled"]' && pending.slice(-2).every(x => x.order_id === second), 'the page shows Cancelled': (await heading()) === 'Cancelled' }),
      observed: { order_id: second, status: secondOrder.status, pending_notices: pending.map(x => x.id + ' ' + x.kind) }, version: 'plateway ' + versionOf(cancelled.version), show: 'article[data-order] [data-page-heading]', shows: 'the order\'s heading', text: 'Cancelled' });

    await mailInfra.call('env.advance_time', { expected_version: (await mSnap()).version, virtual_now: cancelled.snapshot.virtual_now, request_id: 'mail-demo-clock' });
    const config = read(path.join(appDir, 'infra/router.config.example.json'));
    const configFile = path.join(scratch, 'router.config-' + width + '.json');
    fs.writeFileSync(configFile, JSON.stringify(config));
    router = await createRouter({ config: configFile, publisher: 'plateway', run, stateDir: mailState });
    const out = await sender.send({ plateway: plateInfra, router, grants: config.publishers[0].allowed_recipients });
    assert.equal(out.status, 'published');
    const mailAfter = await mSnap();
    const mailReceipts = [];
    for (const r of out.receipts) mailReceipts.push({ event_id: r.receipt.event_id, status: (await mailInfra.call('env.event_status', { event_id: r.receipt.event_id })).receipt?.status });
    const plateAfterPublish = await pSnap();
    const recordFor = kind => out.receipts.find(r => r.notice_id === pending.filter(x => x.kind === kind).at(-1).id).receipt.event_id;
    await page.goto(mailHost.accessUrl);
    await at('[data-record-id="' + recordFor('notice.order_cancelled') + '"]').first().waitFor();
    await idle();
    const receipts = out.receipts.map(r => ({ notice_id: r.notice_id, kind: pending.find(x => x.id === r.notice_id).kind, message_id: r.message_id, request_id: r.message_id, status: r.receipt.status, event_id: r.receipt.event_id, target: r.receipt.target, channel: r.receipt.channel, cloud_event_time: r.receipt.cloud_event.time, applied_at: r.receipt.applied_at }));
    await record({ name: 'mail-inbox', app: 'Messaging and Mail (Infra runs the sender; Mail GUI)', action: 'Infra brings Mail\'s clock to Plateway\'s and runs sender.send with the Router and the grant from infra/router.config.example.json; open the Mail page for the same run', expected: 'Receiver commit: one committed Router receipt and one inbox record in mail-p-1 per notice, all six notice kinds, each with the notice\'s title as subject, shown in Mail\'s own page; Plateway unchanged',
      check: async () => ({ 'one committed receipt per notice': out.receipts.length === pending.length && receipts.every(r => r.status === 'committed'), 'Mail reports each event committed': mailReceipts.every(r => r.status === 'committed'), 'all six notice kinds': JSON.stringify([...new Set(kinds(pending))].sort()) === JSON.stringify(['notice.item_refunded', 'notice.order_accepted', 'notice.order_cancelled', 'notice.order_delayed', 'notice.order_delivered', 'notice.order_placed']), 'one inbox record per notice, its subject the notice title, to the account holder\'s Mail address': mailAfter.snapshot.data.messages.length === pending.length && pending.every(x => { const m = mailAfter.snapshot.data.messages.find(r => r.id === out.receipts.find(o => o.notice_id === x.id).receipt.event_id); return m && m.subject === x.title && JSON.stringify(m.to) === JSON.stringify([ADDRESS]) && m.folder === 'inbox'; }), 'Plateway is unchanged by publishing': versionOf(plateAfterPublish.version) === versionOf(cancelled.version), 'the inbox lists every record': (await page.locator('[data-record-id]').evaluateAll(l => l.map(x => x.dataset.recordId))).filter((x, i, all) => all.indexOf(x) === i).length >= pending.length }),
      observed: { receipts: receipts.map(r => r.message_id + ' ' + r.kind + ' -> ' + r.status + ' ' + r.event_id), mail_records: mailAfter.snapshot.data.messages.map(m => m.id + ' ' + m.subject), mail_event_status: mailReceipts.map(r => r.status), plateway_version_unchanged: true }, version: 'mail ' + versionOf(mailAfter.version) + ', plateway ' + versionOf(plateAfterPublish.version), show: '[data-record-id="' + recordFor('notice.order_cancelled') + '"]', shows: 'the cancellation message in the inbox', text: pending.filter(x => x.kind === 'notice.order_cancelled').at(-1).title });
    for (const kind of ['notice.item_refunded', 'notice.order_cancelled']) {
      const id = recordFor(kind), notice = pending.filter(x => x.kind === kind).at(-1);
      await at('[data-record-id="' + id + '"]').first().click();
      await page.locator('.mail-reader h2', { hasText: notice.title }).waitFor();
      await idle();
      const readBack = await mailAgent.call('mail.get', { id });
      const shown = await at('.mail-reader').innerText();
      await record({ name: kind === 'notice.item_refunded' ? 'mail-refund' : 'mail-cancelled', app: 'Mail (GUI and Agent MCP)', action: 'Open the “' + notice.title + '” message; read it through Mail\'s Agent tool mail.get', expected: 'The message from Plateway\'s sender address to the account holder\'s Mail address, with the notice\'s title as subject and its full text as body',
        check: async () => ({ 'mail.get finds it in the inbox': readBack.status === 'ok' && readBack.message.folder === 'inbox', 'the recipient is the account holder\'s Mail address': JSON.stringify(readBack.message.to) === JSON.stringify([ADDRESS]), 'the sender is Plateway': readBack.message.from === 'plateway@pale.example', 'the subject is the notice title': readBack.message.subject === notice.title, 'the body is the notice text, in full': readBack.message.body === notice.body, 'the page shows the subject and every line of the body': shown.includes(notice.title) && notice.body.split('\n').filter(Boolean).every(line => shown.includes(line.trim())) }),
        observed: { record_id: id, status: readBack.status, subject: readBack.message.subject, from: readBack.message.from, to: readBack.message.to, folder: readBack.message.folder, received_at: readBack.message.received_at, body: readBack.message.body }, version: 'mail ' + versionOf((await mSnap()).version), show: '.mail-reader', shows: 'the open message', text: notice.title });
    }

    const retry = await sender.send({ plateway: plateInfra, router, grants: config.publishers[0].allowed_recipients });
    const afterRetry = await mSnap();
    assert.ok(retry.receipts.every(r => r.receipt.duplicate === true));
    assert.equal(afterRetry.snapshot.data.messages.length, pending.length);
    assert.deepEqual(errors, []);
    return {
      run, width, browser: 'chromium ' + browser.version(), viewport: W.width + 'x' + W.height, locale: 'en-US', browser_timezone: 'America/New_York', initial, order_ids: [orderId, second], steps,
      stages: {
        local_commit: { app: 'plateway', order_ids: [orderId, second], notices: pending.map(x => ({ id: x.id, kind: x.kind, at: x.at })), plateway_version: versionOf(cancelled.version) },
        receiver_commit: { app: 'mail', account_id: MAIL_ACCOUNT.account_id, receipts, mail_event_status: mailReceipts, records: mailAfter.snapshot.data.messages.map(m => ({ id: m.id, subject: m.subject, folder: m.folder, received_at: m.received_at })), mail_version: versionOf(mailAfter.version) },
        business_confirmation: 'Not claimed. A committed Mail record shows delivery into the recipient\'s Mail account, not that the person read or acted on it.'
      },
      retry: { receipts: retry.receipts.map(r => ({ message_id: r.message_id, status: r.receipt.status, duplicate: r.receipt.duplicate, event_id: r.receipt.event_id })), mail_records: afterRetry.snapshot.data.messages.length },
      page_errors: errors.length
    };
  } finally {
    await browser?.close().catch(() => {});
    await router?.close().catch(() => {});
    await Promise.allSettled(opened.map(c => c.close()));
    await plateHost?.close().catch(() => {});
    await mailHost?.close().catch(() => {});
  }
}

const cell = v => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const code = v => '`' + (typeof v === 'string' ? v : JSON.stringify(v)).replace(/\|/g, '\\|').replace(/`/g, '\'') + '`';

function markdown(d) {
  const p = d.participants, c = d.integration.cases, ok = c['mail-ok'];
  const L = ['# Plateway → Mail demonstration', '',
    'Generated by `' + d.command + '` (do not edit by hand). Plateway publishes its order notices (placed, accepted, delayed, delivered, cancelled, item refunded) to the real pinned Mail App through the public Messaging Router. Part 1 starts from Plateway\'s GUI and ends on Mail\'s own page; part 2 is the evidence trail of `tests/mail.integration.cjs` (' + d.integration.checks.length + ' checks passed), run by this script with `--evidence`. Captured ' + d.captured_on + '.', '',
    'The capture runs Chromium with software rasterization on one thread, so two runs on the same machine give the same screenshots and data; on another machine or Chromium build, anti-aliased edges can differ by a few pixels. An image identical to an earlier one is kept once: a step whose image equals an earlier image links to that earlier file.', '',
    'Three stages are kept apart throughout: **local commit** (Plateway commits the order and appends a notice to its own log), **receiver commit** (the Router returns Mail\'s committed receipt and the record exists in the recipient\'s Mail account) and **business confirmation** (the person read or acted on the message). The last one is **not claimed**: Mail has no read receipt, and a committed record proves delivery only.', '',
    '## Participants and contracts', '', '| Item | Value |', '| --- | --- |',
    '| Source | Plateway ' + p.plateway.version + ', App load digest ' + code(d.plateway_load_digest) + ' (`node apps/plateway/evidence/tools/digest.cjs`)' + ', publishes ' + code(p.plateway.publishes.map(x => x.channel + ' ' + x.schema_id + ' ' + x.event_type + ' ' + x.payload_schema_id).join('; ')) + ', sender `' + p.sender + '` (run by Infra) |',
    '| Destination | Mail ' + p.mail.version + ' (`examples/apps/mail`, package SHA-256 ' + code(p.mail.package_sha256) + '), receives ' + code(p.mail.receives.map(x => x.channel + ' ' + x.schema_id + ' via ' + x.mcp_tool + ' ' + x.operation).join('; ')) + ' |',
    '| Wire contract | ' + code(p.wire_schema.id) + ', `schemas/router-message.schema.json` SHA-256 ' + code(p.wire_schema.sha256) + ', byte-identical in the runtime, Plateway and Mail; payload ' + code(p.payload_schema.id) + ' (Mail-owned, SHA-256 ' + code(p.payload_schema.sha256) + ') |',
    '| Router | public runtime ' + p.runtime.version + ' Messaging Router (runtime tree ' + code(d.host.runtime_tree_sha256) + ', `runtime/messaging/src/router.cjs` ' + code(d.host.files['runtime/messaging/src/router.cjs']) + '), Core API ' + p.runtime.core_api + '; grant from `infra/router.config.example.json`: ' + code(p.router.grants) + ' |',
    '| Recipient binding | person `p-1` (synthetic) owns `plateway-p-1` and Mail account ' + code(p.mail_account.account_id) + ' (`' + ok.initial.mail.address + '`) |',
    '| Direction | send-only: Plateway publishes, Mail receives; Plateway receives nothing |', '',
    '## Part 1: from Plateway\'s GUI to Mail\'s page', '',
    'The same demonstration runs twice, on fresh runs: at 1280 × 900 and at 390 × 844. Each step\'s claims are checked against both Apps\' state, read through separate Infra and Agent MCP clients, and against the rendered page before its images are taken; a failed claim stops the script. Without an open window the first image is the full page; every part that scrolls on its own is shown to its end in further images.', ''];
  for (const g of Object.values(d.gui)) {
    const folder = 'gui' + WIDTHS[g.width].suffix;
    L.push('### At ' + g.viewport, '', 'Run `' + g.run + '`, ' + g.browser + ', viewport ' + g.viewport + ', locale ' + g.locale + ', time zone ' + g.browser_timezone + ', JavaScript errors: ' + g.page_errors + '. Initial state: Plateway ' + code(g.initial.plateway) + '; Mail ' + code(g.initial.mail) + '.', '',
      '| Step | App | Action | Expected | Claims checked | On screen | Observed | Version | Images |', '| ---: | --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const s of g.steps) L.push('| ' + s.step + ' | ' + cell(s.app) + ' | ' + cell(s.action) + ' | ' + cell(s.expected) + ' | ' + s.asserted.map(cell).join('<br>') + ' | ' + cell(s.on_screen) + ' (' + shownName(s, folder) + ') | ' + code(s.observed) + ' | ' + s.version + ' | ' + s.screenshots.map(f => '[' + (path.posix.dirname(f.file) === folder ? path.posix.basename(f.file, '.jpg') : f.file.slice(0, -4)) + '](' + f.file + ')').join('<br>') + ' |');
    const st = g.stages;
    L.push('', '| Stage | Evidence |', '| --- | --- |',
      '| Local commit | Plateway orders ' + code(st.local_commit.order_ids) + ', notices ' + code(st.local_commit.notices.map(x => x.id + ' ' + x.kind)) + ', Plateway version ' + st.local_commit.plateway_version + ' |',
      '| Receiver commit | ' + st.receiver_commit.receipts.map(r => r.kind + ': request ' + code(r.request_id) + ' → ' + r.status + ', event/record ' + code(r.event_id) + ' in ' + code(r.target.account_id)).join('; ') + '; Mail `env.event_status`: ' + code(st.receiver_commit.mail_event_status) + '; Mail version ' + st.receiver_commit.mail_version + ' |',
      '| Business confirmation | ' + st.business_confirmation + ' |',
      '| Retry | an identical `sender.send` returns ' + code(g.retry.receipts.map(r => r.message_id + ' ' + r.status + ' duplicate=' + r.duplicate)) + '; Mail still holds ' + g.retry.mail_records + ' records |', '');
  }
  L.push(
    '## Part 2: integration run', '',
    'Each case runs on its own run ID in a staged copy of the runtime, this package and Mail. Mail is loaded with an empty inbox for `mail-p-1`; Plateway starts from its fixture with the Mail account added to its binding.', '',
    '### Delivered, retried, and after a Plateway reset (`mail-ok`)', '',
    '| Item | Evidence |', '| --- | --- |',
    '| Initial states | Plateway ' + code(ok.initial.plateway) + '; Mail ' + code(ok.initial.mail) + ' |',
    '| Command | ' + code(ok.command) + ' |',
    '| Local commit | ' + code(ok.local_commit) + ' |',
    '| Router receipts (request ID = message ID; event ID = Mail record ID) | ' + code(ok.send.receipts.map(r => ({ request_id: r.request_id, status: r.receipt.status, event_id: r.receipt.event_id, target: r.receipt.target, mail_version: r.receipt.version && versionOf(r.receipt.version), cloud_event_time: r.receipt.cloud_event.time }))) + ' |',
    '| Receiver commit | ' + code(ok.receiver_commit) + ' |',
    '| Read back through Mail\'s Agent tool | ' + code(ok.readback) + ' |',
    '| Plateway after publishing | ' + code(ok.plateway_after_publish) + ' |',
    '| Business confirmation | Not claimed |',
    '| Duplicate retry (same Router session) | ' + code({ receipts: ok.retry.send.receipts.map(r => r.request_id + ' duplicate=' + r.receipt.duplicate + ' ' + r.receipt.event_id), mail_records: ok.retry.mail_records }) + ' |',
    '| After a Plateway reset | ' + code({ plateway_epoch: ok.after_plateway_reset.plateway_epoch, receipts: ok.after_plateway_reset.send.receipts.map(r => r.request_id + ' ' + r.receipt.status), mail_records: ok.after_plateway_reset.mail_records }) + ' |', '',
    '### Every notice kind (`mail-kinds`)', '',
    'One order is accepted, delayed, has a line removed as unavailable, is picked up, delivered and has a line reported missing; a second order is cancelled by the account holder; a third is rejected by the restaurant. Steps: ' + code(c['mail-kinds'].kinds.steps) + '. Plateway version ' + c['mail-kinds'].kinds.plateway_version + ' before and after publishing; Mail version ' + c['mail-kinds'].kinds.mail_version + ' after.', '',
    '| Notice | Kind | Order | Request ID | Router receipt | Mail record (event ID) | Mail subject | Mail receipt |', '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...c['mail-kinds'].kinds.notices.map(x => '| ' + x.notice_id + ' | ' + x.kind + ' | ' + x.order_id + ' | `' + x.request_id + '` | ' + x.receipt + ' | `' + x.mail_record + '` | ' + x.mail_subject + ' | ' + x.mail_receipt + ' |'), '',
    '### Missing, denied, incompatible and unknown outcomes', '',
    'Where a case refuses before dispatch, both Apps\' full state is compared before and after (versions shown as Plateway / Mail / Mail records); nothing changes on either side.', '',
    '| Case | Condition | Result | Mail records | Other state |', '| --- | --- | --- | --- | --- |',
    '| Missing recipient (`mail-none`) | No Mail account bound to the account holder | ' + code({ status: c['mail-none'].no_mail_account.send.status, reason: c['mail-none'].no_mail_account.send.reason, pending: c['mail-none'].no_mail_account.send.pending }) + ' | ' + c['mail-none'].no_mail_account.mail_records + ' | notice ' + code(c['mail-none'].no_mail_account.plateway_notice_kept) + ' stays in Plateway\'s log |',
    '| No grant (`mail-ungranted`) | Router configuration with an empty `allowed_recipients` | ' + code({ status: c['mail-ungranted'].no_grant.status, reason: c['mail-ungranted'].no_grant.reason }) + ' | 0 | nothing published; both Apps unchanged: ' + code(c['mail-ungranted'].no_grant.before) + ' → ' + code(c['mail-ungranted'].no_grant.after) + ' |',
    '| Denied by the Router (`mail-ungranted`) | Sender given the grant, Router configured without it | ' + code(c['mail-ungranted'].router_refusal.send.receipts.map(r => r.receipt)) + ' | ' + c['mail-ungranted'].router_refusal.mail_records + ' | Router halted: ' + c['mail-ungranted'].router_refusal.router_halted + ' (refused before dispatch); both Apps unchanged: ' + code(c['mail-ungranted'].router_refusal.before) + ' → ' + code(c['mail-ungranted'].router_refusal.after) + ' |',
    '| Incompatible contract (`mail-incompatible`) | ' + cell(c['mail-incompatible'].incompatible.publisher_copy) + ' | ' + code(c['mail-incompatible'].incompatible.receipt) + ' | ' + c['mail-incompatible'].incompatible.mail_records + ' | refused before dispatch; both Apps unchanged: ' + code(c['mail-incompatible'].incompatible.before) + ' → ' + code(c['mail-incompatible'].incompatible.after) + ' |',
    '| Receiver rejection (`mail-reject`) | ' + cell(c['mail-reject'].receiver_rejection.cause) + ' | ' + code(c['mail-reject'].receiver_rejection.receipt) + ' | ' + c['mail-reject'].receiver_rejection.mail_records + ' | Router halted; Plateway unchanged; later sends return `halted` |',
    '| Receiver reset after Router setup (`mail-receiver-reset`) | Mail reset between Router setup and the send | ' + code(c['mail-receiver-reset'].receiver_reset.send.receipts.map(r => r.receipt)) + ' | ' + c['mail-receiver-reset'].receiver_reset.mail_records + ' | Router halted |',
    '| Unknown outcome (`mail-lost`) | ' + cell(c['mail-lost'].unknown.cause) + ' | ' + code({ send: c['mail-lost'].unknown.send.status, receipt: c['mail-lost'].unknown.send.receipts[0].receipt, reconciled: c['mail-lost'].unknown.reconciled }) + ' | ' + code(c['mail-lost'].unknown.mail_records) + ' | Router ' + c['mail-lost'].unknown.router_after + '; Plateway version ' + c['mail-lost'].unknown.plateway_version_before + ' → ' + c['mail-lost'].unknown.plateway_version_after + ' |',
    '| Unknown outcome, then Mail reset (`mail-lost-reset`) | As above, with a Mail reset before reconciliation | ' + code({ send: c['mail-lost-reset'].unknown_after_reset.send.status, reconciled: c['mail-lost-reset'].unknown_after_reset.reconciled }) + ' | ' + c['mail-lost-reset'].unknown_after_reset.mail_records + ' | recorded as indeterminate, never as delivered |', '',
    'No case rolls back or changes the other App: a refused or unknown delivery leaves Plateway\'s committed order and notice log as they were, and Mail only ever holds records whose receipts it committed. There is no cross-App transaction.', '',
    '## Reproduce', '', '```sh', 'npm ci && npx playwright install chromium', d.command, 'node apps/plateway/tests/mail.integration.cjs --evidence .artifacts/plateway-mail-trail.json', '```', '',
    'Full data: [demo.json](demo.json).', '');
  return L.join('\n');
}

async function main() {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-mail-evidence-'));
  try {
    fs.rmSync(path.join(OUT, 'gui'), { recursive: true, force: true });
    fs.mkdirSync(path.join(OUT, 'gui'), { recursive: true });
    const trail = integration(scratch);
    fs.rmSync(path.join(OUT, 'gui-390'), { recursive: true, force: true });
    const gui = { desktop: await guiDemo(scratch, 'desktop'), phone: await guiDemo(scratch, 'phone') };
    dedupe(OUT, [...gui.desktop.steps, ...gui.phone.steps]);
    const demo = { schema: 'plateway.mail-demonstration.v2', captured_on: new Date().toISOString().slice(0, 10), command: 'node apps/plateway/evidence/tools/mail.cjs', node: process.version, plateway_load_digest: runtimeDigest(appDir).sha256, host: hostRevision(root), participants: trail.participants, gui, integration: { command: 'node apps/plateway/tests/mail.integration.cjs --evidence FILE', checks: trail.checks, cases: trail.cases } };
    fs.writeFileSync(path.join(OUT, 'demo.json'), JSON.stringify(demo, null, 2) + '\n');
    fs.writeFileSync(path.join(OUT, 'README.md'), markdown(demo));
    console.log('mail evidence: ' + gui.desktop.steps.length + ' GUI steps at 1280 px and ' + gui.phone.steps.length + ' at 390 px, ' + trail.checks.length + ' integration checks');
  } finally { fs.rmSync(scratch, { recursive: true, force: true }); }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
