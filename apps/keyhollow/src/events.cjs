'use strict';
// Infra events: actions of outside actors whose timing the Task decides. Each area
// module owns its handlers; this file dispatches and chooses the account each event
// applies to.
//
// An event names its account through the record it acts on: a login request, a trusted
// emergency contact record or a Send belongs to one account of the seed. An invitation to
// become someone's emergency contact names no record yet, so it takes an optional
// account_id and otherwise applies to the bound account. Events about an organization (a
// member who accepts, leaves or edits a shared item) act on the organization itself and
// see every organization of the seed; a breach report concerns every account.
const {fail} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const AREAS = require('./areas/index.cjs');
const {sweep} = require('./core/cleanup.cjs');
const accounts = require('./accounts.cjs');

const HANDLERS = Object.assign({}, ...AREAS.map(a => a.EVENTS || {}));

const holder = list => (seed, id) => accounts.holderOf(seed, list, id);
const SCOPE = {
  'keyhollow.auth_request.answered':(s, p) => ({account:holder(a => a.session.auth_requests)(s, p.request_id)}),
  'keyhollow.emergency.accepted':(s, p) => ({account:holder(a => a.emergency.trusted)(s, p.id)}),
  'keyhollow.emergency.recovery_initiated':(s, p) => ({account:holder(a => a.emergency.trusted)(s, p.id)}),
  'keyhollow.emergency.invited':(s, p) => ({account:p.account_id ?? s.account_id}),
  'keyhollow.send.accessed':(s, p) => ({account:holder(a => a.sends)(s, p.send_id)}),
  'keyhollow.item.changed_by_member':() => ({organizations:true}),
  'keyhollow.member.accepted':() => ({organizations:true}),
  'keyhollow.member.left':() => ({organizations:true}),
  'keyhollow.breach.reported':() => ({organizations:true})
};

function applyEvent(ctx, data, event) {
  if (!HANDLERS[event.operation]) fail('invalid_event', 'Unsupported operation.');
  sweep(data, event.at);
  const scope = SCOPE[event.operation](data, event.payload);
  // A record no account holds is looked up in the bound account, whose handler then says it does not exist.
  accounts.run(data, scope.account ?? data.account_id, view => {
    if (scope.account && view.account.deleted_at) fail('not_allowed_for_status', 'This account has been deleted.');
    HANDLERS[event.operation](ctx, view, event.payload, event.at);
  }, {allOrganizations:!!scope.organizations});
  log(ctx, 'keyhollow.event_applied', {event_id:event.event_id, operation:event.operation});
  return data;
}
module.exports = {applyEvent, HANDLERS};
