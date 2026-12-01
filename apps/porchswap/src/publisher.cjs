'use strict';
// App-owned Mail sender, run by Infra after a Porchswap commit. Porchswap's
// tools and event handlers never call the router.
//
// Where it reads: the `outbox` list in env.snapshot on the Infra connection.
// An entry is written in the same commit as the notification it carries, and
// only for a notification that is to be emailed. No Agent tool returns it.
//
// What it writes back: nothing. Porchswap's state says what was to be sent,
// not what arrived. The sender keeps a cursor (the last entry it got a
// committed receipt for), which Infra stores and hands to the next call.
//
// Why a rerun does not send twice: each entry has one wire identity,
// "porchswap-<epoch>-<outbox_id>", used both as the CloudEvents `id` and as
// the router.publish `request_id`. Sending it again to the same router process,
// while Mail is up and has not been reset or reloaded, makes Messaging answer
// with the first receipt and `duplicate: true`; Mail holds one message. The
// router keeps those receipts in memory only, so the other cases differ, and
// none of them puts a second copy in Mail:
//   - once the router has answered `unknown`, or `rejected` with
//     `stop_run`, it has halted the run, and every later publish is
//     answered `run_halted`;
//     an answer lost between the router and this sender does not halt it,
//     and the resend is the duplicate above;
//   - with Mail's process gone the answer is `unknown` again, even for an
//     entry Mail already holds;
//   - after Mail is reset or reloaded the route is refused as
//     `receiver_lifecycle_changed`;
//   - a router that died cannot be started again for the same run.
//
// The Porchswap commit and the Mail commit are separate. This is not an atomic
// outbox: a rejected or unconfirmed delivery never rolls the Porchswap write
// back, and the sender never reports a delivery it has no committed receipt for.
const cloudEvents = require('./message-envelope.cjs');

// The epoch is part of the identity because env.reset starts outbox IDs again:
// a retry in the same life repeats the identity, and an entry written after a
// reset gets a new one even when its local ID and time repeat.
const messageId = (epoch, entry) => 'porchswap-' + epoch + '-' + entry.outbox_id;

// Built only from the stored entry, so a retry sends the same bytes.
function wireMessage(snapshot, entry) {
  if (!Number.isSafeInteger(snapshot.epoch) || snapshot.epoch < 1) throw new Error('Publishing needs the source epoch from the Porchswap snapshot');
  const data = snapshot.data;
  if (!data.outbox.some(o => o.outbox_id === entry.outbox_id)) throw new Error('Only an entry stored in this snapshot can be published');
  return cloudEvents.create({
    id: messageId(snapshot.epoch, entry),
    app: 'porchswap',
    account: data.account_id,
    type: 'org.pale.mail.notification.v1',
    dataschema: 'urn:pale:email-payload:1',
    time: entry.at,
    subject: entry.object_id,
    data: {
      channel: 'channel.email',
      recipient: { kind: 'person_ref', id: data.owner_person_id },
      source_object: { app_id: 'porchswap', account_id: data.account_id, object_type: entry.object_type, object_id: entry.object_id },
      content: { title: entry.title.slice(0, 200), body: { format: 'text/plain', text: entry.body }, asset_ids: [] },
      extensions: []
    }
  });
}

