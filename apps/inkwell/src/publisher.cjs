'use strict';
// App-owned outbound adapter, run by Infra after an Inkwell commit. It reads
// new notices through env.snapshot on the Infra connection and sends each one
// marked `email` to Mail through Messaging's router.publish. Inkwell's tools
// and event handlers never call the router.
//
// The Inkwell commit and the Mail commit are separate. This is not an outbox:
// a rejected or unconfirmed delivery never rolls the Inkwell write back, and
// the adapter never reports a delivery it has no committed receipt for.
const cloudEvents = require('./message-envelope.cjs');

// One notice has one wire identity for the life of the source state. The epoch
// is part of it because env.reset starts notice IDs again: a retry in the same
// life repeats the identity, and a notice written after a reset gets a new one
// even when its local ID and time repeat.
const messageId = (epoch, notice) => 'inkwell-' + epoch + '-' + notice.notification_id;

// Built only from the stored notice, so a retry sends the same bytes.
function wireMessage(snapshot, notice) {
  if (!Number.isSafeInteger(snapshot.epoch) || snapshot.epoch < 1) throw new Error('Publishing needs the source epoch from the Inkwell snapshot');
  const data = snapshot.data;
  if (!data.notifications.some(n => n.notification_id === notice.notification_id)) throw new Error('Only a notice stored in this snapshot can be published');
  return cloudEvents.create({
    id: messageId(snapshot.epoch, notice),
    app: 'inkwell',
    account: data.account_id,
    type: 'org.pale.mail.notification.v1',
    dataschema: 'urn:pale:email-payload:1',
    time: notice.at,
    subject: notice.envelope_id,
    data: {
      channel: 'channel.email',
      recipient: { kind: 'person_ref', id: data.owner_person_id },
      source_object: { app_id: 'inkwell', account_id: data.account_id, object_type: 'envelope', object_id: notice.envelope_id },
      content: { title: notice.title, body: { format: 'text/plain', text: notice.body }, asset_ids: [] },
      extensions: []
    }
  });
}

const validEpoch = epoch => Number.isSafeInteger(epoch) && epoch >= 1;

// Sends the notices that follow `cursor`, oldest first, and stops at the first
// one that is not committed. Infra keeps the returned cursor and passes it to
// the next call. A null cursor, or one from an earlier epoch, starts at the
// first notice of the current state; so does a cursor of this epoch with no
// `last` (null or left out). Seeded history carries `email: false`.
//
// A retry of one delivery keeps its message: when a call stops with
// `unknown_outcome`, Infra may call `router.publish` again with the returned
// `message`, under the same or another request ID. The router answers a repeat of
// the same CloudEvent `id` and content as a duplicate, and the same `id` with
// other content as `idempotency_conflict`.
async function publishPending({ infra, router, cursor = null }) {
  const read = await infra.call('env.snapshot');
  if (read.status !== 'ok') return { stopped: true, reason: 'source_read', result: read, sent: [], cursor };
  const snapshot = read.snapshot, notices = snapshot.data.notifications;
  // Checked on every read, whether or not a notice is to be sent, so a cursor never carries a bad epoch.
  if (!validEpoch(snapshot.epoch)) return { stopped: true, reason: 'source_read', result: read, sent: [], cursor };
  const sameLife = cursor !== null && cursor !== undefined && cursor.epoch === snapshot.epoch;
  const last = sameLife && cursor.last !== undefined ? cursor.last : null;
  let start = 0;
  if (last !== null) {
    start = notices.findIndex(n => n.notification_id === last) + 1;
    if (start === 0) return { stopped: true, reason: 'cursor_not_in_source', sent: [], cursor };
  }
  let next = { epoch: snapshot.epoch, last };
  const sent = [];
  for (const notice of notices.slice(start)) {
    if (notice.email) {
      const message = wireMessage(snapshot, notice);
      const stop = (reason, extra = {}) => ({ stopped: true, reason, notification_id: notice.notification_id, message, sent, cursor: next, ...extra });
      // A reset between the read and this send would publish a notice the source no longer holds.
      // A failed read is a failed read, not a reset: it is reported as such, with what the source answered.
      const now = await infra.call('env.snapshot');
      if (now.status !== 'ok') return stop('source_read', { result: now });
      if (now.snapshot.epoch !== snapshot.epoch) return stop('source_lifecycle_changed');
      let receipt;
      try {
        receipt = await router.call('router.publish', { request_id: message.id, message });
      } catch (error) {
        // No answer is not a refusal: Mail may or may not hold the message.
        return stop('unknown_outcome', { error: String(error.message || error) });
      }
      if (receipt.status !== 'committed') {
        return stop(receipt.status === 'rejected' && !receipt.stop_run ? 'rejected' : 'unknown_outcome', { result: receipt });
      }
      sent.push({ notification_id: notice.notification_id, message_id: message.id, message, receipt });
    }
    next = { epoch: snapshot.epoch, last: notice.notification_id };
  }
  return { stopped: false, sent, cursor: next };
}

module.exports = { messageId, wireMessage, publishPending };
