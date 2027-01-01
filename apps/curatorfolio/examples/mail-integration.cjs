'use strict';

// End-to-end Mail integration test: CuratorFolio (apps/curatorfolio) -> Messaging Router -> examples/apps/mail (1.3.0).
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const publisher = require('../src/publisher.cjs');

const repoRoot = path.resolve(__dirname, '../../..');
const { Client } = require(path.join(repoRoot, 'runtime/client.cjs'));
const { prepare } = require(path.join(repoRoot, 'runtime/prepare.cjs'));

async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-curatorfolio-mail-'));
  const prepared = prepare(path.join(repoRoot, 'apps/curatorfolio'), []);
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
              app_id: 'curatorfolio',
              account_id: 'acct-maya',
              owner_person_id: 'person-maya',
              package_root: 'apps/curatorfolio',
              contribution_ref: 'contribution/contribution.json',
              allowed_recipients: [
                { app_id: 'mail', account_id: 'mail-maya', channel: 'channel.email' },
              ],
            },
          ],
          authentication: { mode: 'trusted-stdio' },
        },
        null,
        2
      )
    );

    const cfStateDir = path.join(dir, 'cf-state');
    const mailStateDir = path.join(dir, 'mail-state');
    const cfInfra = new Client('curatorfolio', 'infra', 'cf-mail-run', cfStateDir, 'cf-infra', { registry: prepared.registry });
    const cfAgent = new Client('curatorfolio', 'agent', 'cf-mail-run', cfStateDir, 'cf-agent', { registry: prepared.registry, profile: 'sandbox' });
    const mailAgent = new Client('mail', 'agent', 'cf-mail-run', mailStateDir, 'mail-reader', { registry: path.join(repoRoot, 'examples/registry.mail.json') });
    const router = new Client(null, null, null, null, 'cf-mail-run', {
      commandArgs: [
        path.join(repoRoot, 'runtime/messaging/service.cjs'),
        '--config', routerConfigPath,
        '--publisher', 'curatorfolio',
        '--run', 'cf-mail-run',
        '--state-dir', mailStateDir,
      ],
    });
    clients.push(cfInfra, cfAgent, mailAgent, router);
    await Promise.all(clients.map((c) => c.initialize()));

    const snap0 = await cfInfra.call('env.snapshot', {});
    await cfInfra.call('env.reset', { expected_version: snap0.version, profile: 'sandbox' });

    // 1. Book timed admission ticket & deliver confirmation email to Mail
    const mem0 = await cfAgent.call('curatorfolio.membership.get', {});
    const booked = await cfAgent.call('curatorfolio.ticket.book', {
      expected_version: mem0.version,
      request_id: 'req-mail-tkt-1',
      venue: 'fifth_avenue',
      visit_date: '2026-11-14',
      arrival_window: '10:00-11:00',
      visitors: [{ category: 'ny_resident_pwyw', quantity: 1, pwyw_cents: 1500 }],
    });
    assert.equal(booked.status, 'committed');

    const delivTkt = await publisher.publishEmail({
      router,
      requestId: 'req-pub-tkt-1',
      messageId: `curatorfolio-tkt-${booked.ticket_id}`,
      at: '2026-11-08T10:15:00-05:00',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-maya' },
      sourceObject: { app_id: 'curatorfolio', account_id: 'acct-maya', object_type: 'ticket_order', object_id: booked.ticket_id },
      title: `CuratorFolio Admission Confirmed (${booked.ticket_id})`,
      text: `Your timed admission order ${booked.ticket_id} for 2026-11-14 ($15.00) is confirmed. Tickets are non-refundable and include same-day entry to Fifth Avenue and The Cloisters.`,
    });
    assert.equal(delivTkt.stage, 'delivered');
    const mailTkt = await mailAgent.call('mail.get', { id: delivTkt.receipt.event_id });
    assert.ok(mailTkt.message.body.includes(booked.ticket_id));

    // 2. Duplicate suppression on identical message retry
    const retry = await router.call('router.publish', {
      request_id: 'req-pub-tkt-retry',
      message: delivTkt.message,
    });
    assert.equal(retry.duplicate, true);
    assert.equal(retry.event_id, delivTkt.receipt.event_id);

    // 3. Request Study Room for 2026-11-24 (335537), approve dynamically via match_by, publish email
    const reqSty = await cfAgent.call('curatorfolio.study.request', {
      expected_version: booked.version,
      request_id: 'req-mail-sty-1',
      visit_date: '2026-11-24',
      time_slot: '14:00-15:30',
      object_ids: [335537, 336228],
      research_purpose: 'Inspect reed pen and engraving plates.',
    });
    assert.equal(reqSty.status, 'committed');

    const decSty = await cfInfra.call('env.apply_event', {
      expected_version: reqSty.version,
      event: {
        event_id: 'evt-mail-sty-dec-1',
        at: '2026-11-10T15:00:00-05:00',
        operation: 'curatorfolio.study.decided',
        payload: {
          match_by: { visit_date: '2026-11-24', object_id: 335537 },
          decision: 'approved',
          room_assignment: 'Drawings and Prints Study Room',
          note: 'Approved for 14:00 viewing.',
        },
      },
    });
    assert.equal(decSty.status, 'committed');

    const delivSty = await publisher.publishEmail({
      router,
      requestId: 'req-pub-sty-1',
      messageId: `curatorfolio-sty-${reqSty.appointment_id}-approved`,
      at: '2026-11-10T15:05:00-05:00',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-maya' },
      sourceObject: { app_id: 'curatorfolio', account_id: 'acct-maya', object_type: 'study_appointment', object_id: reqSty.appointment_id },
      title: `CuratorFolio Study Room Approved (${reqSty.appointment_id})`,
      text: `Your Study Room request ${reqSty.appointment_id} for Tuesday 2026-11-24 (335537, 336228) has been approved for 14:00.`,
    });
    assert.equal(delivSty.stage, 'delivered');
    const mailSty = await mailAgent.call('mail.get', { id: delivSty.receipt.event_id });
    assert.ok(mailSty.message.body.includes(reqSty.appointment_id));

    // 4. Unauthorized recipient rejection leaves CuratorFolio state intact
    const refused = await publisher.publishEmail({
      router,
      requestId: 'req-pub-ungranted',
      messageId: 'curatorfolio-ungranted-1',
      at: '2026-11-10T15:06:00-05:00',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-ungranted' },
      sourceObject: { app_id: 'curatorfolio', account_id: 'acct-maya', object_type: 'study_appointment', object_id: reqSty.appointment_id },
      title: 'Unauthorized test',
      text: 'Should be rejected by router grant.',
    });
    assert.equal(refused.stage, 'rejected');

    // 5. Unknown router outcome returns stop_run: true
    const fakeRouter = { call: async () => ({ status: 'timeout_unknown' }) };
    const unknownOut = await publisher.publishEmail({
      router: fakeRouter,
      requestId: 'req-pub-unknown',
      messageId: 'curatorfolio-unknown-1',
      at: '2026-11-10T15:07:00-05:00',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-maya' },
      sourceObject: { app_id: 'curatorfolio', account_id: 'acct-maya', object_type: 'study_appointment', object_id: reqSty.appointment_id },
      title: 'Unknown outcome test',
      text: 'Should signal stop_run=true.',
    });
    assert.equal(unknownOut.stage, 'unknown_outcome');
    assert.equal(unknownOut.stop_run, true);

    const finalSty = await cfAgent.call('curatorfolio.study.list', {});
    assert.equal(finalSty.items.find((s) => s.appointment_id === reqSty.appointment_id).status, 'approved');

    console.log(JSON.stringify({
      passed: true,
      ticket_mail_event_id: delivTkt.receipt.event_id,
      study_mail_event_id: delivSty.receipt.event_id,
      duplicate_suppressed: retry.duplicate,
      refused_status: refused.stage,
      unknown_outcome_stop_run: unknownOut.stop_run,
    }, null, 2));
    console.log('PASS: 5 CuratorFolio-to-Mail real MCP integration checks.');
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