// Sends the entries that follow `cursor`, oldest first, and stops at the first
// one that is not committed. An entry that came with the loaded history is
// never sent: history predates the run, and sending it again after every
// env.reset would fill Mail with copies. A null cursor, or one from an earlier epoch,
// starts at the first entry of the current state. The result says why it
// stopped:
//   rejected         the router answered `rejected`: this attempt changed
//                    nothing in Mail. Most refusals come before Mail is asked
//                    and leave the run open: recipient_unavailable (no Mail
//                    account owned by the Porchswap owner, or no Mail in the
//                    router's registry), recipient_not_authorized (no grant),
//                    invalid_arguments, incompatible_contract and the like.
//                    Three come with `stop_run: true`, and the router halts
//                    the run: receiver_rejected (Mail's own handler refused
//                    it; `result.reason` gives Mail's code),
//                    receiver_lifecycle_changed (Mail was reset or reloaded
//                    after the router bound it; if Mail was reloaded with its
//                    data kept, an earlier attempt may already be there) and
//                    concurrent_dispatch (another dispatch holds this run's
//                    router lock; Mail was not asked).
//                    Not retried by itself; the cursor stays before it.
//   unknown_outcome  no answer (the call threw or timed out), `unknown` from
//                    the router (receiver_unconfirmed: it lost Mail's answer
//                    or could not reach Mail; receipt_audit_failed: it could
//                    not log its answer, whatever that answer was), or
//                    `run_halted` (the run was halted earlier, so this call
//                    reached nobody and says nothing about the entry). Mail
//                    may or may not hold the message. Infra reconciles from
//                    Mail itself: env.event_status with `result.event_id`
//                    when there is one, or the Mail message whose thread_id
//                    is `message.id`. After Mail is reset or reloaded only the
//                    second works; Mail no longer knows earlier event IDs.
//   source_read, cursor_not_in_source, source_lifecycle_changed
//                    the stop is on Porchswap's side: the first env.snapshot
//                    failed or threw; the cursor names an entry this epoch does
//                    not hold; or the env.snapshot before a send failed, threw or shows
//                    a new epoch (Porchswap was reset). Nothing more was
//                    sent, and a call with no cursor starts again from the
//                    current state.
// In every case the notification is still in notification.list.
async function publishPending({ infra, router, cursor = null }) {
  let read;
  try { read = await infra.call('env.snapshot'); }
  catch (error) { return { stopped: true, reason: 'source_read', error: String(error.message || error), sent: [], cursor }; }
  if (read.status !== 'ok') return { stopped: true, reason: 'source_read', result: read, sent: [], cursor };
  const snapshot = read.snapshot, entries = snapshot.data.outbox;
  const sameLife = cursor !== null && cursor.epoch === snapshot.epoch;
  let start = 0;
  if (sameLife && cursor.last !== null) {
    start = entries.findIndex(o => o.outbox_id === cursor.last) + 1;
    if (start === 0) return { stopped: true, reason: 'cursor_not_in_source', sent: [], cursor };
  }
  let next = sameLife ? { ...cursor } : { epoch: snapshot.epoch, last: null };
  const loaded = new Set(((snapshot.initial_data || {}).outbox || []).map(o => o.outbox_id));
  const sent = [];
  for (const entry of entries.slice(start)) {
    if (loaded.has(entry.outbox_id)) {
      next = { epoch: snapshot.epoch, last: entry.outbox_id };
      continue;
    }
    const message = wireMessage(snapshot, entry);
    const stop = (reason, extra = {}) => ({ stopped: true, reason, outbox_id: entry.outbox_id, notification_id: entry.notification_id, message, sent, cursor: next, ...extra });
    // A reset between the read and this send would publish an entry the source no longer holds.
    // If this read fails or throws, what went out before it is still reported, with the cursor after it.
    let now;
    try { now = await infra.call('env.snapshot'); }
    catch (error) { return stop('source_lifecycle_changed', { error: String(error.message || error) }); }
    if (now.status !== 'ok' || now.snapshot.epoch !== snapshot.epoch) return stop('source_lifecycle_changed');
    let receipt;
    try {
      receipt = await router.call('router.publish', { request_id: message.id, message });
    } catch (error) {
      return stop('unknown_outcome', { error: String(error.message || error) });
    }
    // Every `rejected` from the router is definite for this attempt, with or
    // without stop_run: the router did not ask Mail, or Mail refused it.
    if (receipt.status !== 'committed') {
      return stop(receipt.status === 'rejected' ? 'rejected' : 'unknown_outcome', { result: receipt });
    }
    sent.push({ outbox_id: entry.outbox_id, notification_id: entry.notification_id, message_id: message.id, receipt });
    next = { epoch: snapshot.epoch, last: entry.outbox_id };
  }
  return { stopped: false, sent, cursor: next };
}

module.exports = { messageId, wireMessage, publishPending };
