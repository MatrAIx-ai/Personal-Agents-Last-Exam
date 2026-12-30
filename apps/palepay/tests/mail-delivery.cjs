#!/usr/bin/env node
'use strict';
// End-to-end Mail 1.3.0 notification integration over real MCP + Messaging router.
// Demonstrates all 5 PalePay notification types (payment_received, request_received,
// request_paid, request_declined, transfer_failed), duplicate retry, email_notices=false,
// missing grant rejection, Mail reset halt (receiver_lifecycle_changed) + reconciliation,
// and verifies PalePay state is unchanged by every dispatch.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const { Client } = require(path.join(REPO, 'runtime/client.cjs'));
const { prepare } = require(path.join(REPO, 'runtime/prepare.cjs'));
const sender = require('../scripts/notice-sender.cjs');

const MAIL_REGISTRY = path.join(REPO, 'examples/registry.mail.json');
const CLOCK = require('../fixtures/clock.json').initial_time;

function routerConfig(grants) {
  return {
    schema_version: 2,
    registry: path.relative(REPO, MAIL_REGISTRY),
    publishers: [
      {
        app_id: 'palepay',
        account_id: 'palepay-ana',
        owner_person_id: 'person-ana',
        package_root: path.relative(REPO, APP),
        contribution_ref: 'contribution/contribution.json',
        allowed_recipients: grants.map((channel) => ({ app_id: 'mail', account_id: 'mail-ana', channel })),
      },
    ],
    authentication: { mode: 'trusted-stdio' },
  };
}

function emptyMailbox() {
  const dataset = JSON.parse(fs.readFileSync(path.join(REPO, 'examples/apps/mail/contribution/dataset.json'), 'utf8'));
  Object.assign(dataset, {
    dataset_id: 'palepay-mail-ana',
    description: 'Empty synthetic mailbox for Ana Morales receiving PalePay notifications.',
    expected_counts: { records: 0, assets: 0 },
  });
  const reads = ['mail.search', 'mail.get'];
  return {
    data: { account_id: 'mail-ana', owner_person_id: 'person-ana', address: 'ana.morales@pale.example', messages: [] },
    binding: {
      people: [{ person_id: 'person-ana', name: 'Ana Morales' }],
      accounts: [{ app_id: 'mail', account_id: 'mail-ana', owner_person_id: 'person-ana' }],
      objects: {},
    },
    policies: { scenario: { allow: reads, constraints: {} }, sandbox: { allow: reads, constraints: {} } },
    bundle: {
      dataset,
      catalog: {
        schema_version: 'pale.asset-catalog.v1',
        catalog_id: 'palepay-mail-ana',
        app_id: 'mail',
        dataset_ref: 'dataset.json',
        assets: [],
        extensions: [],
      },
      blobs: {},
    },
  };
}

