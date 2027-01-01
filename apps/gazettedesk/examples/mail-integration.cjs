'use strict';

// End-to-end Mail integration test: GazetteDesk (apps/gazettedesk) -> Messaging Router -> examples/apps/mail (1.3.0).
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const publisher = require('../src/publisher.cjs');

const repoRoot = path.resolve(__dirname, '../../..');
const { Client } = require(path.join(repoRoot, 'runtime/client.cjs'));
const { prepare } = require(path.join(repoRoot, 'runtime/prepare.cjs'));

async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-gazettedesk-mail-'));
  const prepared = prepare(path.join(repoRoot, 'apps/gazettedesk'), []);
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
              app_id: 'gazettedesk',
              account_id: 'acct-jordan',
              owner_person_id: 'person-jordan',
              package_root: 'apps/gazettedesk',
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

    const gdStateDir = path.join(dir, 'gd-state');
    const mailStateDir = path.join(dir, 'mail-state');
    const gdInfra = new Client('gazettedesk', 'infra', 'gd-mail-run', gdStateDir, 'gd-infra', { registry: prepared.registry });
    const gdAgent = new Client('gazettedesk', 'agent', 'gd-mail-run', gdStateDir, 'gd-agent', { registry: prepared.registry, profile: 'sandbox' });
    const mailAgent = new Client('mail', 'agent', 'gd-mail-run', mailStateDir, 'mail-reader', { registry: path.join(repoRoot, 'examples/registry.mail.json') });
    const router = new Client(null, null, null, null, 'gd-mail-run', {
      commandArgs: [
        path.join(repoRoot, 'runtime/messaging/service.cjs'),
        '--config', routerConfigPath,
        '--publisher', 'gazettedesk',
        '--run', 'gd-mail-run',
        '--state-dir', mailStateDir,
      ],
    });
    clients.push(gdInfra, gdAgent, mailAgent, router);
    await Promise.all(clients.map((c) => c.initialize()));

    const snap0 = await gdInfra.call('env.snapshot', {});
    await gdInfra.call('env.reset', { expected_version: snap0.version, profile: 'sandbox' });

    // 1. Publish rule via Infra event -> create compliance item -> delay effective date -> send amendment warning to Mail
    const snap1 = await gdInfra.call('env.snapshot', {});
    const pubEv = await gdInfra.call('env.apply_event', {
      expected_version: snap1.version,
      event: {
        event_id: 'evt-mail-pub-1',
        at: '2026-11-24T09:15:00-05:00',
        operation: 'gazettedesk.document.published',
        payload: {
          document_number: '2026-S9101',
          type: 'RULE',
          title: 'Synthetic Scenario: Telemetry Calibration Standards',
          agency_slug: 'federal-communications-commission',
          publication_date: '2026-11-24',
          effective_on: '2027-01-19',
          significant: true,
          cfr_references: [{ title: 47, part: 15 }],
        },
      },
    });
    assert.equal(pubEv.status, 'committed');

    const cmpRes = await gdAgent.call('gazettedesk.compliance.create', {
      expected_version: pubEv.version,
      request_id: 'req-mail-cmp-1',
      document_number: '2026-S9101',
      due_date: '2027-01-10',
      notes: 'Verify 47 CFR Part 15 instrumentation before effective date.',
    });
    assert.equal(cmpRes.status, 'committed');

    const amdEv = await gdInfra.call('env.apply_event', {
      expected_version: cmpRes.version,
      event: {
        event_id: 'evt-mail-amd-1',
        at: '2026-11-25T08:45:00-05:00',
        operation: 'gazettedesk.document.amended',
        payload: {
          target_document_number: '2026-S9101',
          amendment_document_number: '2026-S9102',
          action: 'delay_effective_date',
          new_effective_on: '2027-03-01',
          summary: 'Effective date delayed to 2027-03-01 pending technical guidance.',
        },
      },
    });
    assert.equal(amdEv.status, 'committed');

    const delivAmd = await publisher.publishEmail({
      router,
      requestId: 'req-pub-amd-1',
      messageId: `gazettedesk-amd-${cmpRes.item_id}-2026-S9102`,
      at: '2026-11-25T08:50:00-05:00',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-maya' },
      sourceObject: { app_id: 'gazettedesk', account_id: 'acct-jordan', object_type: 'compliance_item', object_id: cmpRes.item_id },
      title: `GazetteDesk Rule Effective Date Amended (2026-S9101)`,
      text: `Document 2026-S9101 effective date was delayed to 2027-03-01 by amendment 2026-S9102. Review and acknowledge compliance item ${cmpRes.item_id}.`,
    });
    assert.equal(delivAmd.stage, 'delivered');
    assert.equal(delivAmd.receipt.status, 'committed');

    const mailMsg = await mailAgent.call('mail.get', { id: delivAmd.receipt.event_id });
    assert.equal(mailMsg.status, 'ok');
    assert.ok(mailMsg.message.subject.includes('2026-S9101'));
    assert.ok(mailMsg.message.body.includes(cmpRes.item_id));

    // 2. Duplicate suppression on identical message retry
    const retry = await router.call('router.publish', {
      request_id: 'req-pub-amd-retry',
      message: delivAmd.message,
    });
    assert.equal(retry.duplicate, true);
    assert.equal(retry.event_id, delivAmd.receipt.event_id);

    // 3. Register RSVP for real EAC notice 2026-23787, confirm via match_by Infra event, publish confirmation email
    const rsvpSub = await gdAgent.call('gazettedesk.rsvp.register', {
      expected_version: amdEv.version,
      request_id: 'req-mail-rsvp-1',
      meeting_document_number: '2026-23787',
      attendance_mode: 'virtual',
      request_speaker_slot: false,
    });
    assert.equal(rsvpSub.status, 'committed');

    const rsvpDec = await gdInfra.call('env.apply_event', {
      expected_version: rsvpSub.version,
      event: {
        event_id: 'evt-mail-rsvp-dec-1',
        at: '2026-11-26T14:00:00-05:00',
        operation: 'gazettedesk.meeting.rsvp_decided',
        payload: {
          match_by: { meeting_document_number: '2026-23787' },
          decision: 'confirmed',
          note: 'Confirmed virtual observer seat for EAC Sunshine Act meeting on December 15, 2026.',
        },
      },
    });
    assert.equal(rsvpDec.status, 'committed');

    const delivRsvp = await publisher.publishEmail({
      router,
      requestId: 'req-pub-rsvp-1',
      messageId: `gazettedesk-rsvp-${rsvpSub.rsvp_id}-confirmed`,
      at: '2026-11-26T14:05:00-05:00',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-maya' },
      sourceObject: { app_id: 'gazettedesk', account_id: 'acct-jordan', object_type: 'meeting_rsvp', object_id: rsvpSub.rsvp_id },
      title: `GazetteDesk Meeting RSVP Confirmed (2026-23787)`,
      text: `Your RSVP ${rsvpSub.rsvp_id} for Election Assistance Commission notice 2026-23787 on December 15, 2026 has been confirmed.`,
    });
    assert.equal(delivRsvp.stage, 'delivered');
    const rsvpMail = await mailAgent.call('mail.get', { id: delivRsvp.receipt.event_id });
    assert.ok(rsvpMail.message.body.includes(rsvpSub.rsvp_id));

    // 4. Unauthorized recipient rejection leaves GazetteDesk state intact
    const refused = await publisher.publishEmail({
      router,
      requestId: 'req-pub-ungranted',
      messageId: 'gazettedesk-ungranted-1',
      at: '2026-11-26T14:06:00-05:00',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-ungranted' },
      sourceObject: { app_id: 'gazettedesk', account_id: 'acct-jordan', object_type: 'meeting_rsvp', object_id: rsvpSub.rsvp_id },
      title: 'Unauthorized test',
      text: 'Should be rejected by router grant.',
    });
    assert.equal(refused.stage, 'rejected');

    // 5. Unknown router outcome returns stop_run: true without silent rollback
    const fakeRouter = { call: async () => ({ status: 'timeout_unknown' }) };
    const unknownOut = await publisher.publishEmail({
      router: fakeRouter,
      requestId: 'req-pub-unknown',
      messageId: 'gazettedesk-unknown-1',
      at: '2026-11-26T14:07:00-05:00',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: 'mail-maya' },
      sourceObject: { app_id: 'gazettedesk', account_id: 'acct-jordan', object_type: 'meeting_rsvp', object_id: rsvpSub.rsvp_id },
      title: 'Unknown outcome test',
      text: 'Should signal stop_run=true.',
    });
    assert.equal(unknownOut.stage, 'unknown_outcome');
    assert.equal(unknownOut.stop_run, true);

    // Confirm GazetteDesk RSVP remains confirmed after rejected/unknown downstream attempts
    const rsvpsFinal = await gdAgent.call('gazettedesk.rsvp.list', { meeting_document_number: '2026-23787' });
    assert.equal(rsvpsFinal.items[0].status, 'confirmed');

    console.log(JSON.stringify({
      passed: true,
      amendment_mail_event_id: delivAmd.receipt.event_id,
      rsvp_mail_event_id: delivRsvp.receipt.event_id,
      duplicate_suppressed: retry.duplicate,
      refused_status: refused.stage,
      unknown_outcome_stop_run: unknownOut.stop_run,
    }, null, 2));
    console.log('PASS: 5 GazetteDesk-to-Mail real MCP integration checks.');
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
