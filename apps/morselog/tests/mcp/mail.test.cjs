'use strict';
// Morselog -> Mail 1.3.0: the wire contract, the pinned dependency, and real delivery through Core and the Messaging
// Router, with every refusal. Run from the repository root (not part of `npm test`):
//   node --test apps/morselog/tests/mcp/mail.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const repo = path.resolve(__dirname, '..', '..', '..', '..');
const appDir = path.join(repo, 'apps', 'morselog'), mailDir = path.join(repo, 'examples', 'apps', 'mail');
const {compile} = require(path.join(repo, 'runtime', 'contracts', 'schema-validator.cjs'));
const {prepare} = require(path.join(repo, 'runtime', 'prepare.cjs'));
const contracts = require(path.join(repo, 'runtime', 'messaging', 'src', 'contracts.cjs'));
const {fixture} = require('../harness.cjs');
const demo = require('../../examples/deliver-to-mail.cjs');

const ANA = 'person-dietitian-rivera';
const PRIVATE = /weight|glucose|exercise|note|kg\b/i;       // never part of the share in the example

test('contract: every kind of notice is a valid Mail 1.3.0 message, from an unchanged copy of its schema', () => {
  const file = path.join(mailDir, 'schemas/router-message.schema.json'), wire = compile(JSON.parse(fs.readFileSync(file, 'utf8')), path.dirname(file));
  const f = fixture(), call = (name, args) => f.call('morselog.' + name, args);
  call('shares.invite', {person_id: ANA, role: 'dietitian', scopes: ['diary', 'biometrics'], biometric_kinds: ['blood_pressure'], from: '2026-10-01', expires_on: '2027-01-31'});
  f.event({event_id: 'evt-1', at: f.ctx.virtual_now, operation: 'morselog.share.accepted', payload: {grant_id: 'share-0001'}});
  f.event({event_id: 'evt-2', at: f.ctx.virtual_now, operation: 'morselog.proposal.received', payload: {proposal_id: 'prop-0001', grant_id: 'share-0001', nutrient: 'fiber',
    minimum: {value: 32, unit: 'g'}, maximum: null, effective_from: '2026-11-23', note: ''}});
  call('shares.update_scope', {grant_id: 'share-0001', scopes: ['diary']});
  call('shares.revoke', {grant_id: 'share-0001'});
  const {messages} = call('notices.outbound');
  assert.deepEqual(messages.map(m => m.kind), ['share.invited', 'proposal.received', 'share.scope_changed', 'share.revoked']);
  for (const {message, notice_id} of messages) {
    assert.ok(wire(message), notice_id);
    assert.equal(wire({...message, data: {...message.data, recipient: {kind: 'email', id: 'x@example.com'}}}), false, 'the validator is not vacuous');
  }
  assert.equal(fs.readFileSync(path.join(appDir, 'schemas/router-message.schema.json'), 'utf8'), fs.readFileSync(file, 'utf8'));
  const load = (packageRoot, appId) => contracts.load({packageRoot, contributionRef: 'contribution/contribution.json', appId}), sender = load(appDir, 'morselog');
  const out = sender.publishes[0], into = load(mailDir, 'mail').receives.find(e => e.channel === 'channel.email');
  assert.deepEqual([out.channel, out.schema_id, out.event_type, out.payload_schema_id, out.hash], [into.channel, into.schema_id, into.event_type, into.payload_schema_id, into.hash]);
  assert.equal(sender.summary.direction, 'publish-only');
});

test('dependency: Morselog does not start without Mail 1.3.0', () => {
  assert.throws(() => prepare(appDir), /Missing \/ incompatible App dependency/);
  const prepared = prepare(appDir, [mailDir]);
  prepared.cleanup();
});

test('mail: an invitation, a changed scope and the end of access each reach the professional once; retries are duplicates', async () => {
  const t = await demo.run({kind: 'share'});
  assert.deepEqual(t.deliveries.map(d => [d.change, d.delivery, d.morselog_unchanged]), ['share.invited', 'share.scope_changed', 'share.revoked'].map(k => [k, 'delivered', true]));
  for (const {receipt, message, recipient_record: r} of t.deliveries) {
    assert.deepEqual([receipt.target, receipt.cloud_event.id], [{app_id: 'mail', account_id: 'mail-dietitian-rivera'}, message.id]);
    assert.deepEqual([r.id, r.account_id, r.to, r.from, r.folder, r.read, r.same_text], [receipt.event_id, 'mail-dietitian-rivera', ['mail-dietitian-rivera@pale.example'], 'morselog@pale.example', 'inbox', false, true]);
    assert.deepEqual(r.version, receipt.version, 'the Mail version that committed it');
    assert.equal(Date.parse(r.received_at), Date.parse(message.time), 'received at the time Morselog wrote it');
    assert.doesNotMatch(JSON.stringify(message.data.content), PRIVATE);
  }
  const {same_request, same_event_new_request, changed_same_request} = t.attempts, first = t.deliveries[0].receipt.event_id;
  assert.deepEqual([same_request.duplicate, same_request.event_id, same_event_new_request.duplicate, same_event_new_request.event_id], [true, first, true, first]);
  assert.equal(changed_same_request.code, 'idempotency_conflict');
  assert.deepEqual([t.after.share.status, t.after.notices, t.after.mail_messages], ['revoked', 3, 3], 'her acceptance wrote no notice');
});

test('mail: a proposed target change reaches the account owner once', async () => {
  const t = await demo.run({kind: 'proposal'}), [d] = t.deliveries;
  assert.deepEqual([d.change, d.delivery, d.recipient_record.account_id, d.recipient_record.same_text, t.after.mail_messages], ['proposal.received', 'delivered', 'mail-maya', true, 1]);
  assert.deepEqual(d.message.data.source_object, {app_id: 'morselog', account_id: 'acct-maya', object_type: 'proposal', object_id: 'prop-0001'});
  assert.doesNotMatch(d.message.data.content.body.text, /next visit/, 'the professional\'s note stays in Morselog');
});

for (const [kind, code] of [['no_grant', 'recipient_not_authorized'], ['mail_absent', 'recipient_unavailable'], ['incompatible_contract', 'incompatible_contract']]) {
  test('mail: ' + kind + ' is refused with ' + code + '; Mail is unchanged and the invitation stands', async () => {
    const t = await demo.run({kind}), [d] = t.deliveries;
    assert.deepEqual([d.delivery, d.receipt.status, d.receipt.code, d.recipient_record], ['not_delivered', 'rejected', code, null]);
    assert.deepEqual([t.after.mail, t.after.mail_messages], [t.initial.mail, 0]);
    assert.deepEqual([t.after.share.status, t.after.notices, d.morselog_unchanged], ['invited', 1, true]);
  });
}

test('mail: a lost acknowledgement is reported as unknown and halts the run', {skip: process.platform !== 'linux' && 'needs pgrep -P'}, async () => {
  const t = await demo.run({kind: 'unknown_ack'}), [d] = t.deliveries;
  assert.deepEqual([d.delivery, d.receipt.status, d.receipt.code, d.receipt.stop_run], ['unknown', 'unknown', 'receiver_unconfirmed', true]);
  assert.deepEqual([t.attempts.after_halt.status, t.attempts.after_halt.code], ['halted', 'run_halted']);
  assert.equal(t.after.mail_messages, 0, 'read back from Mail: here it never stored the message, which the Router cannot know');
  assert.deepEqual([t.after.share.status, t.after.notices], ['invited', 1]);
});