async function run() {
  const prepared = prepare(APP);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'palepay-mail-'));
  const runId = 'palepay-mail-' + crypto.randomUUID().slice(0, 8);
  const clients = [];
  const open = async (app, role, options) => {
    const c = new Client(app, role, runId, dir, 'palepay-mail-' + (app || 'router') + '-' + role, options);
    clients.push(c);
    await c.initialize();
    return c;
  };
  const checks = [];
  const ok = (name, cond) => {
    assert.ok(cond, name);
    checks.push({ name, status: 'passed' });
  };

  try {
    // 1. Start PalePay + empty Mail mailbox for person-ana on same clock.
    const pi = await open('palepay', 'infra', { registry: prepared.registry });
    const pa = await open('palepay', 'agent', { registry: prepared.registry });
    const mi = await open('mail', 'infra', { registry: MAIL_REGISTRY });
    const ma = await open('mail', 'agent', { registry: MAIL_REGISTRY });

    const mSnap = await mi.call('env.snapshot');
    const mLoaded = await mi.call('env.load_seed', {
      ...emptyMailbox(),
      virtual_now: CLOCK,
      expected_version: mSnap.version,
      request_id: 'load-ana-mail',
    });
    ok('Mail 1.3.0 mailbox initialized for person-ana', mLoaded.status === 'ready');

    // 2. Apply all 5 notification-producing events to PalePay.
    const applyEv = async (event) => {
      const s = await pi.call('env.snapshot');
      const r = await pi.call('env.apply_event', { expected_version: s.version, event });
      assert.equal(r.status, 'committed', JSON.stringify(r));
      return r;
    };

    const openSplitReqs = (await pa.call('palepay.requests.list', { direction: 'outgoing', status: 'open', split_id: 'sp-0001' })).requests;
    const pendTr = (await pa.call('palepay.transfers.list', { status: 'pending' })).transfers[0];

    await applyEv({
      event_id: 'ev-mail-1',
      at: '2026-11-18T09:10:00-08:00',
      operation: 'palepay.payment.received',
      payload: { payment_id: 'pm-mail-1', from_profile_id: 'pr-mira', amount_cents: 4500, note: 'Gas money', audience: 'friends' },
    });
    await applyEv({
      event_id: 'ev-mail-2',
      at: '2026-11-18T09:20:00-08:00',
      operation: 'palepay.request.received',
      payload: { payment_request_id: 'rq-mail-in-1', from_profile_id: 'pr-owen-2', amount_cents: 12000, note: 'Concert tickets' },
    });
    await applyEv({
      event_id: 'ev-mail-3',
      at: '2026-11-18T09:30:00-08:00',
      operation: 'palepay.request.paid',
      payload: {
        payment_request_id: openSplitReqs[0].payment_request_id,
        payer_profile_id: openSplitReqs[0].recipient_profile_id,
        amount_cents: openSplitReqs[0].amount_cents,
        payment_id: 'pm-mail-2',
      },
    });
    await applyEv({
      event_id: 'ev-mail-4',
      at: '2026-11-18T09:40:00-08:00',
      operation: 'palepay.request.declined',
      payload: { payment_request_id: openSplitReqs[1].payment_request_id },
    });
    await applyEv({
      event_id: 'ev-mail-5',
      at: '2026-11-18T09:50:00-08:00',
      operation: 'palepay.transfer.failed',
      payload: { transfer_id: pendTr.transfer_id, reason: 'bank_rejected' },
    });
    ok('All 5 notification-producing events committed in PalePay', true);

    // 3. Dispatch through Messaging router and verify PalePay state unchanged.
    const configFile = path.join(dir, 'router.json');
    fs.writeFileSync(configFile, JSON.stringify(routerConfig(['channel.email'])));
    const router = await open(null, null, {
      commandArgs: [path.join(REPO, 'runtime/messaging/service.cjs'), '--config', configFile, '--publisher', 'palepay', '--run', runId, '--state-dir', dir],
    });
    const cursorFile = path.join(dir, 'palepay-cursor.json');
    const syncClock = async (at) => {
      const m = await mi.call('env.snapshot');
      if (Date.parse(at) > Date.parse(m.snapshot.virtual_now)) {
        const adv = await mi.call('env.advance_time', { virtual_now: at, expected_version: m.version, request_id: 'sync-' + at });
        assert.equal(adv.status, 'committed', JSON.stringify(adv));
      }
    };

    const snapBefore = await pi.call('env.snapshot');
    const pass1 = await sender.deliver({
      snapshot: snapBefore,
      publish: (args) => router.call('router.publish', args),
      cursorFile,
      syncClock,
    });
    const snapAfter = await pi.call('env.snapshot');
    ok('All 5 notifications delivered with committed receipts', pass1.delivered.length === 5 && pass1.stopped === null);
    ok('Dispatch leaves PalePay state and version unchanged',
      JSON.stringify(snapBefore.snapshot.data) === JSON.stringify(snapAfter.snapshot.data) &&
      snapBefore.version.revision === snapAfter.version.revision
    );

    // Read back all 5 unread messages in Mail via mail.search + mail.get and verify each type's title & body!
    const found = await ma.call('mail.search', {});
    ok('Mail inbox holds exactly 5 unread messages from PalePay', found.messages.length === 5 && found.messages.every((m) => m.read === false && m.folder === 'inbox'));
    const deliveredMsgs = [];
    for (const m of found.messages) {
      const full = await ma.call('mail.get', { id: m.id });
      assert.equal(full.status, 'ok');
      deliveredMsgs.push(full.message);
    }
    const findMsg = (subjectRe) => deliveredMsgs.find((m) => subjectRe.test(m.subject || ''));
    const mPay = findMsg(/paid you \$45\.00/);
    const mReqIn = findMsg(/requested \$120\.00/);
    const mReqPaid = findMsg(/paid your request for \$390\.00/);
    const mReqDec = findMsg(/declined your request for \$390\.00/);
    const mTrFail = findMsg(/Standard transfer of \$300\.00 failed/i);
    ok('payment_received email verified (title & body)', Boolean(mPay && /Gas money/.test(mPay.body)));
    ok('request_received email verified (title & body)', Boolean(mReqIn && /Concert tickets/.test(mReqIn.body)));
    ok(
      'request_paid email verified (title, share label, no nested parens)',
      Boolean(mReqPaid && /, share \d+ of 5/.test(mReqPaid.body) && !/\([^()]*\([^()]*\)[^()]*\)/.test(mReqPaid.body))
    );
    ok(
      'request_declined email verified (title, share label, no nested parens)',
      Boolean(mReqDec && /, share \d+ of 5/.test(mReqDec.body) && !/\([^()]*\([^()]*\)[^()]*\)/.test(mReqDec.body))
    );
    ok(
      'transfer_failed email verified (human reason, zero raw snake_case)',
      Boolean(mTrFail && /bank rejected/i.test(mTrFail.body) && !/bank_rejected/.test(mTrFail.body))
    );
    const deliveredTypes = snapBefore.snapshot.data.notifications
      .filter((n) => pass1.delivered.some((d) => d.notification_id === n.notification_id))
      .map((n) => n.type);

    // 4. Retry identical message returns duplicate: true and leaves 5 messages in Mail.
    const firstNotice = require('../src/notify-builder.cjs').message(
      snapBefore.snapshot.data,
      snapBefore.snapshot.data.notifications[0],
      { epoch: snapBefore.version.epoch }
    );
    const retry = await router.call('router.publish', { request_id: firstNotice.id, message: firstNotice });
    ok('Identical retry returns duplicate: true with one inbox record', retry.duplicate === true && (await ma.call('mail.search', {})).messages.length === 5);

    // 5. email_notices off -> no wire message produced, workflows still complete.
    const vNow = (await pa.call('palepay.settings.get', {})).version;
    await pa.call('palepay.settings.privacy.set', { expected_version: vNow, request_id: 'notices-off', email_notices: false });
    await applyEv({
      event_id: 'ev-mail-6-off',
      at: '2026-11-18T10:05:00-08:00',
      operation: 'palepay.payment.received',
      payload: { payment_id: 'pm-mail-6', from_profile_id: 'pr-theo', amount_cents: 1500, note: 'Silent notice', audience: 'friends' },
    });
    const passOff = await sender.deliver({
      snapshot: await pi.call('env.snapshot'),
      publish: (args) => router.call('router.publish', args),
      cursorFile,
      syncClock,
    });
    ok('email_notices=false sends nothing and leaves inbox at 5 messages', passOff.delivered.length === 0 && (await ma.call('mail.search', {})).messages.length === 5);

    // Turn email_notices back on for grant-denial and halt tests.
    const vOn = (await pa.call('palepay.settings.get', {})).version;
    await pa.call('palepay.settings.privacy.set', { expected_version: vOn, request_id: 'notices-on', email_notices: true });
    await applyEv({
      event_id: 'ev-mail-7-on',
      at: '2026-11-18T10:15:00-08:00',
      operation: 'palepay.payment.received',
      payload: { payment_id: 'pm-mail-7', from_profile_id: 'pr-priya', amount_cents: 2200, note: 'After toggle', audience: 'friends' },
    });

    // 6. Without a grant -> recipient_not_authorized, Mail unchanged, cursor stays!
    const noGrantCfg = path.join(dir, 'router-nogrant.json');
    fs.writeFileSync(noGrantCfg, JSON.stringify(routerConfig([])));
    const routerNoGrant = await open(null, null, {
      commandArgs: [path.join(REPO, 'runtime/messaging/service.cjs'), '--config', noGrantCfg, '--publisher', 'palepay', '--run', runId, '--state-dir', dir],
    });
    const cursorBeforeNoGrant = fs.readFileSync(cursorFile, 'utf8');
    const passDenied = await sender.deliver({
      snapshot: await pi.call('env.snapshot'),
      publish: (args) => routerNoGrant.call('router.publish', args),
      cursorFile,
      syncClock,
    });
    ok('Missing grant rejects delivery and leaves cursor unchanged',
      passDenied.stopped !== null &&
      passDenied.stopped.receipt.status !== 'committed' &&
      passDenied.stopped.receipt.code === 'recipient_not_authorized' &&
      fs.readFileSync(cursorFile, 'utf8') === cursorBeforeNoGrant
    );

    // 6b. Incompatible contract (missing recipient / bad payload) -> rejected before dispatch, Mail & PalePay unchanged!
    const badMsg = JSON.parse(JSON.stringify(firstNotice));
    badMsg.id = 'palepay-ana-e1-ntf-bad-contract';
    delete badMsg.data.recipient;
    const snapBeforeBad = await pi.call('env.snapshot');
    const badRes = await router.call('router.publish', { request_id: badMsg.id, message: badMsg });
    const snapAfterBad = await pi.call('env.snapshot');
    ok(
      'Incompatible contract message rejected before dispatch with Mail and PalePay unchanged',
      badRes.status !== 'committed' &&
        (await ma.call('mail.search', {})).messages.length === 5 &&
        JSON.stringify(snapAfterBad.snapshot.data) === JSON.stringify(snapBeforeBad.snapshot.data)
    );

    // 7. Reset Mail between binding and publish -> router halts with receiver_lifecycle_changed!
    const mSnapReset = await mi.call('env.snapshot');
    const mReset = await mi.call('env.reset', { expected_version: mSnapReset.version });
    ok('Mail reset advances epoch', mReset.status === 'ready');
    const cursorBeforeHalt = fs.readFileSync(cursorFile, 'utf8');
    const passHalt = await sender.deliver({
      snapshot: await pi.call('env.snapshot'),
      publish: (args) => router.call('router.publish', args),
      cursorFile,
      syncClock,
    });
    ok('Mail reset halts router with receiver_lifecycle_changed and leaves cursor unchanged',
      passHalt.stopped !== null &&
      passHalt.stopped.receipt.code === 'receiver_lifecycle_changed' &&
      fs.readFileSync(cursorFile, 'utf8') === cursorBeforeHalt
    );
    ok('Reconciliation check finds zero inbox records after Mail reset', (await ma.call('mail.search', {})).messages.length === 0);

    const report = {
      schema: 'pale.palepay-mail-integration.v1',
      app_id: 'palepay',
      app_version: require('../app.json').version,
      mail_version: require(path.join(REPO, 'examples/apps/mail/app.json')).version,
      runtime_version: require(path.join(REPO, 'runtime/package.json')).version,
      verified_at: new Date().toISOString(),
      delivered_types: deliveredTypes,
      checks,
      passed: true,
    };
    const outIdx = process.argv.indexOf('--output');
    if (outIdx !== -1 && process.argv[outIdx + 1]) {
      const target = path.resolve(process.argv[outIdx + 1]);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, JSON.stringify(report, null, 2) + '\n');
    }
    console.log(`Mail 1.3.0 integration test passed (${checks.length} checks).`);
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    fs.rmSync(dir, { recursive: true, force: true });
    prepared.cleanup();
  }
}

run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
