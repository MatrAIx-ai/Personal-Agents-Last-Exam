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

function routerConfig(grants, accountId = 'palepay-ana') {
  return {
    schema_version: 2,
    registry: path.relative(REPO, MAIL_REGISTRY),
    publishers: [
      {
        app_id: 'palepay',
        account_id: accountId,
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

    // 6b. Malformed envelope (missing recipient) routed through sender.deliver -> rejected with exact
    // invalid_arguments, leaving cursorFile bytes, all 5 Mail inbox records, and PalePay state & version unchanged!
    const snapshotInbox = async () => {
      const list = (await ma.call('mail.search', {})).messages;
      const full = [];
      for (const m of list) {
        const res = await ma.call('mail.get', { id: m.id });
        assert.equal(res.status, 'ok');
        full.push(res.message);
      }
      return full;
    };
    const cursorBeforeBad = fs.readFileSync(cursorFile, 'utf8');
    const snapBeforeBad = await pi.call('env.snapshot');
    const inboxBeforeBad = await snapshotInbox();
    const passBad = await sender.deliver({
      snapshot: snapBeforeBad,
      publish: (args) => {
        const malformed = JSON.parse(JSON.stringify(args.message));
        delete malformed.data.recipient;
        return router.call('router.publish', { request_id: args.request_id, message: malformed });
      },
      cursorFile,
      syncClock,
    });
    const snapAfterBad = await pi.call('env.snapshot');
    const inboxAfterBad = await snapshotInbox();
    ok(
      'Malformed message via sender.deliver rejected with invalid_arguments and cursor, Mail inbox & PalePay state/version unchanged',
      passBad.stopped !== null &&
        passBad.stopped.receipt.status === 'rejected' &&
        passBad.stopped.receipt.code === 'invalid_arguments' &&
        fs.readFileSync(cursorFile, 'utf8') === cursorBeforeBad &&
        inboxAfterBad.length === 5 &&
        JSON.stringify(inboxAfterBad) === JSON.stringify(inboxBeforeBad) &&
        JSON.stringify(snapAfterBad.version) === JSON.stringify(snapBeforeBad.version) &&
        JSON.stringify(snapAfterBad.snapshot.data) === JSON.stringify(snapBeforeBad.snapshot.data)
    );

    // 6c. Round 48/49 P1 #3: Real incompatible_contract rejection — publisher-valid PalePay notice sent through a
    // router whose publisher contract hash diverges from Mail 1.3.0's receiver-owned wire schema (with explicit
    // grant enabled). Must reject with exact code 'incompatible_contract' and leave cursor, all 5 Mail inbox records,
    // and PalePay business data AND version {epoch, revision} completely unchanged!
    const incompatCfgFile = path.join(dir, 'router-incompat.json');
    const incompatCfg = routerConfig(['channel.email']);
    incompatCfg.publishers[0].package_root = path.relative(REPO, path.join(APP, 'tests/fixtures/incompatible-publisher'));
    incompatCfg.publishers[0].contribution_ref = 'contribution.json';
    fs.writeFileSync(incompatCfgFile, JSON.stringify(incompatCfg, null, 2));
    const routerIncompat = await open(null, null, {
      commandArgs: [
        path.join(REPO, 'runtime/messaging/service.cjs'),
        '--config',
        incompatCfgFile,
        '--publisher',
        'palepay',
        '--run',
        runId,
        '--state-dir',
        dir,
      ],
    });
    const cursorBeforeIncompat = fs.readFileSync(cursorFile, 'utf8');
    const snapBeforeIncompat = await pi.call('env.snapshot');
    const inboxBeforeIncompat = await snapshotInbox();
    const passIncompat = await sender.deliver({
      snapshot: snapBeforeIncompat,
      publish: (args) => routerIncompat.call('router.publish', args),
      cursorFile,
      syncClock,
    });
    const snapAfterIncompat = await pi.call('env.snapshot');
    const inboxAfterIncompat = await snapshotInbox();
    ok(
      'Drifted receiver/publisher wire schema rejects valid notice with exact incompatible_contract and leaves cursor, all 5 Mail records, and PalePay state/version unchanged',
      passIncompat.stopped !== null &&
        passIncompat.stopped.receipt.status === 'rejected' &&
        passIncompat.stopped.receipt.code === 'incompatible_contract' &&
        fs.readFileSync(cursorFile, 'utf8') === cursorBeforeIncompat &&
        inboxAfterIncompat.length === 5 &&
        JSON.stringify(inboxAfterIncompat) === JSON.stringify(inboxBeforeIncompat) &&
        JSON.stringify(snapAfterIncompat.version) === JSON.stringify(snapBeforeIncompat.version) &&
        JSON.stringify(snapAfterIncompat.snapshot.data) === JSON.stringify(snapBeforeIncompat.snapshot.data)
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

    // 8. Round 47 P1 #1 & #2: End-to-end Router + Mail 1.3.0 delivery for a 150-char account_id (bounded <= 100
    // chars to fit Mail's thread_id storage cap) AND a colon-containing account_id ('personal:ana', percent-encoded
    // in CloudEvents source URI while retaining raw source_object.account_id).
    const testSpecialAccountDelivery = async (label, accountId, runSuffix, expectedSource) => {
      const subRun = `palepay-mail-${runSuffix}`;
      const subStateDir = path.join(dir, `state-${runSuffix}`);
      const subRouterDir = path.join(dir, `router-${runSuffix}`);
      fs.mkdirSync(subStateDir, { recursive: true, mode: 0o700 });
      fs.mkdirSync(subRouterDir, { recursive: true, mode: 0o700 });
      const subCfgPath = path.join(dir, `router-${runSuffix}.json`);
      fs.writeFileSync(subCfgPath, JSON.stringify(routerConfig(['channel.email'], accountId), null, 2));

      const spi = new Client('palepay', 'infra', subRun, subStateDir, 'pp-infra-' + runSuffix, { registry: prepared.registry });
      const smi = new Client('mail', 'infra', subRun, subStateDir, 'mail-infra-' + runSuffix, { registry: MAIL_REGISTRY });
      const sma = new Client('mail', 'agent', subRun, subStateDir, 'mail-agent-' + runSuffix, { registry: MAIL_REGISTRY });
      clients.push(spi, smi, sma);
      await spi.initialize();
      await smi.initialize();
      await sma.initialize();

      const baseSnap = await spi.call('env.snapshot');
      const customData = JSON.parse(JSON.stringify(require('../fixtures/minimal.json')));
      customData.account_id = accountId;
      const customBinding = JSON.parse(JSON.stringify(baseSnap.snapshot.binding));
      customBinding.accounts = [{ app_id: 'palepay', account_id: accountId, owner_person_id: customData.owner_person_id }];
      const loadedPP = await spi.call('env.load_seed', {
        expected_version: baseSnap.version,
        request_id: `load-pp-${runSuffix}`,
        data: customData,
        binding: customBinding,
        policies: baseSnap.snapshot.policies,
        bundle: baseSnap.snapshot.resources.bundle,
        virtual_now: CLOCK,
      });
      assert.equal(loadedPP.status, 'ready');

      const mInitSnap = await smi.call('env.snapshot');
      const mSeed = emptyMailbox();
      const loadedMail = await smi.call('env.load_seed', {
        expected_version: mInitSnap.version,
        request_id: `load-mail-${runSuffix}`,
        data: mSeed.data,
        binding: mSeed.binding,
        policies: mSeed.policies,
        bundle: mSeed.bundle,
        virtual_now: CLOCK,
      });
      assert.equal(loadedMail.status, 'ready');

      const evAt = '2026-11-18T09:05:00-08:00';
      const evRes = await spi.call('env.apply_event', {
        expected_version: loadedPP.version,
        event: {
          event_id: `ev-${runSuffix}-1`,
          at: evAt,
          operation: 'palepay.payment.received',
          payload: {
            payment_id: `pm-${runSuffix}-1`,
            from_profile_id: 'pr-mira',
            amount_cents: 2500,
            note: `Router + Mail delivery check (${label})`,
            audience: 'private',
          },
        },
      });
      assert.equal(evRes.status, 'committed');

      const subRouter = new Client(null, null, subRun, subStateDir, 'router-' + runSuffix, {
        commandArgs: [
          path.join(REPO, 'runtime/messaging/service.cjs'),
          '--config',
          subCfgPath,
          '--publisher',
          'palepay',
          '--run',
          subRun,
          '--state-dir',
          subStateDir,
        ],
      });
      clients.push(subRouter);
      await subRouter.initialize();

      const subCursorFile = path.join(dir, `cursor-${runSuffix}.json`);
      const subSyncClock = async (at) => {
        const s = await smi.call('env.snapshot');
        if (Date.parse(at) > Date.parse(s.snapshot.virtual_now)) {
          const adv = await smi.call('env.advance_time', {
            virtual_now: at,
            expected_version: s.version,
            request_id: `sync-${runSuffix}-${at}`,
          });
          assert.equal(adv.status, 'committed', JSON.stringify(adv));
        }
      };
      const passSub = await sender.deliver({
        snapshot: await spi.call('env.snapshot'),
        publish: (args) => subRouter.call('router.publish', args),
        cursorFile: subCursorFile,
        syncClock: subSyncClock,
      });
      const inbox = (await sma.call('mail.search', {})).messages;
      const deliveredEv = passSub.delivered[passSub.delivered.length - 1];
      const msgDetail = inbox.length > 0 ? (await sma.call('mail.get', { id: inbox[inbox.length - 1].id })).message : null;
      ok(
        `Real Router + Mail 1.3.0 commits and reads back notice for ${label}`,
        passSub.stopped === null &&
          passSub.delivered.length >= 1 &&
          deliveredEv.event_id.length <= 100 &&
          deliveredEv.receipt.status === 'committed' &&
          deliveredEv.receipt.cloud_event.source === expectedSource &&
          inbox.length >= 1 &&
          msgDetail !== null &&
          msgDetail.thread_id === deliveredEv.event_id
      );
    };
    await testSpecialAccountDelivery(
      '150-char account_id',
      'a'.repeat(150),
      'long150',
      'urn:pale:app:palepay:account:' + 'a'.repeat(150)
    );
    await testSpecialAccountDelivery(
      'colon account_id (personal:ana)',
      'personal:ana',
      'colon',
      'urn:pale:app:palepay:account:personal%3Aana'
    );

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
