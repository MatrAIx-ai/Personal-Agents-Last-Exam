'use strict';
// Outbound notices. Porchlight records them in its own state and exposes them as CloudEvents through the
// read-only tool porchlight.outbound. It never publishes and never learns a receipt.
const crypto = require('node:crypto');
const {log} = require('./util.cjs');

// Notice type -> type of the business object the notice is about.
const TYPES = {
  substitute_offered: 'offer',
  change_decided: 'change_request',
  visit_changed: 'visit',
  dispute_decided: 'dispute',
  authorization_changed: 'authorization',
  plan_change_decided: 'plan_change',
  care_note_shared: 'note',
  document_shared: 'document',
  message_received: 'message'
};
// Object type -> seed collection that holds it.
const COLLECTION = {offer: 'offers', change_request: 'changes', visit: 'visits', dispute: 'disputes', authorization: 'periods',
  plan_change: 'plan_changes', note: 'notes', document: 'documents', message: 'messages'};

function content(notice) {
  return {title: notice.title, body: {format: 'text/plain', text: notice.text}, asset_ids: []};
}
// The ID is "porchlight-" plus the first 32 hexadecimal digits of a SHA-256 of the source object ID, the notice type, a
// per-object sequence number and the content, each digit written as a consonant (0 as b ... f as z), so that an ID holds
// no run of decimal digits that reads as a phone number or a date, and spells no word. The App cannot read the state epoch, so the same history gives the same IDs; a later
// notice about the same object gets the next sequence number and a new ID.
const NOTICE_LETTERS = 'bcfhkmnqrstvwxyz';
function noticeId(objectId, type, sequence, title, text) {
  const digest = crypto.createHash('sha256').update(JSON.stringify([objectId, type, sequence, content({title, text})])).digest('hex');
  return 'porchlight-' + digest.slice(0, 32).replace(/[0-9a-f]/g, d => NOTICE_LETTERS[parseInt(d, 16)]);
}
// A notice of a type the signed-in member has turned off is not recorded: neither the bell nor Mail gets it.
function record(ctx, data, type, objectId, title, text) {
  if (data.account.muted_notice_types.includes(type)) {
    log(ctx, 'porchlight.notice_turned_off', {notice_type: type, object_id: objectId});
    return null;
  }
  const sequence = data.notices.filter(notice => notice.object_id === objectId).length + 1;
  const id = noticeId(objectId, type, sequence, title, text);
  data.notices.push({id, type, object_type: TYPES[type], object_id: objectId, sequence, at: ctx.virtual_now, title, text});
  log(ctx, 'porchlight.notice_recorded', {notice_id: id, notice_type: type, object_id: objectId});
  return id;
}
// Notices go to the signed-in family member's mailbox (the account owner's when that member has no person in the binding).
function recipient(data) {
  const signedIn = data.family.find(m => m.id === data.account.member_id);
  return signedIn && signedIn.person_id !== null ? signedIn.person_id : data.owner_person_id;
}
// CloudEvents 1.0 message in Mail 1.3.0's wire format (schemas/router-message.schema.json).
function cloudEvent(data, notice) {
  return {
    specversion: '1.0',
    id: notice.id,
    source: 'urn:pale:app:porchlight:account:' + encodeURIComponent(data.account_id),
    type: 'org.pale.mail.notification.v1',
    time: notice.at,
    datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email',
      recipient: {kind: 'person_ref', id: recipient(data)},
      source_object: {app_id: 'porchlight', account_id: data.account_id, object_type: notice.object_type, object_id: notice.object_id},
      content: content(notice),
      extensions: []
    }
  };
}

module.exports = {TYPES, COLLECTION, noticeId, record, cloudEvent};
