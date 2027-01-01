'use strict';
// App-owned outbound adapter for Mail copies of alerts. Infra supplies trusted clients: an Infra connection to this
// National Airspace Monitor instance and a Messaging connection fixed to this publisher. The business change (the
// event and its alerts) and Mail's receipt are separate commits: every Messaging outcome, including a rejection, is
// recorded on the queued copy with nam.notification.delivery_recorded and never removes or changes the alert.
//
// Messaging approves one publisher account per App (runtime/messaging/src/router.cjs). Copies queued for another
// traveler of the same instance are rejected by Messaging (source_identity_mismatch) and recorded as such.
const APP = 'national-airspace-monitor';
const pending = data => data.outbox.filter(n => n.status === 'pending_delivery');

// Mail's receiver-owned channel.email message. Title, body and time are frozen on the notification, so a retry sends
// identical bytes (Messaging fingerprints the whole message and reports the repeat as a duplicate).
function message(n) {
  return { specversion: '1.0', id: `${APP}-${n.notification_id}`,
    source: `urn:pale:app:${APP}:account:` + encodeURIComponent(n.account_id),
    type: 'org.pale.mail.notification.v1', time: n.time, datacontenttype: 'application/json',
    dataschema: 'urn:pale:email-payload:1', subject: n.notification_id,
    data: { channel: 'channel.email', recipient: { kind: 'person_ref', id: n.recipient_person_id },
      source_object: { app_id: APP, account_id: n.account_id, object_type: 'alert', object_id: n.alert_id },
      content: { title: n.title, body: { format: 'text/plain', text: n.body }, asset_ids: [],
        deep_link: { app_id: APP, route_id: n.route_id, object_id: n.object_id } },
      subscription_ref: n.account_id + '-alerts', extensions: [] } };
}

// Publish every pending copy once (optionally only those of one account), then record each Messaging outcome.
async function deliver({ infra, router, account_id = null }) {
  const results = [];
  const data = (await infra.call('env.snapshot')).snapshot.data;
  for (const n of pending(data).filter(x => !account_id || x.account_id === account_id)) {
    const receipt = await router.call('router.publish', { request_id: n.notification_id, message: message(n) });
    const status = ['committed', 'rejected', 'unknown', 'halted'].includes(receipt.status) ? receipt.status : 'unknown';
    const current = await infra.call('env.snapshot');
    const recorded = await infra.call('env.apply_event', { expected_version: current.version, event: {
      event_id: 'dlv-' + n.notification_id, at: current.snapshot.virtual_now, operation: 'nam.notification.delivery_recorded',
      payload: { notification_id: n.notification_id, status, code: receipt.code || null, stop_run: receipt.stop_run === true, router_event_id: receipt.event_id || null } } });
    results.push({ notification_id: n.notification_id, account_id: n.account_id, receipt, recorded: recorded.status });
    if (receipt.stop_run) break;
  }
  return results;
}
module.exports = { pending, message, deliver };
