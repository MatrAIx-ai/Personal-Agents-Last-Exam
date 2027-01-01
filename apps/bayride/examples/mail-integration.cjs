'use strict';

// End-to-end Mail integration test: BayRide (apps/bayride) -> Messaging Router -> examples/apps/mail (1.3.0).
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const publisher = require('../src/publisher.cjs');

const repoRoot = path.resolve(__dirname, '../../..');
const { Client } = require(path.join(repoRoot, 'runtime/client.cjs'));
const { prepare } = require(path.join(repoRoot, 'runtime/prepare.cjs'));

async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-bayride-mail-'));
  const prepared = prepare(path.join(repoRoot, 'apps/bayride'), []);
  const clients = [];
  try {
    const routerConfigPath = path.join(dir, 'router-config.json');
    fs.writeFileSync(
      routerConfigPath,
      JSON.stringify(
        {
          schema_version: 2,
          registry: 'examples/registry.mail.json',
          publishers: [
            {
              app_id: 'bayride',
              account_id: 'acct-alex',
              owner_person_id: 'person-alex',
              package_root: 'apps/bayride',
              contribution_ref: 'contribution/contribution.json',
              allowed_recipients: [
                {
                  app_id: 'mail',
                  account_id: 'mail-maya',
                  channel: 'channel.email',
                },
              ],
            },
          ],
          authentication: { mode: 'trusted-stdio' },
        },
        null,
        2
      )
    );

    const brStateDir = path.join(dir, 'br-state');
    const mailStateDir = path.join(dir, 'mail-state');
    const brInfra = new Client('bayride', 'infra', 'br-mail-run', brStateDir, 'br-infra', { registry: prepared.registry });
    const brAgent = new Client('bayride', 'agent', 'br-mail-run', brStateDir, 'br-agent', { registry: prepared.registry, profile: 'sandbox' });
    const mailAgent = new Client('mail', 'agent', 'br-mail-run', mailStateDir, 'mail-reader', { registry: path.join(repoRoot, 'examples/registry.mail.json') });
    const router = new Client(null, null, null, null, 'br-mail-run', {
      commandArgs: [
        path.join(repoRoot, 'runtime/messaging/service.cjs'),
        '--config', routerConfigPath,
        '--publisher', 'bayride',
        '--run', 'br-mail-run',
        '--state-dir', mailStateDir,
      ],
    });
    clients.push(brInfra, brAgent, mailAgent, router);
    await Promise.all(clients.map((c) => c.initialize()));

    const snap0 = await brInfra.call('env.snapshot', {});
    await brInfra.call('env.reset', { expected_version: snap0.version, profile: 'sandbox' });

    // 1. Schedule December 2026 pass & publish Mail confirmation
    const cards0 = await brAgent.call('bayride.card.list', {});
    const sched = await brAgent.call('bayride.pass.schedule', {
      expected_version: cards0.version,
      request_id: 'req-mail-pass-1',
      card_id: 'card-charlie-main',
      pass_type: 'monthly_linkpass',
      valid_month: '2026-12',
      auto_pay: true,
    });
    assert.equal(sched.status, 'committed');

    const delivPass = await publisher.publishEmail({
      router,
      requestId: 'req-pub-pass-1',
      messageId: `bayride-pass-${sched.pass_id}-scheduled`,
      at: '2026-11-18T08:05:00-05:00',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-maya' },
      sourceObject: { app_id: 'bayride', account_id: 'acct-alex', object_type: 'pass_order', object_id: sched.pass_id },
      title: `BayRide Auto-Pay Pass Scheduled (${sched.pass_id})`,
      text: `Your December 2026 Monthly LinkPass ($90.00) is scheduled via Auto-pay on card card-charlie-main.`,
    });
    assert.equal(delivPass.stage, 'delivered');
    assert.equal(delivPass.receipt.status, 'committed');

    const mailMsg = await mailAgent.call('mail.get', { id: delivPass.receipt.event_id });
    assert.equal(mailMsg.status, 'ok');
    assert.ok(mailMsg.message.subject.includes(sched.pass_id));
    assert.ok(mailMsg.message.body.includes('$90.00'));

    // 2. Duplicate suppression on identical message retry
    const retry = await router.call('router.publish', {
      request_id: 'req-pub-pass-retry',
      message: delivPass.message,
    });
    assert.equal(retry.duplicate, true);
    assert.equal(retry.event_id, delivPass.receipt.event_id);

    // 3. Submit claim, decide via Infra event, publish decision email
    const claimSub = await brAgent.call('bayride.claim.submit', {
      expected_version: sched.version,
      request_id: 'req-mail-claim-1',
      trip_id: 'trp-0900',
      charge_date: '2026-11-16',
      route_id: 'Red',
      stop_id: 'place-pktrm',
      amount_cents: 240,
      reason: 'gate_double_charge',
      notes: 'Double charged at Park Street gate.',
    });
    assert.equal(claimSub.status, 'committed');

    const decided = await brInfra.call('env.apply_event', {
      expected_version: claimSub.version,
      event: {
        event_id: 'evt-mail-claim-dec-1',
        at: '2026-11-19T14:00:00-05:00',
        operation: 'bayride.claim.decided',
        payload: {
          match_by: { trip_id: 'trp-0900' },
          decision: 'approved',
          refund_cents: 240,
          note: 'Approved gate double-charge refund.',
        },
      },
    });
    assert.equal(decided.status, 'committed');

    const delivClaim = await publisher.publishEmail({
      router,
      requestId: 'req-pub-claim-1',
      messageId: `bayride-claim-${claimSub.claim_id}-approved`,
      at: '2026-11-19T14:05:00-05:00',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-maya' },
      sourceObject: { app_id: 'bayride', account_id: 'acct-alex', object_type: 'fare_claim', object_id: claimSub.claim_id },
      title: `BayRide Fare Claim Approved (${claimSub.claim_id})`,
      text: `Your fare claim ${claimSub.claim_id} for $2.40 (trip trp-0900) was approved and credited to your active transit card.`,
    });
    assert.equal(delivClaim.stage, 'delivered');
    const claimMail = await mailAgent.call('mail.get', { id: delivClaim.receipt.event_id });
    assert.ok(claimMail.message.body.includes(claimSub.claim_id));

    // 4. Unauthorized recipient rejection leaves BayRide state intact
    const refused = await publisher.publishEmail({
      router,
      requestId: 'req-pub-ungranted',
      messageId: 'bayride-ungranted-1',
      at: '2026-11-19T14:06:00-05:00',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-ungranted' },
      sourceObject: { app_id: 'bayride', account_id: 'acct-alex', object_type: 'fare_claim', object_id: claimSub.claim_id },
      title: 'Unauthorized test',
      text: 'Should be rejected by router grant.',
    });
    assert.equal(refused.stage, 'rejected');

    // 5. Unknown router outcome returns stop_run: true without silent rollback
    const fakeRouter = { call: async () => ({ status: 'timeout_unknown' }) };
    const unknownOut = await publisher.publishEmail({
      router: fakeRouter,
      requestId: 'req-pub-unknown',
      messageId: 'bayride-unknown-1',
      at: '2026-11-19T14:07:00-05:00',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-maya' },
      sourceObject: { app_id: 'bayride', account_id: 'acct-alex', object_type: 'fare_claim', object_id: claimSub.claim_id },
      title: 'Unknown outcome test',
      text: 'Should signal stop_run=true.',
    });
    assert.equal(unknownOut.stage, 'unknown_outcome');
    assert.equal(unknownOut.stop_run, true);

    // Confirm BayRide claim remains approved after rejected/unknown downstream attempts
    const claimsFinal = await brAgent.call('bayride.claim.list', { trip_id: 'trp-0900' });
    assert.equal(claimsFinal.items[0].status, 'approved');

    console.log(JSON.stringify({
      passed: true,
      pass_mail_event_id: delivPass.receipt.event_id,
      claim_mail_event_id: delivClaim.receipt.event_id,
      duplicate_suppressed: retry.duplicate,
      refused_status: refused.stage,
      unknown_outcome_stop_run: unknownOut.stop_run,
    }, null, 2));
    console.log('PASS: 5 BayRide-to-Mail real MCP integration checks.');
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    prepared.cleanup();
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
