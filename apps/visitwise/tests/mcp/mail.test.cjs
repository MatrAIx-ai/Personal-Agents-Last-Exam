'use strict';
// Visitwise -> Mail 1.3.0: the wire contract, real delivery through Core and the Messaging Router, and the refusals.
// Run from the repository root (not part of `npm test`):
//   node --test apps/visitwise/tests/mcp/mail.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const repo = path.resolve(__dirname, '..', '..', '..', '..');
const appDir = path.join(repo, 'apps', 'visitwise'), mailDir = path.join(repo, 'examples', 'apps', 'mail');
const {compile} = require(path.join(repo, 'runtime', 'contracts', 'schema-validator.cjs'));
const {load: loadRegistry} = require(path.join(repo, 'runtime', 'core', 'registry.cjs'));
const contracts = require(path.join(repo, 'runtime', 'messaging', 'src', 'contracts.cjs'));
const plugin = require('../../plugin.cjs');
const demo = require('../../examples/deliver-to-mail.cjs');

const fixture = require('../../fixtures/minimal.json');
const binding = require('../../fixtures/binding.json');
const ctx = {app_id: 'visitwise', role: 'agent', virtual_now: fixture.virtual_now, binding};

test('contract: every outbound message validates against Mail 1.3.0 and the runtime notification schema', () => {
  const mailWire = compile(JSON.parse(fs.readFileSync(path.join(mailDir, 'schemas/router-message.schema.json'), 'utf8')), path.join(mailDir, 'schemas'));
  const notification = compile(JSON.parse(fs.readFileSync(path.join(repo, 'runtime/contracts/schemas/notification.schema.json'), 'utf8')),
    path.join(repo, 'runtime/contracts/schemas'));
  // Every kind of notice: the fixture's, those the example events write, and a password reset.
  let changed = structuredClone(fixture), at = ctx;
  for (const e of require('../../examples/events.json')) { at = {...ctx, virtual_now: e.at}; changed = plugin.applyEvent({...at, role: 'infra'}, changed, structuredClone(e)); }
  changed = plugin.handleTool(at, changed, 'visitwise.session.request_password_reset', {email: fixture.account.email}).data;
  assert.deepEqual([...new Set(changed.notices.map(n => n.kind))].sort(), [...require('../../tools/build-tools.cjs').NOTICE_KINDS].sort());
  for (const n of changed.notices) {
    const {message} = plugin.handleTool(at, changed, 'visitwise.notices.outbound', {notice_id: n.id}).result;
    assert.ok(mailWire(message), n.id + ' matches examples/apps/mail/schemas/router-message.schema.json');
    assert.ok(notification(message), n.id + ' matches runtime/contracts/schemas/notification.schema.json');
    const broken = structuredClone(message);
    broken.data.recipient = {kind: 'email', id: 'someone@example.com'};
    assert.equal(mailWire(broken), false, 'the validator is not vacuous');
  }
  // The package's copy is byte-for-byte Mail's (the Router compares canonical digests).
  assert.equal(fs.readFileSync(path.join(appDir, 'schemas/router-message.schema.json'), 'utf8'),
    fs.readFileSync(path.join(mailDir, 'schemas/router-message.schema.json'), 'utf8'));
  const publisher = contracts.load({packageRoot: appDir, contributionRef: 'contribution/contribution.json', appId: 'visitwise'});
  const receiver = contracts.load({packageRoot: mailDir, contributionRef: 'contribution/contribution.json', appId: 'mail'});
  const out = publisher.publishes.find(e => e.channel === 'channel.email'), into = receiver.receives.find(e => e.channel === 'channel.email');
  assert.deepEqual([out.schema_id, out.event_type, out.payload_schema_id, out.hash], [into.schema_id, into.event_type, into.payload_schema_id, into.hash]);
  assert.equal(publisher.summary.direction, 'publish-only');
});

