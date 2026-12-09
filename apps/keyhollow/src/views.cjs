'use strict';
// Read models returned by tools. Secret values never leave through these.
const {copy} = require('./domain-utils.cjs');
const rules = require('./rules.cjs');

function maskedFields(type, values) {
  const t = rules.TYPES[type], fields = [];
  for (const name of t.fields) {
    const value = values[name];
    if (value === null) continue;
    fields.push(t.secret.includes(name) ? {name, secret:true, length:[...value].length} : {name, secret:false, value:copy(value)});
  }
  if (type === 'login' && values.totp_seed !== null) fields.push({name:'one_time_code', secret:true, length:6});
  return fields;
}
function itemSummary(d, item) {
  const derived = d.items.get(item.id), current = derived.current;
  return {id:item.id, vault_id:item.vault_id, vault_name:d.vaults.get(item.vault_id).name, type:item.type, title:current.values.title,
    tags:copy(current.values.tags), favourite:current.values.favourite, status:derived.status, revision:current.number,
    created_at:item.revisions[0].at, updated_at:current.at, trashed_at:item.trashed_at, purge_at:derived.purge_at,
    fields:maskedFields(item.type, current.values)};
}
function flags(d, item) {
  const f = d.items.get(item.id).flags;
  return {weak:f.weak.length > 0, weak_reasons:[...f.weak], reuse_count:f.reused_with.length ? f.reused_with.length + 1 : 0,
    reused_with:[...f.reused_with], exposed_by:[...f.exposed_by], known_to_former_members:copy(f.known_to)};
}
function linkView(data, d, link) {
  const item = data.items.find(i => i.id === link.item_id), derived = d.links.get(link.id);
  // The URL works like a key to the shared copy, so only its creator sees it again.
  return {id:link.id, item_id:link.item_id, item_title:d.items.get(item.id).current.values.title, vault_id:item.vault_id,
    revision:link.revision, created_by_member_id:link.created_by_member_id, created_at:link.created_at, expires_at:link.expires_at,
    max_views:link.max_views, views:derived.views, recipient:link.recipient,
    ...(link.created_by_member_id === d.me ? {url:link.url} : {}), status:derived.status, revoked_at:link.revoked_at,
    revoked_reason:link.revoked_reason};
}
function memberView(ctx, member) {
  const at = status => member.status_history.findLast(h => h.status === status)?.at ?? null;
  return {id:member.id, person_id:member.person_id, name:ctx.binding.people.find(p => p.person_id === member.person_id)?.name ?? null,
    role:member.role, status:member.status, invited_at:at('invited'), joined_at:at('active'), left_at:at('left'), removed_at:at('removed'),
    removed_by_member_id:member.status === 'removed' ? member.status_history.at(-1).by_member_id : null,
    pending_access:copy(member.pending_access)};
}
function arrangementView(ctx, d, arrangement) {
  const requests = arrangement.requests.map(r => {
    const derived = d.requests.get(r.id);
    return {id:r.id, requested_at:r.requested_at, grant_at:r.grant_at, message:r.message, status:derived.status,
      answered_at:r.answered_at, access_opened_at:derived.access_opened_at, access_closed_at:derived.access_closed_at};
  });
  return {id:arrangement.id, contact_person_id:arrangement.contact_person_id,
    contact_name:ctx.binding.people.find(p => p.person_id === arrangement.contact_person_id)?.name ?? null,
    waiting_hours:arrangement.waiting_hours, vault_ids:[...arrangement.vault_ids], status:arrangement.status,
    offered_at:arrangement.offered_at, ready_at:arrangement.ready_at, revoked_at:arrangement.revoked_at,
    access_open:requests.some(r => r.access_opened_at && !r.access_closed_at), requests};
}
module.exports = {maskedFields, itemSummary, flags, linkView, memberView, arrangementView};
