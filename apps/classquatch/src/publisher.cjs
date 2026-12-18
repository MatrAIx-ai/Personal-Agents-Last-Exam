'use strict';
// Host-run notice publisher. After an event commits, Infra runs it for that event_id with a trusted Agent
// connection to Classquatch (its own client name) and a trusted publishing connection to Messaging. It reads the
// committed notices through classquatch.notices.list, builds one CloudEvents envelope per notice and calls
// router.publish. Receipts go back to the caller only: Classquatch is never written to and stores no notice status.
const APP = 'classquatch';
const TYPE = 'org.pale.mail.notification.v1', PAYLOAD = 'urn:pale:email-payload:1', CHANNEL = 'channel.email';
const KINDS = ['grade_posted', 'due_date_changed', 'extension_decided', 'announcement_posted'];

// notice: a notices.list row; account and person come from the run binding, never from the notice.
function build(notice, {account, person}) {
  if (!KINDS.includes(notice.kind)) throw new Error('Unknown notice kind ' + notice.kind + '.');
  return {specversion:'1.0', id:APP + '-' + notice.notice_id, source:'urn:pale:app:' + APP + ':account:' + account, type:TYPE,
    datacontenttype:'application/json', dataschema:PAYLOAD, time:notice.created_at,
    data:{channel:CHANNEL, recipient:{kind:'person_ref', id:person},
      source_object:{app_id:APP, account_id:account, object_type:notice.object_type, object_id:notice.object_id},
      content:{title:notice.title, body:{format:'text/plain', text:notice.body}, asset_ids:[],
        deep_link:{app_id:APP, route_id:notice.route_id, object_id:notice.object_id}},
      extensions:[]}};
}

const requestId = (notice, tag) => tag + '-' + notice.notice_id;
const stageOf = r => r.status === 'committed' ? (r.duplicate ? 'duplicate' : 'delivered') : (r.status === 'rejected' && !r.stop_run ? 'router_rejected' : 'halted');

// Publishes every notice of one event in commit order. A rejected delivery is reported and the next notice is
// tried; an unknown or halting acknowledgement stops the run (nothing is retried or rolled back).
async function publish({agent, router, eventId, account, person, tag = 'publish'}) {
  const listed = await agent.call(APP + '.notices.list', {});
  if (listed.status !== 'ok') return {event_id:eventId, stage:'source_read', result:listed, notices:[], halted:false};
  const results = [];
  for (const notice of listed.notices.filter(n => n.event_id === eventId)) {
    const message = build(notice, {account, person}), request_id = requestId(notice, tag);
    const result = await router.call('router.publish', {request_id, message});
    const stage = stageOf(result);
    results.push({notice_id:notice.notice_id, kind:notice.kind, request_id, stage, message, result});
    if (stage === 'halted') return {event_id:eventId, notices:results, halted:true};
  }
  return {event_id:eventId, notices:results, halted:false};
}
module.exports = {publish, build, KINDS};
