'use strict';
// App-owned outbound adapter for Mail copies. Infra supplies trusted clients: an Infra connection to this
// Product Safety Board instance and a Messaging connection fixed to this publisher. The business change (the
// alert or claim) and Mail's receipt are separate commits: a rejected or unknown delivery is recorded on the
// queued copy with psb.notification.delivery_recorded and never removes or changes the business record.
const APP = 'product-safety-board';
const pending = data => data.outbox.filter(n => n.status === 'pending_delivery');
const ROUTES = { recall_alert: 'recall-detail', remedy_claim: 'claim-detail', report: 'report-status', news_alert: 'news-detail' };

// Mail's receiver-owned channel.email message. Title, body and time are frozen on the notification, so a retry
// sends identical bytes (Messaging fingerprints the whole message and reports the repeat as a duplicate).
function message(data, n) {
  return { specversion: '1.0', id: APP + '-' + n.notification_id,
    source: `urn:pale:app:${APP}:account:` + encodeURIComponent(data.account_id),
    type: 'org.pale.mail.notification.v1', time: n.time, datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1', subject: n.notification_id,
    data: { channel: 'channel.email', recipient: { kind: 'person_ref', id: n.recipient_person_id },
      source_object: { app_id: APP, account_id: data.account_id, object_type: n.object_type, object_id: n.object_id },
      content: { title: n.title, body: { format: 'text/plain', text: n.body }, asset_ids: [],
        deep_link: { app_id: APP, route_id: n.object_type === 'news_alert' && n.object_id.startsWith('psb-warn-') ? 'warning-detail' : ROUTES[n.object_type], object_id: n.object_id } },
      subscription_ref: data.account_id + '-alerts', extensions: [] } };
}

// Publish every pending copy once, then record each Messaging outcome on the App.
async function deliver({ infra, router }) {
  const results = [];
  const data = (await infra.call('env.snapshot')).snapshot.data;
  for (const n of pending(data)) {
    const receipt = await router.call('router.publish', { request_id: n.notification_id, message: message(data, n) });
    const status = ['committed', 'rejected', 'unknown', 'halted'].includes(receipt.status) ? receipt.status : 'unknown';
    const current = await infra.call('env.snapshot');
    const recorded = await infra.call('env.apply_event', { expected_version: current.version, event: {
      event_id: 'dlv-' + n.notification_id, at: current.snapshot.virtual_now, operation: 'psb.notification.delivery_recorded',
      payload: { notification_id: n.notification_id, status, code: receipt.code || null, stop_run: receipt.stop_run === true, router_event_id: receipt.event_id || null } } });
    results.push({ notification_id: n.notification_id, kind: n.kind, receipt, recorded: recorded.status });
    if (receipt.stop_run) break;
  }
  return results;
}
module.exports = { pending, message, deliver };
