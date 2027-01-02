'use strict';
// Porchlight notices delivered to the pinned Mail App through the Messaging router, on the public runtime.
// The workflow (examples/mail-workflow/run.cjs) asserts every step while it runs; this file runs it once and
// checks the outcome of each case again from the returned report. Slow: it starts about 45 MCP processes.
// Skipped when this package stands alone. Run: npm run test:mail
const test = require('node:test');
const assert = require('node:assert/strict');
const {run, runtime} = require('../examples/mail-workflow/run.cjs');

const options = {skip: runtime ? false : 'public runtime not found next to this package'};
const TYPES = ['change_decided', 'substitute_offered', 'visit_changed', 'plan_change_decided', 'document_shared', 'message_received', 'authorization_changed',
  'care_note_shared', 'dispute_decided'];

test('Porchlight notices reach Mail through router.publish', options, async t => {
  const report = await run();
  const observed = id => report.cases.find(c => c.case === id).observed;
  assert.deepEqual(report.cases.map(c => c.case), ['1-delivered', '2-rejected-grant', '3-unknown-recipient', '4-duplicate-publish', '5-mail-not-enabled',
    '6a-unknown-after-commit', '6b-unknown-before-commit', '6c-unknown-audit-failure', '7-porchlight-reset']);
  assert.deepEqual([report.versions.porchlight, report.versions.mail, report.versions.mail_registry_pin, report.versions.core_api], ['1.0.0', '1.3.0', '1.3.0', '1.2.0']);
  assert.equal(report.versions.porchlight_wire_schema_sha256, report.versions.mail_wire_schema_sha256);

  await t.test('1 delivered: all nine notice types are in Mail under the receipt\'s event ID', () => {
    const o = observed('1-delivered');
    assert.deepEqual(o.deliveries.map(d => d.notice_type), TYPES);
    for (const d of o.deliveries) {
      assert.equal(d.receipt.status, 'committed');
      assert.equal(d.mail_record.id, d.receipt.event_id);
      assert.equal(d.mail_record.thread_id, d.notice_id);
      assert.equal(d.mail_record.account_id, 'mail-mei');
      assert.equal(d.mail_record.from, 'porchlight@pale.example');
      assert.equal(d.mail_record.subject, d.wire_message.data.content.title);
      assert.equal(d.mail_record.body, d.wire_message.data.content.body.text);
      assert.equal(d.mail_event_status.status, 'committed');
      assert.equal(Date.parse(d.mail_record.received_at), Date.parse(d.clock_synchronized_to));
    }
    assert.deepEqual(o.deliveries.map(d => d.source_object.object_type), ['change_request', 'offer', 'visit', 'plan_change', 'document', 'message', 'authorization', 'note', 'dispute']);
    assert.equal(new Set(o.deliveries.map(d => d.receipt.event_id)).size, 9);
    assert.equal(o.inbox_ids.length, 10);
    // The Mail clock started on 2026-11-15 and was advanced to Porchlight's clock before the first publish.
    assert.equal(o.clock_sync[0].mail_advanced, true);
    assert.equal(o.agent_tools_include_router, false);
  });
  await t.test('2 rejected grant: rejection, Mail unchanged, Porchlight state stands', () => {
    const o = observed('2-rejected-grant');
    assert.deepEqual([o.receipt.status, o.receipt.code, o.receipt.stop_run], ['rejected', 'recipient_not_authorized', undefined]);
    assert.deepEqual(o.mail_messages_after, o.mail_messages_before);
    assert.equal(o.porchlight_change.status, 'approved');
  });
  await t.test('3 unknown recipient: rejected before delivery, Mail unchanged', () => {
    const o = observed('3-unknown-recipient');
    assert.deepEqual([o.receipt.status, o.receipt.code, o.receipt.event_id], ['rejected', 'recipient_unavailable', undefined]);
    assert.deepEqual(o.mail_messages_after, o.mail_messages_before);
    assert.equal(o.porchlight_change.status, 'approved');
  });
  await t.test('4 duplicate publish: first receipt, one Mail record, byte-stable wire message', () => {
    const o = observed('4-duplicate-publish');
    assert.equal(o.wire_sha256_later_read, o.wire_sha256_first_read);
    for (const retry of [o.retry_same_request_id, o.retry_new_request_id]) {
      assert.deepEqual([retry.duplicate, retry.event_id, retry.committed_at], [true, o.first_receipt.event_id, o.first_receipt.committed_at]);
    }
    assert.deepEqual(o.mail_records_for_notice, [o.first_receipt.event_id]);
    assert.equal(o.changed_content.code, 'idempotency_conflict');
  });
  await t.test('5 Mail not enabled: nine notices recorded, none published', () => {
    const o = observed('5-mail-not-enabled');
    assert.deepEqual(o.notices_recorded.map(n => [n.notice_type, n.published]), TYPES.map(type => [type, false]));
    assert.ok(o.run_state_files.every(name => name.startsWith('porchlight.')));
  });
  await t.test('6 unknown result: run stopped; inspection of Mail decides what happened', () => {
    const lost = observed('6a-unknown-after-commit'), unreachable = observed('6b-unknown-before-commit'), audit = observed('6c-unknown-audit-failure');
    for (const o of [lost, unreachable, audit]) assert.deepEqual([o.receipt.status, o.receipt.stop_run], ['unknown', true]);
    // After a Mail commit: the receiver's event status is committed and the record is in the inbox.
    for (const o of [lost, audit]) {
      assert.equal(o.inspection.receiver_event_status.status, 'committed');
      assert.equal(o.inspection.receiver_event_status.event_id, o.receipt.event_id);
      assert.deepEqual(o.inspection.mail_records_for_notice.map(m => [m.id, m.thread_id]), [[o.receipt.event_id, o.notice_id]]);
      assert.equal(o.inspection.receiver_committed, true);
    }
    assert.equal(lost.mail_messages_after.length, lost.mail_messages_before.length + 1);
    assert.deepEqual([lost.later_publish.status, lost.later_publish.code, lost.capabilities_halted], ['halted', 'run_halted', true]);
    assert.equal(audit.receipt.code, 'receipt_audit_failed');
    // Before any delivery: same status and code, nothing in Mail.
    assert.equal(unreachable.receipt.code, lost.receipt.code);
    assert.deepEqual([unreachable.inspection.receiver_committed, unreachable.inspection.mail_records_for_notice], [false, []]);
    // No event ID exists, so env.event_status was not queried, and Mail's receipts hold no event.
    assert.deepEqual([unreachable.receipt.event_id, unreachable.inspection.event_status_queried, unreachable.mail_event_receipts_after], [undefined, false, []]);
    assert.equal(unreachable.later_publish.status, 'halted');
  });
  await t.test('7 Porchlight-only reset: Mail untouched, same notice ID and wire message, republish is a duplicate', () => {
    const o = observed('7-porchlight-reset');
    assert.deepEqual([o.porchlight_reset.status, o.porchlight_reset.reset_scope], ['ready', 'porchlight']);
    assert.equal(o.porchlight_reset.version_after.epoch, o.porchlight_reset.version_before.epoch + 1);
    assert.equal(o.porchlight_reset.notices_after, o.porchlight_reset.notices_before - 1);
    assert.equal(o.porchlight_reset.change_after_reset.status, 'pending');
    assert.deepEqual(o.mail_after_porchlight_reset.version_after, o.mail_after_porchlight_reset.version_before);
    assert.equal(o.mail_after_porchlight_reset.mail_get.id, o.first.receipt.event_id);
    assert.equal(o.mail_after_porchlight_reset.mail_get.thread_id, o.notice_id);
    assert.deepEqual([o.repeated.notice_id, o.repeated.wire_sha256, o.repeated.wire_bytes], [o.notice_id, o.first.wire_sha256, o.first.wire_bytes]);
    assert.deepEqual([o.first.receipt.status, o.first.receipt.duplicate], ['committed', undefined]);
    assert.deepEqual([o.repeated.receipt.status, o.repeated.receipt.duplicate, o.repeated.receipt.event_id, o.repeated.receipt.committed_at],
      ['committed', true, o.first.receipt.event_id, o.first.receipt.committed_at]);
    assert.deepEqual(o.mail_at_end.records_for_notice, [o.first.receipt.event_id]);
    assert.deepEqual(o.mail_at_end.inbox_ids, ['welcome', o.first.receipt.event_id]);
  });
});
