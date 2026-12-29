'use strict';
// Trusted orchestration only. The Agent cannot supply a delivery result.
const { check } = require('./rules.cjs');
function messageFor(notice, account, epoch, recipient) {
  check(Number.isSafeInteger(epoch) && epoch > 0 && recipient, 'INVALID_BINDING');
  return {
    specversion: '1.0',
    id: 'pdk-' + epoch + '-' + notice.alert_id,
    source: 'urn:pale:app:patentdesk:account:' + encodeURIComponent(account),
    type: 'org.pale.mail.notification.v1',
    time: notice.at,
    datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1',
    data: {
      channel: 'channel.email',
      recipient: { kind: 'app_account_ref', app_id: 'mail', id: recipient },
      source_object: {
        app_id: 'patentdesk',
        account_id: account,
        object_type: 'docket_alert',
        object_id: notice.alert_id,
      },
      content: { title: notice.title, body: { format: 'text/plain', text: notice.body }, asset_ids: [] },
      extensions: [],
    },
  };
}
async function publish({ agent, infra, router, alert_id, recipient }) {
  const list = await agent.call('patentdesk.outbound.list');
  const notice = list.items?.find((x) => x.alert_id === alert_id);
  check(notice?.delivery_status === 'queued', 'RECONCILE_DELIVERY');
  const message = messageFor(notice, list.account_id, list.version.epoch, recipient);
  // Capture the source clock before sending. A race leaves a receipt to reconcile.
  const snap = await infra.call('env.snapshot');
  check(
    snap.version.epoch === list.version.epoch && snap.version.revision === list.version.revision,
    'VERSION_CONFLICT',
  );
  let delivery;
  try {
    delivery = await router.call('router.publish', { request_id: message.id, message });
  } catch {
    delivery = { status: 'unknown', code: 'TRANSPORT_ERROR' };
  }
  const delivery_status =
    delivery.status === 'committed' ? 'delivered' : delivery.status === 'rejected' ? 'rejected' : 'unknown';
  const delivery_receipt = { alert_id, delivery_status };
  if (delivery.event_id) delivery_receipt.receiver_event_id = delivery.event_id;
  if (delivery.code) delivery_receipt.code = delivery.code;
  const event = {
    event_id: 'report-' + alert_id,
    at: snap.snapshot.virtual_now,
    operation: notice.operation,
    payload: { delivery_receipt },
  };
  const local = await infra.call('env.apply_event', { expected_version: list.version, event });
  return {
    local,
    delivery,
    message,
    event,
    stop_run: !!delivery.stop_run || delivery_status === 'unknown' || local.status !== 'committed',
  };
}
module.exports = { messageFor, publish };
