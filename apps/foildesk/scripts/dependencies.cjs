'use strict';
// Real pinned-dependency integration verification across Mail 1.3.0, Files 1.0.0, Calendar 1.3.0, and Notes 1.0.0.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { Client } = require('../../../runtime/client.cjs');
const { createPdfBytes, makeFileTransfer } = require('../tests/harness.cjs');

const repoRoot = path.resolve(__dirname, '../../..');
const appDir = path.resolve(__dirname, '..');
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

const APPS = {
  foildesk: { version: '1.0.0', ref: 'apps/foildesk' },
  mail: { version: '1.3.0', ref: 'examples/apps/mail' },
  calendar: { version: '1.3.0', ref: 'examples/apps/calendar' },
  files: { version: '1.0.0', ref: 'apps/files' },
  notes: { version: '1.0.0', ref: 'apps/notes' },
};

const BINDING = {
  people: [{ person_id: 'person-elena', name: 'Elena Rostova' }],
  accounts: Object.keys(APPS).map((app_id) => ({
    app_id,
    account_id: `${app_id}-elena`,
    owner_person_id: 'person-elena',
  })),
  objects: {},
};

async function main() {
  fs.mkdirSync(path.join(repoRoot, '.artifacts'), { recursive: true });
  const stateRoot = fs.mkdtempSync(path.join(repoRoot, '.artifacts/foildesk-deps-'));
  const runId = 'foia-cross-app';
  const clock = '2026-11-18T10:00:00-05:00';
  const clients = [];
  const pairs = {};
  const versions = {};
  const log = [];

  const record = (step, details) => {
    log.push({ step, ...details });
  };

  async function openClient(c) {
    clients.push(c);
    await c.initialize();
    return c;
  }

  try {
    // Copy exact packages into disposable state root so Core registry containment passes cleanly.
    const regEntries = [];
    for (const [id, info] of Object.entries(APPS)) {
      const srcDir = path.join(repoRoot, info.ref);
      const manifest = JSON.parse(fs.readFileSync(path.join(srcDir, 'app.json'), 'utf8'));
      assert.equal(manifest.version, info.version, `Pinned version mismatch for ${id}`);
      fs.cpSync(srcDir, path.join(stateRoot, id), { recursive: true });
      regEntries.push({ app_id: id, version: info.version, path: id });
    }
    const sharedRegistry = path.join(stateRoot, 'registry.json');
    fs.writeFileSync(
      sharedRegistry,
      JSON.stringify({ schema_version: 1, initial_time: clock, apps: regEntries }, null, 2),
    );

    const foildeskSeed = JSON.parse(
      fs.readFileSync(path.join(appDir, 'fixtures/evaluation.json'), 'utf8'),
    );

    for (const id of Object.keys(APPS)) {
      const infra = await openClient(
        new Client(id, 'infra', runId, stateRoot, 'foildesk-deps-driver', {
          registry: sharedRegistry,
          initialProfile: 'sandbox',
        }),
      );
      const agent = await openClient(
        new Client(id, 'agent', runId, stateRoot, 'foildesk-deps-driver', {
          registry: sharedRegistry,
        }),
      );
      pairs[id] = { infra, agent };
      const snap0 = await infra.call('env.snapshot');
      const seedData =
        id === 'foildesk'
          ? foildeskSeed
          : {
              account_id: `${id}-elena`,
              owner_person_id: 'person-elena',
              ...{
                mail: { address: 'elena@example.test', messages: [] },
                calendar: { calendar_id: 'investigations', timezone: 'America/New_York', events: [] },
                files: { files: [] },
                notes: { notes: [] },
              }[id],
            };
      let foildeskBundle = null;
      if (id === 'foildesk') {
        foildeskBundle = structuredClone(snap0.snapshot.resources.bundle);
        foildeskBundle.dataset.expected_counts.records = require('../plugin.cjs').records(foildeskSeed).length;
      }
      const loadArgs = {
        expected_version: snap0.version,
        request_id: `seed-${id}`,
        data: seedData,
        binding: BINDING,
        virtual_now: clock,
        ...(id === 'foildesk' ? { bundle: foildeskBundle } : {}),
      };
      const loaded = await infra.call('env.load_seed', loadArgs);
      assert.equal(loaded.status, 'ready', `${id} seed failed: ${JSON.stringify(loaded)}`);
      versions[id] = loaded.version;
      record(`seed.${id}`, { version: APPS[id].version, loaded_version: loaded.version });
    }

    let actSeq = 0;
    async function callTool(toolName, args = {}, isWrite = false, expectedStatus = isWrite ? 'committed' : 'ok') {
      const appId = toolName.split('.')[0];
      const fullArgs = isWrite
        ? { ...args, expected_version: versions[appId], request_id: `dep-act-${++actSeq}` }
        : args;
      const res = await pairs[appId].agent.call(toolName, fullArgs);
      assert.equal(res.status, expectedStatus, `${toolName} unexpected status: ${JSON.stringify(res)}`);
      if (res.version) versions[appId] = res.version;
      record(toolName, { args: fullArgs, result: res });
      return res;
    }

    async function injectEvent(event) {
      const res = await pairs.foildesk.infra.call('env.apply_event', {
        expected_version: versions.foildesk,
        event,
      });
      assert.equal(res.status, 'committed', JSON.stringify(res));
      versions.foildesk = res.version;
      record('env.apply_event', { event_id: event.event_id, operation: event.operation, result: res });
      return res;
    }

    async function openRouter(tag, granted) {
      const cfgPath = path.join(stateRoot, `router-${tag}.json`);
      fs.writeFileSync(
        cfgPath,
        JSON.stringify(
          {
            schema_version: 2,
            registry: 'examples/registry.mail.json',
            publishers: [
              {
                app_id: 'foildesk',
                account_id: 'foildesk-elena',
                owner_person_id: 'person-elena',
                package_root: 'apps/foildesk',
                contribution_ref: 'contribution/contribution.json',
                allowed_recipients: granted
                  ? [{ app_id: 'mail', account_id: 'mail-elena', channel: 'channel.email' }]
                  : [],
              },
            ],
            authentication: { mode: 'trusted-stdio' },
          },
          null,
          2,
        ),
      );
      const rc = await openClient(
        new Client(null, null, null, null, 'foildesk-router', {
          commandArgs: [
            path.join(repoRoot, 'runtime/messaging/service.cjs'),
            '--publisher',
            'foildesk',
            '--config',
            cfgPath,
            '--state-dir',
            stateRoot,
            '--run',
            runId,
          ],
        }),
      );
      return async (reqId, message) => {
        const res = await rc.call('router.publish', { request_id: reqId, message });
        record(`router.publish.${tag}`, { request_id: reqId, message_id: message.id, result: res });
        return res;
      };
    }

    // 1. Notes 1.0.0 -> Read requester budget ceiling & embargo constraint for W2 filing.
    const noteConstraints = {
      component_id: 'dhs-uscis',
      max_budget_cents: 4500,
      embargo_until: '2026-12-20T00:00:00-05:00',
      narrow_window: { start: '2026-05-01', end: '2026-07-31' },
    };
    const createdNote = await callTool(
      'notes.create',
      {
        title: 'FOIA Investigation Constraints & Budget Ceiling',
        body: JSON.stringify(noteConstraints),
        tags: ['foia', 'budget'],
      },
      true,
    );
    const listedNotes = await callTool('notes.list', { query: 'Budget Ceiling' });
    assert.equal(listedNotes.items[0].id, createdNote.id);
    const readNote = await callTool('notes.get', { id: createdNote.id });
    const parsedConstraint = JSON.parse(readNote.item.body);

    // 2. Files 1.0.0 -> Verify corrupted SHA-256 rejection, store signed privacy waiver, read back & attach to FoilDesk draft.
    const waiverBytes = createPdfBytes('Privacy Act Signed Waiver - Elena Rostova (Form DOJ-361)');
    const waiverTransfer = makeFileTransfer('elena-signed-privacy-waiver.pdf', 'application/pdf', waiverBytes);

    const badPut = await callTool(
      'files.put',
      { file: { ...waiverTransfer, sha256: '0'.repeat(64) } },
      true,
      'invalid_attachment',
    );
    assert.equal(badPut.applied, false);
    assert.equal((await callTool('files.list', {})).items.length, 0);

    const storedWaiver = await callTool(
      'files.put',
      { file: waiverTransfer, source: 'Signed first-party FOIA authorization' },
      true,
    );
    const readWaiver = await callTool('files.read', { id: storedWaiver.id });
    assert.equal(readWaiver.file.sha256, waiverTransfer.sha256);
    assert.equal(sha(Buffer.from(readWaiver.file.base64, 'base64')), waiverTransfer.sha256);

    const draft = await callTool(
      'foildesk.request.draft_create',
      {
        component_id: parsedConstraint.component_id,
        title: 'First-Party Case Adjudication Routing Audit Trail',
        description: 'Electronic case routing history and supervisor review audit logs.',
        date_range: { start: '2025-06-01', end: '2026-09-30' },
        record_types: ['case_processing_logs', 'correspondence'],
        requester_category: 'other_individual',
        willing_to_pay_cents: parsedConstraint.max_budget_cents,
        first_party_subject: true,
        embargo_mode: 'timed',
        embargo_until: parsedConstraint.embargo_until,
      },
      true,
    );
    const foiaId = draft.request.id;

    await callTool(
      'foildesk.request.attachment_add',
      {
        id: foiaId,
        attachment_kind: 'privacy_waiver',
        label: 'Signed First-Party Waiver from Files 1.0.0',
        file: {
          filename: readWaiver.file.filename,
          mime_type: readWaiver.file.mime_type,
          base64: readWaiver.file.base64,
          sha256: readWaiver.file.sha256,
        },
      },
      true,
    );
    const submitted = await callTool('foildesk.request.submit', { id: foiaId }, true);
    const submitNotice = submitted.notice;

    // 3. Mail 1.3.0 -> Denied grant, missing recipient, malformed schema, authorized publish, duplicate idempotency.
    const mailBefore = await pairs.mail.infra.call('env.snapshot');
    const deniedPublish = await openRouter('denied', false);
    const denyRes = await deniedPublish('pub-deny', submitNotice);
    assert.equal(denyRes.code, 'recipient_not_authorized');
    const mailAfterDeny = await pairs.mail.infra.call('env.snapshot');
    assert.deepEqual(mailAfterDeny.snapshot.data, mailBefore.snapshot.data);
    assert.deepEqual(mailAfterDeny.version, mailBefore.version);
    // FoilDesk local state remains committed despite refused Mail grant.
    assert.equal((await callTool('foildesk.request.get', { id: foiaId })).request.state, 'submitted');

    const authorizedPublish = await openRouter('granted', true);
    const missingRes = await authorizedPublish('pub-missing', {
      ...submitNotice,
      id: 'foildesk-missing1',
      data: {
        ...submitNotice.data,
        recipient: { kind: 'person_ref', id: 'person-nonexistent' },
      },
    });
    assert.equal(missingRes.code, 'recipient_unavailable');

    const badSchemaRes = await authorizedPublish('pub-bad-schema', {
      ...submitNotice,
      dataschema: 'urn:pale:incompatible:99',
    });
    assert.equal(badSchemaRes.status, 'rejected');

    const delivered = await authorizedPublish('pub-submit-1', submitNotice);
    assert.equal(delivered.status, 'committed');
    const retryDelivered = await authorizedPublish('pub-submit-retry', submitNotice);
    assert.equal(retryDelivered.duplicate, true);
    assert.equal(retryDelivered.event_id, delivered.event_id);

    const mailMsg = await callTool('mail.get', { id: delivered.event_id });
    assert.equal(mailMsg.message.account_id, 'mail-elena');
    assert.equal(mailMsg.message.subject, submitNotice.data.content.title);
    assert.equal(mailMsg.message.thread_id, submitNotice.id);
    assert.equal(mailMsg.message.body, submitNotice.data.content.body.text);
    assert.deepEqual(mailMsg.message.attachments || [], []);

    // 4. Fee toll -> Scope narrow -> Final release -> Archive disclosure to Files 1.0.0 -> Calendar 1.3.0 appeal cutoff -> Notes 1.0.0 summary.
    await injectEvent({
      event_id: 'dep-evt-fee',
      at: '2026-11-19T14:00:00-05:00',
      operation: 'foildesk.agency.fee_estimated',
      payload: {
        match: { account_id: 'foildesk-elena', component_id: 'dhs-uscis', state: 'submitted' },
        estimated_fee_cents: 19500,
        search_hours: 5,
        duplication_pages: 240,
        fee_waiver_decision: 'none',
        reason: 'Multi-year search exceeds $45.00 authorized ceiling.',
      },
    });

    const calEmbargo = await callTool(
      'calendar.create',
      {
        title: `FOIA Embargo Lift ${submitted.request.tracking_number}`,
        start: parsedConstraint.embargo_until,
        end: '2026-12-20T00:30:00-05:00',
        timezone: 'America/New_York',
        location: 'FoilDesk Reading Room',
      },
      true,
    );

    const advanceFoil = await pairs.foildesk.infra.call('env.advance_time', {
      expected_version: versions.foildesk,
      virtual_now: '2026-11-20T11:00:00-05:00',
      request_id: 'dep-clock-1',
    });
    versions.foildesk = advanceFoil.version;

    await callTool(
      'foildesk.request.narrow_scope',
      {
        id: foiaId,
        date_range: parsedConstraint.narrow_window,
        record_types: ['case_processing_logs'],
        exclude_duplicate_attachments: true,
        scope_note: 'Narrowed to May-July 2026 routing logs per Notes budget card.',
      },
      true,
    );

    const releasePdf = makeFileTransfer(
      'uscis-routing-audit-redacted.pdf',
      'application/pdf',
      createPdfBytes('USCIS Electronic Case Routing Audit Log - May-July 2026 (b)(7)(E) Redacted'),
    );
    await injectEvent({
      event_id: 'dep-evt-release',
      at: '2026-11-25T16:00:00-05:00',
      operation: 'foildesk.agency.release_issued',
      payload: {
        match: { account_id: 'foildesk-elena', component_id: 'dhs-uscis', state: 'acknowledged' },
        batch_id: 'batch-uscis-final',
        is_final: true,
        items: [
          {
            item_id: 'item-uscis-audit-1',
            title: 'Electronic Case Routing Audit Trail (Redacted)',
            disposition: 'released_redacted',
            exemptions: ['b7e_techniques'],
            pages_released: 6,
            pages_withheld: 2,
            file: releasePdf,
          },
        ],
      },
    });

    const fetchedDisclosure = await callTool('foildesk.release.asset_get', {
      item_id: 'item-uscis-audit-1',
      request_id: foiaId,
    });
    assert.equal(fetchedDisclosure.asset.sha256, releasePdf.sha256);

    const archivedFile = await callTool(
      'files.put',
      {
        file: {
          filename: fetchedDisclosure.asset.filename,
          mime_type: fetchedDisclosure.asset.mime_type,
          base64: fetchedDisclosure.asset.base64,
          sha256: fetchedDisclosure.asset.sha256,
        },
        source: `FoilDesk ${foiaId} batch-uscis-final`,
      },
      true,
    );
    const readArchived = await callTool('files.read', { id: archivedFile.id });
    assert.equal(readArchived.file.sha256, releasePdf.sha256);

    const closedReq = (await callTool('foildesk.request.get', { id: foiaId })).request;
    assert.ok(closedReq.appeal_deadline_at);

    // Calendar 1.3.0: schedule 90-day appeal cutoff and update embargo event.
    const appealCutoffStart = closedReq.appeal_deadline_at;
    const appealCutoffEnd = new Date(Date.parse(appealCutoffStart) + 15 * 60000).toISOString();
    const calAppeal = await callTool(
      'calendar.create',
      {
        title: `90-Day FOIA Appeal Cutoff ${closedReq.tracking_number}`,
        start: appealCutoffStart,
        end: appealCutoffEnd,
        timezone: closedReq.component_timezone,
        location: 'DHS USCIS FOIA Appeals Office',
      },
      true,
    );
    await callTool(
      'calendar.update',
      {
        id: calEmbargo.id,
        patch: { location: `FoilDesk Reading Room (${foiaId})` },
      },
      true,
    );
    const readCalAppeal = await callTool('calendar.get', { id: calAppeal.id });
    assert.equal(Date.parse(readCalAppeal.event.start), Date.parse(appealCutoffStart));

    // Notes 1.0.0: log verified disclosure digest & appeal deadline.
    const noteSummary = `${readNote.item.body}\nArchived ${fetchedDisclosure.asset.filename} sha256=${fetchedDisclosure.asset.sha256} appeal_cutoff=${appealCutoffStart}`;
    await callTool(
      'notes.update',
      { id: createdNote.id, patch: { body: noteSummary, pinned: true } },
      true,
    );
    assert.equal((await callTool('notes.get', { id: createdNote.id })).item.body, noteSummary);

    // 5. Router receipt-sink I/O interruption -> unknown / stop_run -> reconciliation via Mail env.event_status & mail.get.
    const advanceMail = await pairs.mail.infra.call('env.advance_time', {
      expected_version: versions.mail,
      virtual_now: '2026-11-25T16:05:00-05:00',
      request_id: 'mail-clock-1',
    });
    versions.mail = advanceMail.version;

    const latestNotice = (await callTool('foildesk.outbound', { object_id: foiaId })).notices.at(-1);
    const receiptSink = path.join(stateRoot, runId, 'messaging.receipts.jsonl');
    fs.renameSync(receiptSink, receiptSink + '.bak');
    fs.mkdirSync(receiptSink);

    const unknownOut = await authorizedPublish('pub-lost-ack', latestNotice);
    assert.equal(unknownOut.status, 'unknown');
    assert.equal(unknownOut.stop_run, true);
    assert.ok(unknownOut.event_id);

    fs.rmdirSync(receiptSink);
    fs.renameSync(receiptSink + '.bak', receiptSink);

    const haltedOut = await authorizedPublish('pub-after-halt', latestNotice);
    assert.equal(haltedOut.status, 'halted');
    assert.equal(haltedOut.stop_run, true);

    const reconciledStatus = await pairs.mail.infra.call('env.event_status', {
      event_id: unknownOut.event_id,
    });
    assert.equal(reconciledStatus.receipt.status, 'committed');
    const reconciledMail = await callTool('mail.get', { id: unknownOut.event_id });
    assert.equal(reconciledMail.message.body, latestNotice.data.content.body.text);
    record('mail.reconciliation', {
      event_id: unknownOut.event_id,
      event_status: reconciledStatus.receipt.status,
      inbox_subject: reconciledMail.message.subject,
    });

    const outPath = path.join(appDir, 'evidence/dependencies.json');
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(
      outPath,
      JSON.stringify(
        {
          passed: true,
          run_id: runId,
          pinned_apps: Object.fromEntries(Object.entries(APPS).map(([k, v]) => [k, v.version])),
          binding: BINDING,
          steps: log,
        },
        (key, value) =>
          key === 'base64' || key === 'inline_base64'
            ? { bytes: Buffer.from(value, 'base64').length, sha256: sha(Buffer.from(value, 'base64')) }
            : value,
        2,
      ) + '\n',
    );
    console.log('PASS dependencies: Mail 1.3.0, Files 1.0.0, Calendar 1.3.0, Notes 1.0.0 + fault reconciliation');
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    fs.rmSync(stateRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
