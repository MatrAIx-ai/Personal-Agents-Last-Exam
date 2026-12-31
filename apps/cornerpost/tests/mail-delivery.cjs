#!/usr/bin/env node
'use strict';
// Real Cornerpost -> Mail 1.3.0 integration test through Messaging router over real MCP.
// Verifies:
// 1. All 3 notification types (owner_reply, question_answered, report_resolved) reach Ana's Mail
//    account as unread messages and are read back with mail.search and mail.get.
// 2. Identical retry returns duplicate:true and leaves 1 message in Mail.
// 3. Missing grant is rejected before dispatch and leaves Mail unchanged.
// 4. Mail reset between binding and publish halts the router with receiver_lifecycle_changed,
//    cursor stays in place, and reconciliation finds no inbox record for that event.
// 5. email_notices: false creates no wire message and sends nothing.
// 6. Cornerpost version and data are completely unchanged before and after dispatch.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const { Client } = require(path.join(REPO, 'runtime/client.cjs'));
const { prepare } = require(path.join(REPO, 'runtime/prepare.cjs'));
const notices = require('../src/notify-builder.cjs');
const sender = require('../scripts/notice-sender.cjs');

const MAIL_REGISTRY = path.join(REPO, 'examples/registry.mail.json');
const CLOCK = require('../fixtures/clock.json').initial_time;

function routerConfig(grants) {
  return {
    schema_version: 2,
    registry: path.relative(REPO, MAIL_REGISTRY),
    publishers: [
      {
        app_id: 'cornerpost',
        account_id: 'cornerpost-ana',
        owner_person_id: 'person-ana',
        package_root: path.relative(REPO, APP),
        contribution_ref: 'contribution/contribution.json',
        allowed_recipients: grants.map((channel) => ({ app_id: 'mail', account_id: 'mail-ana', channel })),
      },
    ],
    authentication: { mode: 'trusted-stdio' },
  };
}

function mailboxSeed() {
  const dataset = JSON.parse(fs.readFileSync(path.join(REPO, 'examples/apps/mail/contribution/dataset.json'), 'utf8'));
  Object.assign(dataset, {
    dataset_id: 'cornerpost-mail-ana',
    description: 'Empty synthetic mailbox for Ana Morales receiving Cornerpost notifications.',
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
      catalog: { schema_version: 'pale.asset-catalog.v1', catalog_id: 'cornerpost-mail-ana', app_id: 'mail', dataset_ref: 'dataset.json', assets: [], extensions: [] },
      blobs: {},
    },
  };
}

