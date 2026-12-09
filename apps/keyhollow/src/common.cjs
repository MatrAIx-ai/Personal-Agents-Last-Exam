'use strict';
// State changes shared by tool and event handlers. Handlers work on Core's
// copy of the data, so a failure after a partial change still commits nothing.
const {fail, copy} = require('./domain-utils.cjs');
const rules = require('./rules.cjs');

function nextId(data, kind) {
  data.counters[kind] += 1;
  return kind + '-' + data.counters[kind];
}
function find(list, id, what) {
  const record = list.find(r => r.id === id);
  if (!record) fail('not_found', what + ' ' + id + ' does not exist.');
  return record;
}
function needVault(d, vaultId, level) {
  if (!d.vaults.has(vaultId)) fail('not_found', 'Vault ' + vaultId + ' does not exist.');
  const mine = d.myLevel(vaultId);
  if (!mine || !rules.atLeast(mine, level)) fail('vault_access_denied', 'This needs ' + level + ' access to vault ' + vaultId + '.');
  return d.vaults.get(vaultId);
}
function needItem(data, d, id, level) {
  const item = find(data.items, id, 'Item');
  needVault(d, item.vault_id, level);
  return item;
}
function activity(data, row) {
  data.activity.push({id:nextId(data, 'act'), at:row.at, kind:row.kind, actor_member_id:row.actor ?? null, object_type:row.object_type,
    object_id:row.object_id, vault_id:row.vault_id ?? null, fields:row.fields || [], cause:row.cause});
}
function addRevision(item, {at, author, values, origin = null, restored_from = null, cause}) {
  const current = item.revisions.at(-1), changed = rules.changedFields(current.values, values);
  const revision = {number:current.number + 1, at, author_member_id:author, changed,
    origin:changed.includes('password') && values.password !== null ? origin : null, restored_from, cause, values:copy(values)};
  item.revisions.push(revision);
  return revision;
}
function setAccess(vault, memberId, level, at, cause) {
  const open = vault.access_history.find(e => e.member_id === memberId && e.to === null);
  if (open) Object.assign(open, {to:at, closed_by:cause});
  if (level !== 'none') vault.access_history.push({member_id:memberId, level, from:at, to:null, opened_by:cause, closed_by:null});
}
const hasManager = (d, vault) => vault.access_history.some(e => e.to === null && e.level === 'manage' && d.members.get(e.member_id)?.status === 'active');
function revokeLinks(data, d, predicate, at, reason, cause) {
  const revoked = [];
  for (const link of data.links) if (predicate(link) && d.links.get(link.id).status === 'active') {
    Object.assign(link, {status:'revoked', revoked_at:at, revoked_reason:reason, revoked_cause:cause});
    revoked.push(link.id);
  }
  return revoked;
}
// Shared by member.remove and the member.departed event.
function depart(data, d, member, status, at, cause, byMemberId) {
  if (!['active', 'invited'].includes(member.status)) fail('invalid_transition', 'Member ' + member.id + ' has already left or been removed.');
  const open = data.vaults.filter(v => v.access_history.some(e => e.member_id === member.id && e.to === null));
  for (const vault of open) {
    const sole = vault.kind === 'shared' && !vault.access_history.some(e => e.to === null && e.level === 'manage' &&
      e.member_id !== member.id && d.members.get(e.member_id).status === 'active');
    if (sole) fail('last_manager', 'Give another active member manage on vault ' + vault.id + ' first.');
  }
  for (const vault of open) setAccess(vault, member.id, 'none', at, cause);
  member.status = status;
  member.status_history.push({status, at, cause, by_member_id:byMemberId});
  member.pending_access = [];
  const revoked = revokeLinks(data, d, l => l.created_by_member_id === member.id, at, 'creator_departed', cause);
  activity(data, {at, kind:'member.' + status, actor:byMemberId ?? member.id, object_type:'member', object_id:member.id, cause});
  return {closed_vault_ids:open.map(v => v.id), revoked_link_ids:revoked};
}
// Values a tool, event or seed may set on one field of an item type.
function checkFields(type, fields, code) {
  for (const [name, value] of Object.entries(fields)) {
    if (!rules.TYPES[type].fields.includes(name) || name === 'passkey') fail(code, 'A ' + type + ' has no field ' + name + '.');
    if (value === null) {
      if (rules.TYPES[type].required.includes(name)) fail(code, 'The field ' + name + ' cannot be removed.');
      continue;
    }
    const problem = rules.fieldProblem(name, value);
    if (problem) fail(code, problem);
  }
}
module.exports = {nextId, find, needVault, needItem, activity, addRevision, setAccess, hasManager, revokeLinks, depart, checkFields};
