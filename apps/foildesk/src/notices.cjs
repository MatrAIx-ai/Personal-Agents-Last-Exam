'use strict';
const crypto = require('node:crypto');

function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function buildNotice(data, { objectType, objectId, noticeKind, sequence, at, subject, title, bodyText, routeId }) {
  const digest = sha256Hex(JSON.stringify([objectId, noticeKind, sequence])).slice(0, 8);
  let id = 'foildesk-' + digest;
  let bump = 0;
  while (data.notices.some((n) => n.id === id)) {
    bump += 1;
    id = 'foildesk-' + sha256Hex(JSON.stringify([objectId, noticeKind, sequence, bump])).slice(0, 8);
  }
  const cleanSubject = String(subject).slice(0, 200);
  const cleanTitle = String(title).slice(0, 200);
  const cleanBody = String(bodyText).slice(0, 20000);
  return {
    specversion: '1.0',
    id,
    source: 'urn:pale:app:foildesk:account:' + data.account_id,
    type: 'org.pale.mail.notification.v1',
    time: at,
    subject: cleanSubject,
    datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email',
      recipient: {
        kind: 'person_ref',
        id: data.owner_person_id,
      },
      source_object: {
        app_id: 'foildesk',
        account_id: data.account_id,
        object_type: objectType,
        object_id: objectId,
      },
      content: {
        title: cleanTitle,
        body: {
          format: 'text/plain',
          text: cleanBody,
        },
        asset_ids: [],
        deep_link: {
          app_id: 'foildesk',
          route_id: routeId,
          object_id: objectId,
        },
      },
      subscription_ref: data.account_id + '-case-updates',
      extensions: [],
    },
  };
}

module.exports = { buildNotice, sha256Hex };