async function run() {
  const prepared = prepare(APP);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cornerpost-mail-'));
  const runId = 'cp-mail-' + crypto.randomUUID().slice(0, 8);
  const clients = [];
  const open = async (app, role, options) => {
    const c = new Client(app, role, runId, dir, 'cp-mail-' + (app || 'router') + '-' + role, options);
    clients.push(c);
    await c.initialize();
    return c;
  };
  const steps = [];

  try {
    // 1. Start Cornerpost & empty Mail mailbox for person-ana on same clock
    const ci = await open('cornerpost', 'infra', { registry: prepared.registry });
    const ca = await open('cornerpost', 'agent', { registry: prepared.registry });
    const mi = await open('mail', 'infra', { registry: MAIL_REGISTRY });
    const ma = await open('mail', 'agent', { registry: MAIL_REGISTRY });

    const cSnap0 = await ci.call('env.snapshot');
    assert.equal((await ci.call('env.load_seed', {
      expected_version: cSnap0.version, request_id: 'cp-init', virtual_now: CLOCK,
      data: cSnap0.snapshot.data, binding: cSnap0.snapshot.binding, policies: cSnap0.snapshot.policies, bundle: cSnap0.snapshot.resources.bundle,
    })).status, 'ready');

    const mSnap0 = await mi.call('env.snapshot');
    assert.equal((await mi.call('env.load_seed', { ...mailboxSeed(), virtual_now: CLOCK, expected_version: mSnap0.version, request_id: 'mail-init' })).status, 'ready');
    steps.push('Initialized Cornerpost and Mail 1.3.0 for person-ana at ' + CLOCK);

    // 2. Apply all 3 notification-generating events in Cornerpost
    const apply = async (event) => {
      const s = await ci.call('env.snapshot');
      const r = await ci.call('env.apply_event', { expected_version: s.version, event });
      assert.equal(r.status, 'committed', JSON.stringify(r));
      return r;
    };
    await apply({
      event_id: 'ev-m-1', at: '2027-01-05T10:00:00-08:00', operation: 'cornerpost.owner.replied',
      payload: { review_id: 'rv-ana-01', reply_id: 'or-mail-1', text: 'Thank you Ana for choosing Pacific Crest!' },
    });
    await apply({
      event_id: 'ev-m-2', at: '2027-01-06T11:15:00-08:00', operation: 'cornerpost.question.answered',
      payload: { question_id: 'qn-01', answer_id: 'an-mail-1', author: { kind: 'owner' }, text: 'Yes, written binding quotes include fuel.' },
    });
    await apply({
      event_id: 'ev-m-3', at: '2027-01-07T09:30:00-08:00', operation: 'cornerpost.report.resolved',
      payload: { report_id: 'rp-01', outcome: 'removed', resolution_note: 'Confirmed policy violation.' },
    });
    steps.push('Applied owner.replied, question.answered, and report.resolved events in Cornerpost');

    // 3. Publish through Messaging router with channel.email grant
    const cfgPath = path.join(dir, 'router.json');
    fs.writeFileSync(cfgPath, JSON.stringify(routerConfig(['channel.email'])));
    const router = await open(null, null, {
      commandArgs: [path.join(REPO, 'runtime/messaging/service.cjs'), '--config', cfgPath, '--publisher', 'cornerpost', '--run', runId, '--state-dir', dir],
    });
    const cursorFile = path.join(dir, 'cursor.json');
    const syncClock = async (at) => {
      const m = await mi.call('env.snapshot');
      if (Date.parse(at) > Date.parse(m.snapshot.virtual_now)) {
        assert.equal((await mi.call('env.advance_time', { virtual_now: at, expected_version: m.version, request_id: 'sync-' + at })).status, 'committed');
      }
    };

    const beforeDispatch = await ci.call('env.snapshot');
    const pass1 = await sender.deliver({ snapshot: beforeDispatch, publish: (a) => router.call('router.publish', a), cursorFile, syncClock });
    assert.equal(pass1.stopped, null, JSON.stringify(pass1.stopped));
    assert.equal(pass1.delivered.length, 3);

    const afterDispatch = await ci.call('env.snapshot');
    assert.deepEqual(afterDispatch.version, beforeDispatch.version, 'Dispatch must leave Cornerpost version unchanged');
    assert.deepEqual(afterDispatch.snapshot.data, beforeDispatch.snapshot.data, 'Dispatch must leave Cornerpost state unchanged');

    // Verify all 3 messages in Mail via mail.search and mail.get
    const searchAll = await ma.call('mail.search', {});
    assert.equal(searchAll.status, 'ok');
    assert.equal(searchAll.messages.length, 3);
    for (const d of pass1.delivered) {
      const got = await ma.call('mail.get', { id: d.receipt.event_id });
      assert.equal(got.status, 'ok');
      assert.equal(got.message.read, false);
    }
    steps.push('All 3 notification types delivered to Mail as unread messages and verified via mail.search + mail.get');

    // 4. Identical retry returns duplicate:true and keeps Mail at 3 messages
    const firstMsg = notices.messages(beforeDispatch.snapshot.data, { epoch: beforeDispatch.version.epoch })[0].message;
    const retry = await router.call('router.publish', { request_id: firstMsg.id, message: firstMsg });
    assert.equal(retry.status, 'committed');
    assert.equal(retry.duplicate, true);
    assert.equal((await ma.call('mail.search', {})).messages.length, 3);
    steps.push('Identical retry returned duplicate:true with no duplicate inbox record');

    // 5. Missing grant rejected before dispatch (separate router on SAME runId with empty grants)
    const noGrantCfg = path.join(dir, 'router-nogrant.json');
    fs.writeFileSync(noGrantCfg, JSON.stringify(routerConfig([])));
    const routerNoGrant = await open(null, null, {
      commandArgs: [path.join(REPO, 'runtime/messaging/service.cjs'), '--config', noGrantCfg, '--publisher', 'cornerpost', '--run', runId, '--state-dir', dir],
    });
    const denied = await routerNoGrant.call('router.publish', { request_id: 'ng-1', message: { ...firstMsg, id: 'cornerpost-ana-e1-ntf-ng' } });
    assert.equal(denied.status, 'rejected', JSON.stringify(denied));
    assert.equal(denied.code, 'recipient_not_authorized', JSON.stringify(denied));
    assert.equal((await ma.call('mail.search', {})).messages.length, 3);
    steps.push('Missing grant rejected as recipient_not_authorized with Mail unchanged');

    // 6. Mail reset between binding and publish halts router with receiver_lifecycle_changed
    const mSnapBeforeReset = await mi.call('env.snapshot');
    assert.equal((await mi.call('env.reset', { expected_version: mSnapBeforeReset.version })).status, 'ready');
    // Ask a new user question & answer it to generate a 4th notice
    const vAgent = (await ca.call('cornerpost.lists.list', {})).version;
    const qNew = await ca.call('cornerpost.questions.ask', { place_id: 'pl-02', text: 'Do you offer terminal dropoff?', request_id: 'q-after-reset', expected_version: vAgent });
    assert.equal(qNew.status, 'committed');
    await apply({
      event_id: 'ev-m-4', at: '2027-01-08T10:00:00-08:00', operation: 'cornerpost.question.answered',
      payload: { question_id: qNew.question.question_id, answer_id: 'an-mail-2', author: { kind: 'owner' }, text: 'Yes, Bayview terminal dropoff is available.' },
    });
    const snapBeforeHalt = await ci.call('env.snapshot');
    const passHalt = await sender.deliver({ snapshot: snapBeforeHalt, publish: (a) => router.call('router.publish', a), cursorFile, syncClock });
    assert.ok(passHalt.stopped, 'Expected halted delivery after Mail reset');
    assert.equal(passHalt.stopped.receipt.status, 'rejected', JSON.stringify(passHalt.stopped));
    assert.equal(passHalt.stopped.receipt.code, 'receiver_lifecycle_changed', JSON.stringify(passHalt.stopped));
    assert.equal(passHalt.stopped.receipt.stop_run, true, JSON.stringify(passHalt.stopped));
    assert.equal(passHalt.cursor, 'ntf-3', 'Cursor stays on last committed notice');
    // Reconcile against Mail inbox -> no record for the halted notice
    const inboxAfterReset = await ma.call('mail.search', {});
    assert.equal(inboxAfterReset.messages.length, 0);
    steps.push('Mail reset halted router with receiver_lifecycle_changed; cursor stayed at ntf-3; reconciliation confirmed 0 inbox records');

    // 7. email_notices: false produces zero wire messages
    const offData = structuredClone(snapBeforeHalt.snapshot.data);
    offData.notifications.forEach((n) => { n.email_notices = false; });
    assert.equal(notices.messages(offData, { epoch: 1 }).length, 0);
    steps.push('email_notices:false produces 0 wire messages');

    const report = { passed: true, run_id: runId, delivered_types: ['owner_reply', 'question_answered', 'report_resolved'], steps };
    const outIdx = process.argv.indexOf('--output');
    if (outIdx !== -1 && process.argv[outIdx + 1]) {
      const outPath = path.resolve(process.argv[outIdx + 1]);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify(report, null, 2) + '\n');
    }
    console.log(JSON.stringify(report, null, 2));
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
