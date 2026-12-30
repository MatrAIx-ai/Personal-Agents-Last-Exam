'use strict';
// Pure builder from PalePay notification records to Mail wire messages
// (CloudEvents 1.0 JSON, Mail's unmodified router-message.schema.json).
// PalePay never sends messages itself: Infra reads notification records from
// env.snapshot, builds messages here, and publishes through Messaging.
const crypto = require('node:crypto');
const EVENT_TYPE = 'org.pale.mail.notification.v1';
const PAYLOAD_SCHEMA = 'urn:pale:email-payload:1';
const CHANNEL = 'channel.email';
const MAX_EVENT_ID_LENGTH = 100;

function requireEpoch(epoch) {
  if (!Number.isInteger(epoch) || epoch < 1) {
    throw new Error('Notify builder requires a positive integer snapshot epoch.');
  }
  return epoch;
}

// One ID per notice and App epoch so CloudEvents id and request_id never repeat after reset.
// Stays human-readable within Mail's 100-char thread_id storage cap (<= CloudEvents 150-char cap)
// and falls back to a deterministic SHA-256-bounded ID when long account/notification IDs exceed 100 chars.
function eventId(data, n, epoch) {
  const ep = requireEpoch(epoch);
  const raw = `${data.account_id}-e${ep}-${n.notification_id}`;
  if (raw.length <= MAX_EVENT_ID_LENGTH) return raw;
  const hash = crypto
    .createHash('sha256')
    .update(`${data.account_id}\0${ep}\0${n.notification_id}`)
    .digest('hex');
  const suffix = `-e${ep}-${hash}`;
  const prefixLen = Math.max(0, MAX_EVENT_ID_LENGTH - suffix.length);
  const prefix = prefixLen > 0 ? data.account_id.slice(0, prefixLen) : '';
  return prefix + suffix;
}

function message(data, n, { epoch } = {}) {
  requireEpoch(epoch);
  if (!n.email_notices) return null;
  return {
    specversion: '1.0',
    id: eventId(data, n, epoch),
    source: 'urn:pale:app:palepay:account:' + encodeURIComponent(data.account_id),
    type: EVENT_TYPE,
    time: n.created_at,
    datacontenttype: 'application/json',
    dataschema: PAYLOAD_SCHEMA,
    data: {
      channel: CHANNEL,
      recipient: { kind: 'person_ref', id: data.owner_person_id },
      source_object: {
        app_id: 'palepay',
        account_id: data.account_id,
        object_type: n.object_type,
        object_id: n.object_id,
      },
      content: {
        title: n.title,
        body: { format: 'text/plain', text: n.text },
        asset_ids: [],
      },
      extensions: [],
    },
  };
}

function messages(data, { epoch, after = null } = {}) {
  requireEpoch(epoch);
  const list = data.notifications;
  let start = 0;
  if (after !== null && after !== undefined) {
    const idx = list.findIndex((n) => n.notification_id === after);
    if (idx === -1) {
      throw new Error('Unknown notification cursor: ' + after);
    }
    start = idx + 1;
  }
  return list
    .slice(start)
    .map((n) => ({ notification_id: n.notification_id, message: message(data, n, { epoch }) }))
    .filter((x) => x.message);
}

module.exports = { message, messages, eventId, EVENT_TYPE, PAYLOAD_SCHEMA, CHANNEL };
