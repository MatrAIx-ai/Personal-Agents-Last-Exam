'use strict';
// One notification for each member or platform event that concerns the owner,
// written in the same commit as the change it reports. Imports and the owner's
// own actions write none, and neither does anything `settle` works out.
//
// A notification that is also to be emailed gets an outbox entry in the same
// commit. Sending it to Mail is a separate step done by src/publisher.cjs on
// the Infra connection; no tool returns the outbox.
const { nextId } = require('./domain-utils.cjs');
const { log } = require('./diagnostics.cjs');

const KINDS = ['offer.received', 'offer.countered', 'offer.accepted', 'offer.declined', 'offer.withdrawn', 'message.received',
  'order.paid', 'order.cancelled', 'order.completed', 'handoff.wrong_code', 'pickup.no_show', 'platform.notice', 'account.login_code'];
const OBJECT_TYPES = ['listing', 'offer', 'thread', 'order', 'pickup', 'notice', 'login_code'];

// `email` defaults to the account setting. `emailBody` is used when the email
// says more than the notification may (a login code).
function notify(ctx, data, { kind, title, body, objectType, objectId, email = data.account.email_notices, emailBody = body }) {
  const notice = {
    notification_id: nextId('ntf', data.notifications.map(n => n.notification_id)),
    kind, at: ctx.virtual_now, title, body, object_type: objectType, object_id: objectId
  };
  data.notifications.push(notice);
  if (email) {
    data.outbox.push({
      outbox_id: nextId('out', data.outbox.map(o => o.outbox_id)),
      notification_id: notice.notification_id, at: ctx.virtual_now, title, body: emailBody, object_type: objectType, object_id: objectId
    });
  }
  log(ctx, 'porchswap.notice_prepared', { notification_id: notice.notification_id, kind, emailed: email });
  return notice;
}

module.exports = { notify, KINDS, OBJECT_TYPES };
