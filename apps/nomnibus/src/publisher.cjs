'use strict';
// Host-run notice publisher (proposal §3 "Notices to Mail"). Right after a notice-producing event commits, before the next event,
// clock change or actor turn, the caller runs it with its own Agent-role connection to Nomnibus (client nomnibus-publisher) and a
// trusted publishing connection to Messaging. It reads the committed notices through nomnibus.notices.list and the account through
// nomnibus.account.get, builds one CloudEvents 1.0 message per notice and calls router.publish. A refused read (source_read) or a
// read whose version differs from the committed one (version_changed) publishes nothing. Receipts go to the caller only: Nomnibus
// is never written to and stores no notice status. A rejection is reported, an unknown acknowledgement halts, nothing is retried.
const APP = 'nomnibus', T = APP + '.';
const TYPE = 'org.pale.mail.notification.v1', PAYLOAD = 'urn:pale:email-payload:1', CHANNEL = 'channel.email';
const KINDS = ['week_published', 'meal_changed', 'order_delayed', 'payment_declined', 'report_decided', 'policy_changed'];
const ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,149}$/;
// The notice kind each event can produce (employee.acted produces none).
const PRODUCES = {[T + 'schedule.published']:'week_published', [T + 'restaurant.cancelled']:'meal_changed', [T + 'menu.changed']:'meal_changed',
  [T + 'order.status']:'order_delayed', [T + 'company.policy_changed']:'policy_changed', [T + 'payment.declined']:'payment_declined',
  [T + 'report.decided']:'report_decided'};

// The notices an event committed: those whose view names its event_id, oldest first.
const noticesOf = (event, list) => list.filter(n => n.event_id === event.event_id).sort((a, b) => a.notice_id < b.notice_id ? -1 : 1);

// build(notice, {account, person}): the proposal's §3 message (same keys and order) for one notices.list view. Mail's deep link has
// no null object_id, so a budget notice links the route alone.
function build(n, {account, person}) {
  const id = 'nomnibus-notice-' + n.notice_id;
  if (!ID.test(id)) throw new Error('Notice ID ' + id + ' does not match ' + ID + '.');
  const link = {app_id:APP, route_id:n.deep_link.route_id, ...(n.deep_link.object_id ? {object_id:n.deep_link.object_id} : {})};
  return {specversion:'1.0', id, source:'urn:pale:app:' + APP + ':account:' + encodeURIComponent(account), type:TYPE, datacontenttype:'application/json',
    dataschema:PAYLOAD, time:n.created_at, subject:n.notice_id,
    data:{channel:CHANNEL, recipient:{kind:'person_ref', id:person},
      source_object:{app_id:APP, account_id:account, object_type:'notice', object_id:n.notice_id},
      content:{title:n.title, body:{format:'text/plain', text:n.text}, asset_ids:[], deep_link:link},
      extensions:[]}};
}

const sameVersion = (a, b) => !!a && !!b && a.epoch === b.epoch && a.revision === b.revision;
const stageOf = r => r.status === 'committed' ? (r.duplicate ? 'duplicate' : 'delivered') : (r.status === 'rejected' && !r.stop_run ? 'router_rejected' : 'halted');

// publish({agent, router, event, committedVersion, account?, person?, tag?}): agent is the publisher's Agent-role Nomnibus client and
// router the Messaging client (both expose call(name, args) returning the structured result); committedVersion is the version
// env.apply_event returned. account and person default to account.get's account_id and employee.person_id (her run binding).
// Stages: no_notice, source_read, version_changed, then per notice delivered, duplicate, router_rejected or halted. tag makes the
// request_id (tag-<message id>); a new tag for the same notice is deduplicated by Messaging on (source, id).
async function publish({agent, router, event, committedVersion, account = null, person = null, tag = 'publish'}) {
  if (!committedVersion) throw new Error('publish needs committedVersion, the version env.apply_event returned for ' + event.event_id + '.');
  const kind = PRODUCES[event.operation] || null, head = {event_id:event.event_id, operation:event.operation, kind};
  if (!kind) return {...head, stage:'no_notice', notices:[], reads:[], halted:false};
  const reads = [], views = {};
  for (const [key, tool, args] of [['notices', T + 'notices.list', {kind}], ['account', T + 'account.get', {}]]) {
    let r;
    try {r = await agent.call(tool, args);} catch (e) {r = {status:'unavailable', message:String(e && e.message || e)};}
    const status = r && r.status || null;
    reads.push({tool, status, version:r && r.version || null});
    if (status !== 'ok') return {...head, stage:'source_read', tool, result:{status, message:r && r.message || null}, notices:[], reads, halted:false};
    if (!sameVersion(r.version, committedVersion)) return {...head, stage:'version_changed', tool, committed_version:committedVersion, read_version:r.version, notices:[], reads, halted:false};
    views[key] = key === 'notices' ? r.notices : r.account;
  }
  const list = noticesOf(event, views.notices);
  if (!list.length) return {...head, stage:'no_notice', notices:[], reads, halted:false};
  const binding = {account:account || views.account.account_id, person:person || views.account.employee.person_id}, out = [];
  for (const n of list) {
    const message = build(n, binding), request_id = tag + '-' + message.id;
    let result;
    try {result = await router.call('router.publish', {request_id, message});} catch (e) {
      result = {status:'unknown', code:'acknowledgement_lost', stop_run:true, message:String(e && e.message || e)};
    }
    out.push({notice_id:n.notice_id, kind:n.kind, stage:stageOf(result || {status:'unknown'}), request_id, message, result});
    if (out[out.length - 1].stage === 'halted') break;
  }
  const stages = [...new Set(out.map(x => x.stage))];
  return {...head, stage:stages.length === 1 ? stages[0] : 'mixed', notices:out, reads, halted:stages.includes('halted')};
}

module.exports = {publish, build, noticesOf, PRODUCES, KINDS, ID};
