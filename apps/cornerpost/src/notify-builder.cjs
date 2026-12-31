'use strict';
// Pure builder turning Cornerpost notification records into Mail wire messages
// (CloudEvents 1.0 JSON matching urn:pale:email-message:2 and urn:pale:email-payload:1).
// Holds no connection and never mutates Cornerpost state.
const { createHash } = require('node:crypto');

const CHANNEL = 'channel.email';
const EVENT_TYPE = 'org.pale.mail.notification.v1';
const DATA_SCHEMA = 'urn:pale:email-payload:1';

// Deterministic per-epoch ID so reset never collides with prior CloudEvents IDs.
function eventId(data, notice, epoch = 1) {
  const id = data.account_id + '-e' + epoch + '-' + notice.notification_id;
  // Mail copies the event ID into a 100-character thread ID; longer IDs keep a readable prefix and a digest.
  return id.length <= 100 ? id : id.slice(0, 59) + '-' + createHash('sha256').update(id).digest('hex').slice(0, 40);
}

function message(data, notice, { epoch = 1 } = {}) {
  if (!notice.email_notices) return null;
  return {
    specversion: '1.0',
    id: eventId(data, notice, epoch),
    source: 'urn:pale:app:cornerpost:account:' + data.account_id,
    type: EVENT_TYPE,
    time: notice.created_at,
    datacontenttype: 'application/json',
    dataschema: DATA_SCHEMA,
    data: {
      channel: CHANNEL,
      recipient: {
        kind: 'person_ref',
        id: data.owner_person_id,
      },
      source_object: {
        app_id: 'cornerpost',
        account_id: data.account_id,
        object_type: notice.object_type,
        object_id: notice.object_id,
      },
      content: {
        title: notice.title,
        body: {
          format: 'text/plain',
          text: notice.text,
        },
        asset_ids: [],
      },
      extensions: [],
    },
  };
}

function messages(data, { epoch = 1, after = null } = {}) {
  const list = data.notifications || [];
  const start = after ? list.findIndex((n) => n.notification_id === after) + 1 : 0;
  return list
    .slice(start)
    .map((n) => ({
      notification_id: n.notification_id,
      created_at: n.created_at,
      message: message(data, n, { epoch }),
    }))
    .filter((entry) => entry.message !== null);
}

module.exports = { eventId, message, messages, CHANNEL, EVENT_TYPE, DATA_SCHEMA };
