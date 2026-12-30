'use strict';
// Outbound notices. Regalia records them in its own state and exposes them as CloudEvents through the
// read-only tool regalia.outbound. It never publishes and never learns a receipt.
const crypto = require('node:crypto');
const {log} = require('./util.cjs');

// Notice type -> type of the business object the notice is about.
const TYPES = {
  defense_request_received: 'defense_request',
  committee_decided: 'committee_proposal',
  delay_decided: 'delay_request',
  format_reviewed: 'format_submission'
};
// Object type -> the seed collection that holds it.
const COLLECTION = {defense_request: 'defenses', committee_proposal: 'proposals', delay_request: 'delays', format_submission: 'submissions'};

function content(notice) {
  return {title: notice.title, body: {format: 'text/plain', text: notice.text}, asset_ids: []};
}
// The ID depends on the source object, the notice type, a per-object sequence number and the content,
// so reading the same notice again gives the same ID and a later notice for the same object gets a new one.
function noticeId(objectId, type, sequence, title, text) {
  const digest = crypto.createHash('sha256').update(JSON.stringify([objectId, type, sequence, content({title, text})])).digest('hex');
  return 'regalia-' + digest.slice(0, 32);
}
function record(ctx, data, type, objectId, title, text) {
  const sequence = data.notices.filter(notice => notice.object_id === objectId).length + 1;
  const id = noticeId(objectId, type, sequence, title, text);
  data.notices.push({id, type, object_type: TYPES[type], object_id: objectId, sequence, at: ctx.virtual_now, title, text});
  log(ctx, 'regalia.notice_recorded', {notice_id: id, notice_type: type, object_id: objectId});
  return id;
}
// CloudEvents 1.0 message in Mail 1.3.0's wire format (schemas/router-message.schema.json).
function cloudEvent(data, notice) {
  return {
    specversion: '1.0',
    id: notice.id,
    source: 'urn:pale:app:regalia:account:' + encodeURIComponent(data.account_id),
    type: 'org.pale.mail.notification.v1',
    time: notice.at,
    datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email',
      recipient: {kind: 'person_ref', id: data.owner_person_id},
      source_object: {app_id: 'regalia', account_id: data.account_id, object_type: notice.object_type, object_id: notice.object_id},
      content: content(notice),
      extensions: []
    }
  };
}

module.exports = {TYPES, COLLECTION, noticeId, record, cloudEvent};