test('core: Visitwise needs Mail 1.3.0 in the registry (absent or another version is refused)', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visitwise-backend-registry-'));
  try {
    for (const [ref, from] of [['visitwise', appDir], ['mail', mailDir]]) fs.cpSync(from, path.join(dir, ref), {recursive: true});
    const write = (name, apps) => { fs.writeFileSync(path.join(dir, name), JSON.stringify({schema_version: 1, initial_time: fixture.virtual_now, apps})); return path.join(dir, name); };
    const version = require('../../app.json').version;
    const both = write('both.json', [{app_id: 'visitwise', version, path: 'visitwise'}, {app_id: 'mail', version: '1.3.0', path: 'mail'}]);
    assert.deepEqual([...loadRegistry(both).apps.keys()], ['visitwise', 'mail']);
    assert.throws(() => loadRegistry(write('alone.json', [{app_id: 'visitwise', version, path: 'visitwise'}])), /Missing \/ incompatible App dependency/);
    assert.throws(() => loadRegistry(write('v1.json', [{app_id: 'visitwise', version: '1.0.0', path: 'visitwise'}, {app_id: 'mail', version: '1.3.0', path: 'mail'}])),
      /pinned version mismatch/, 'a registry pinning Visitwise 1.0.0 is refused');
    const manifest = path.join(dir, 'visitwise/app.json'), app = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    app.dependencies = [{app_id: 'mail', version: '1.2.0'}];
    fs.writeFileSync(manifest, JSON.stringify(app));
    assert.throws(() => loadRegistry(both), /Missing \/ incompatible App dependency/, 'Mail 1.3.0 does not satisfy a 1.2.0 pin');
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

test('mail: a booking for Mia is delivered once to the guardian\'s mailbox; retries are deduplicated', async () => {
  const t = await demo.run({kind: 'allowed'});
  assert.equal(t.local_commit.appointment_status, 'booked');
  assert.equal(t.delivery, 'delivered');
  assert.equal(t.receipt.status, 'committed');
  assert.deepEqual(t.receipt.target, {app_id: 'mail', account_id: 'mail-patient-001'});
  assert.equal(t.receipt.cloud_event.id, t.correlation.cloud_event_id);
  assert.equal(t.receipt.cloud_event.source, 'urn:pale:app:visitwise:account:acct-patient-001');
  assert.match(t.receipt.event_id, /^router-[0-9a-f]{32}$/);
  assert.deepEqual(t.message.recipient, {kind: 'person_ref', id: 'person-patient-001'});
  // Recipient confirmation: the Mail record as Mail's Agent reads it.
  const r = t.recipient_confirmation;
  assert.equal(r.id, t.receipt.event_id);
  assert.equal(r.account_id, 'mail-patient-001');
  assert.deepEqual(r.to, ['mail-patient-001@pale.example']);
  assert.equal(r.from, 'visitwise@pale.example');
  assert.equal(r.subject, t.message.title);
  assert.deepEqual([r.folder, r.read, r.body_matches_notice, r.thread_id], ['inbox', false, true, t.correlation.cloud_event_id]);
  assert.deepEqual(r.version, t.receipt.version, 'the Mail version that committed the record');
  assert.equal(t.after.mail_messages, 1);
  assert.equal(t.after.mail_version.revision, t.initial.mail_version.revision + 1);
  // Retries: same request, same CloudEvent under a new request, and changed content under the same request.
  assert.equal(t.attempts.same_request.duplicate, true);
  assert.equal(t.attempts.same_request.event_id, t.receipt.event_id);
  assert.equal(t.attempts.same_event_new_request.duplicate, true);
  assert.equal(t.attempts.changed_same_request.code, 'idempotency_conflict');
  // Delivery is not a Visitwise write.
  assert.equal(t.after.visitwise_unchanged_by_delivery, true);
});

test('mail: a plan drop delivers one plan_changed notice to the guardian\'s mailbox, without the visit reason', async () => {
  const t = await demo.run({kind: 'plan_changed'});
  const event = require('../../examples/events.json').find(e => e.operation === 'visitwise.provider.plan_dropped');
  assert.equal(t.initial.visitwise_seed, 'fixtures/minimal.json');
  assert.deepEqual([t.local_commit.event_id, t.local_commit.event_status, t.local_commit.payload], [event.event_id, 'committed', event.payload]);
  assert.deepEqual([t.local_commit.appointment_status, t.local_commit.out_of_network_after_change, t.local_commit.notice_kind], ['booked', true, 'plan_changed']);
  assert.ok(t.local_commit.start.slice(0, 10) >= event.payload.effective_from, 'the flagged visit is on or after the change');
  assert.equal(t.delivery, 'delivered');
  assert.deepEqual(t.receipt.target, {app_id: 'mail', account_id: 'mail-patient-001'});
  assert.deepEqual([t.message.recipient, t.message.deep_link.object_id], [{kind: 'person_ref', id: 'person-patient-001'}, t.local_commit.appointment_id]);
  // Infra brought Mail's clock to the event time, so Mail receives the notice when Visitwise wrote it.
  const r = t.recipient_confirmation;
  assert.equal(t.initial.mail_clock_advanced.virtual_now, event.at);
  assert.deepEqual([r.id, r.folder, r.read, r.subject, r.received_at, r.body_matches_notice], [t.receipt.event_id, 'inbox', false, t.message.title, event.at, true]);
  assert.equal(r.subject, 'Plan change for an upcoming visit');
  assert.match(t.message.body, /^.+ is no longer listed on Visitwise for your plan, .+, from /, 'the notice says what is listed here and quotes no office');
  assert.deepEqual([t.privacy.in_message, t.privacy.in_mail_copy], [[], []], 'no visit reason or intake answer leaves Visitwise');
  assert.ok(t.privacy.checked_strings >= 2);
  assert.deepEqual([t.after.mail_messages, t.after.mail_search_total], [1, 1]);
  assert.deepEqual([t.attempts.same_request.duplicate, t.attempts.same_event_new_request.duplicate, t.attempts.changed_same_request.code],
    [true, true, 'idempotency_conflict']);
  assert.equal(t.after.visitwise_unchanged_by_delivery, true);
});

for (const [kind, code] of [['no_grant', 'recipient_not_authorized'], ['mail_absent', 'recipient_unavailable'], ['incompatible_contract', 'incompatible_contract']]) {
  test('mail: ' + kind + ' is refused with ' + code + '; Mail is unchanged and the booking stands', async () => {
    const t = await demo.run({kind});
    assert.equal(t.delivery, 'not_delivered');
    assert.deepEqual([t.receipt.status, t.receipt.code], ['rejected', code]);
    assert.equal(t.recipient_confirmation, null);
    assert.deepEqual(t.after.mail_version, t.initial.mail_version);
    assert.equal(t.after.mail_messages, 0);
    assert.equal(t.local_commit.appointment_status, 'booked');
    assert.equal(t.after.visitwise_unchanged_by_delivery, true);
  });
}

test('mail: a lost receiver acknowledgement is reported as unknown and halts the run', {skip: process.platform !== 'linux' && 'needs pgrep -P'}, async () => {
  const t = await demo.run({kind: 'unknown_ack'});
  assert.equal(t.router.receiver_process_killed, true);
  assert.equal(t.delivery, 'unknown', 'neither delivered nor refused');
  assert.deepEqual([t.receipt.status, t.receipt.code, t.receipt.stop_run], ['unknown', 'receiver_unconfirmed', true]);
  assert.deepEqual([t.attempts.after_halt.status, t.attempts.after_halt.code], ['halted', 'run_halted'], 'the Router stops the run');
  assert.equal(t.after.mail_messages, 0, 'here the receiver never stored it; the Router cannot know that');
  assert.equal(t.local_commit.appointment_status, 'booked');
});
