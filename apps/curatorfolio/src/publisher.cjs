'use strict';

// Send-only channel.email publisher for CuratorFolio matching examples/apps/mail (1.3.0)
// CloudEvents 1.0 envelope urn:pale:email-message:2 / payload urn:pale:email-payload:1

function buildEmailMessage({ messageId, at, recipient, sourceObject, title, text }) {
  return {
    specversion: '1.0',
    id: messageId,
    source: `urn:pale:app:curatorfolio:account:${sourceObject.account_id}`,
    type: 'org.pale.mail.notification.v1',
    time: at,
    subject: sourceObject.object_id,
    dataschema: 'urn:pale:email-payload:1',
    datacontenttype: 'application/json',
    data: {
      channel: 'channel.email',
      recipient,
      source_object: sourceObject,
      content: {
        title,
        body: {
          format: 'text/plain',
          text,
        },
        asset_ids: [],
      },
      extensions: [],
    },
  };
}

async function publishEmail({ router, requestId, messageId, at, recipient, sourceObject, title, text }) {
  const message = buildEmailMessage({ messageId, at, recipient, sourceObject, title, text });
  const receipt = await router.call('router.publish', { request_id: requestId, message });
  const st = receipt && receipt.status;
  if (st !== 'committed' && st !== 'duplicate' && st !== 'rejected') {
    return {
      stage: 'unknown_outcome',
      stop_run: true,
      message,
      receipt: receipt || null,
      correlation: {
        message_id: message.id,
        event_id: receipt && receipt.event_id ? receipt.event_id : null,
        source_object: sourceObject,
        recipient,
        router_status: st || 'unknown',
      },
    };
  }
  return {
    stage: st === 'rejected' ? 'rejected' : 'delivered',
    stop_run: false,
    message,
    receipt,
    correlation: {
      message_id: message.id,
      event_id: receipt.event_id || null,
      source_object: sourceObject,
      recipient,
      router_status: st,
    },
  };
}

module.exports = { buildEmailMessage, publishEmail };
