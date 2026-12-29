'use strict';
// Read shapes. Each copies stored fields and adds the derived ones, so a read
// shows the same statuses that a tool would check at the same virtual time.
const {copy} = require('./domain-utils.cjs');
const rules = require('./rules.cjs');

function identifierView(data, i) {
  const sent = [...new Set(data.disclosures.filter(x => x.identifier_ids.includes(i.id)).map(x => x.broker_id))];
  return {id:i.id, kind:i.kind, value:i.value, from:i.from, to:i.to, identifier_status:i.status, confirmation:i.confirmation,
    confirmed_at:i.confirmed_at, created_at:i.created_at, removed_at:i.removed_at, sharing:copy(i.sharing), sent_to:sent};
}
function brokerView(data, d, b) {
  const item = d.latestItem.get(b.id);
  return {id:b.id, name:b.name, kind:b.kind, match_kinds:[...b.match_kinds], required_kinds:[...b.required_kinds], categories:[...b.categories],
    contact:b.contact, broker_status:b.status, registered_at:b.registered_at, registration_history:copy(b.registration_history),
    provenance:b.provenance, choice:d.excluded.has(b.id) ? 'excluded' : 'included',
    deletion_item_id:item ? item.id : null, deletion_status:item ? d.items.get(item.id).status : null};
}
// Fields an item and a request share.
function targetFields(t, v) {
  const final = rules.lastFinal(t);
  return {id:t.id, broker_id:t.broker_id, stored_status:t.status, derived_status:v.status, sent_at:t.sent_at, due_date:t.due_date,
    due_at:v.due_at, missing_kinds:[...t.missing_kinds], manifest:[...t.manifest], extension:copy(t.extension), info_request:copy(t.info_request),
    final_answer:final && !rules.ITEM_OPEN.includes(t.status) && t.status !== 'withdrawn' ? copy(final) : null, late:!!final?.late,
    responses:copy(t.responses), directed:copy(t.directed), missed_due_dates:[...t.missed_due_dates], withdrawn_at:t.withdrawn_at,
    grounds:copy(v.grounds), history:copy(t.history)};
}
function itemView(d, item) {
  const v = d.items.get(item.id);
  return {...targetFields(item, v), seq:item.seq, created_at:item.created_at, excluded:item.excluded_at !== null, excluded_at:item.excluded_at,
    rechecks:copy(item.rechecks), next_recheck_on:v.next_recheck_on};
}
function requestView(d, r) {
  return {...targetFields(r, d.requests.get(r.id)), kind:r.kind, category:r.category, requested_change:r.requested_change, actor:r.actor};
}
function complaintView(c) {
  return {id:c.id, broker_id:c.broker_id, target:copy(c.target), ground:c.ground, ground_date:c.ground_date, window_ends_on:c.window_ends_on,
    statement:c.statement, complaint_status:c.status, filed_at:c.filed_at, actor:c.actor, outcome:c.outcome, decided_at:c.decided_at,
    note:c.note, updates:copy(c.updates), history:copy(c.history)};
}
function authorizationView(d, a) {
  return {id:a.id, party:copy(a.party), actions:[...a.actions], brokers:copy(a.brokers), expires_on:a.expires_on, consent_version:a.consent_version,
    signature:a.signature, stored_status:a.status, derived_status:d.authorizations.get(a.id), created_at:a.created_at, revoked_at:a.revoked_at,
    history:copy(a.history)};
}
module.exports = {identifierView, brokerView, itemView, requestView, complaintView, authorizationView};
