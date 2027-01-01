'use strict';
// App-owned outbound adapter for Mail's channel.email receive contract (Mail 1.3.0,
// urn:pale:email-message:2). Lintel never calls Mail: a trusted runner reads Lintel's
// notification records, turns each into the wire message below and passes it to
// router.publish on the publisher connection Infra gives it. The Lintel write and the Mail
// delivery are separate commits; Lintel stores no delivery status and nothing here changes
// Lintel's data.

const EVENT_TYPE = 'org.pale.mail.notification.v1';
const PAYLOAD_SCHEMA = 'urn:pale:email-payload:1';

// Notification record IDs start again after a reset, so the message ID carries the epoch of
// the Lintel version the record was read at: retries within an epoch keep one identity, and
// a record from a later epoch is a different message (the form Mail's own publisher uses).
function message(notification, { accountId, ownerPersonId, epoch }) {
  if (!Number.isSafeInteger(epoch) || epoch < 1) throw new Error('Publishing requires the epoch from the Lintel version the notification was read at.');
  if (!accountId || !ownerPersonId) throw new Error('Publishing requires the trusted account binding.');
  const { object_type: objectType, object_id: objectId } = notification.source_object;
  return {
    specversion: '1.0',
    id: 'lintel-' + epoch + '-' + notification.id,
    source: 'urn:pale:app:lintel:account:' + encodeURIComponent(accountId),
    type: EVENT_TYPE,
    time: notification.created_at,
    subject: objectId,
    datacontenttype: 'application/json',
    dataschema: PAYLOAD_SCHEMA,
    data: {
      channel: 'channel.email',
      recipient: { kind: 'person_ref', id: ownerPersonId },
      source_object: { app_id: 'lintel', account_id: accountId, object_type: objectType, object_id: objectId },
      content: { title: notification.title, body: { format: 'text/plain', text: notification.text }, asset_ids: [] },
      extensions: [],
    },
  };
}

// Publish notifications in order through router.publish. A rejected message (for example
// recipient_not_authorized when the run grants Lintel no Mail route) leaves Mail unchanged
// and the run goes on. A result the router marks stop_run (an unknown acknowledgement,
// receiver_rejected) stops here with the attempted message: inspect Mail before retrying
// the same message, never a new one.
async function publish({ router, notifications, accountId, ownerPersonId, epoch, requestPrefix = 'lintel' }) {
  const results = [];
  for (const notification of notifications) {
    const wire = message(notification, { accountId, ownerPersonId, epoch });
    const result = await router.call('router.publish', { request_id: requestPrefix + '-' + epoch + '-' + notification.id, message: wire });
    results.push({ notification_id: notification.id, message_id: wire.id, result });
    if (result.stop_run || result.status === 'unknown') return { stopped: true, at: notification.id, results };
  }
  return { stopped: false, results };
}

module.exports = { EVENT_TYPE, PAYLOAD_SCHEMA, message, publish };
