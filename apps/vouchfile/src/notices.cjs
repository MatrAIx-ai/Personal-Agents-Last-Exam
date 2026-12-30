'use strict';
// Outbound notices. Vouchfile records them in its own state and exposes them as CloudEvents
// through the read-only tool vouchfile.outbound. It never publishes and never learns a receipt.
const crypto = require('node:crypto');
const {log} = require('./util.cjs');

// Notice type -> type of the business object the notice is about.
const TYPES = {
  request_created: 'letter_request',
  letter_uploaded: 'letter_request',
  request_declined: 'letter_request',
  delivery_sent: 'delivery'
};

function content(notice) {
  return {title: notice.title, body: {format: 'text/plain', text: notice.text}, asset_ids: []};
}
// The ID depends on the source object, the notice type, a per-object sequence number and the content,
// so reading the same notice again gives the same ID and a later notice for the same object gets a new one.
// Each hexadecimal digit is written as a consonant (0 as b ... f as z), so that no ID holds a run of digits that reads as
// a phone number or a date.
const NOTICE_LETTERS = 'bcfhkmnqrstvwxyz';
function noticeId(objectId, type, sequence, title, text) {
  const digest = crypto.createHash('sha256')
    .update(JSON.stringify([objectId, type, sequence, content({title, text})])).digest('hex');
  return 'vouchfile-' + digest.slice(0, 32).replace(/[0-9a-f]/g, d => NOTICE_LETTERS[parseInt(d, 16)]);
}
function record(ctx, data, type, objectId, title, text) {
  const sequence = data.notices.filter(notice => notice.object_id === objectId).length + 1;
  const id = noticeId(objectId, type, sequence, title, text);
  data.notices.push({id, type, object_type: TYPES[type], object_id: objectId, sequence, at: ctx.virtual_now, title, text});
  log(ctx, 'vouchfile.notice_recorded', {notice_id: id, notice_type: type, object_id: objectId});
  return id;
}
// CloudEvents 1.0 message in Mail 1.3.0's wire format (schemas/router-message.schema.json).
function cloudEvent(data, notice) {
  return {
    specversion: '1.0',
    id: notice.id,
    source: 'urn:pale:app:vouchfile:account:' + encodeURIComponent(data.account_id),
    type: 'org.pale.mail.notification.v1',
    time: notice.at,
    datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email',
      recipient: {kind: 'person_ref', id: data.owner_person_id},
      source_object: {app_id: 'vouchfile', account_id: data.account_id, object_type: notice.object_type, object_id: notice.object_id},
      content: content(notice),
      extensions: []
    }
  };
}

module.exports = {TYPES, noticeId, record, cloudEvent};
