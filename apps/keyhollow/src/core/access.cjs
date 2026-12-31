'use strict';
// Organization roles and shared folder access levels. A member reaches an
// organization item only through the shared folders it sits in, directly or
// through a group, as in the web vault's Password Manager pages.
const {fail} = require('../domain-utils.cjs');
const {PLANS, myMember, confirmedIn} = require('./plans.cjs');

// The five levels, in the order the access selector lists them, with the flags the server stores.
const LEVELS = {
  view_hidden:{label:'View items, hidden passwords', read_only:true, hide_passwords:true, manage:false},
  view:{label:'View items', read_only:true, hide_passwords:false, manage:false},
  edit_hidden:{label:'Edit items, hidden passwords', read_only:false, hide_passwords:true, manage:false},
  edit:{label:'Edit items', read_only:false, hide_passwords:false, manage:false},
  manage:{label:'Manage', read_only:false, hide_passwords:false, manage:true}
};
const DENIED = 'You lack the necessary permissions to perform this action.';

function findOrganization(data, id) {
  const org = data.organizations.find(o => o.id === id);
  if (!org) fail('not_found', 'Organization ' + id + ' does not exist.');
  return org;
}
function needConfirmed(data, id) {
  const org = findOrganization(data, id);
  if (!org.enabled) fail('organization_access_denied', 'Organization is suspended');
  if (myMember(org)?.status !== 'confirmed') fail('organization_access_denied', 'You are not a confirmed member of ' + org.name + '.');
  return org;
}
// Direct and group entries combine as the server combines them: read only and hidden
// passwords only when every entry says so, manage when any entry gives it.
function collectionAccess(org, collection, memberId = myMember(org)?.id) {
  const groups = PLANS[org.plan].groups ? org.groups.filter(g => g.member_ids.includes(memberId)).map(g => g.id) : [];
  const entries = collection.access.filter(a => a.member_id === memberId || groups.includes(a.group_id)).map(a => LEVELS[a.level]);
  if (!entries.length) return null;
  return {read_only:entries.every(e => e.read_only), hide_passwords:entries.every(e => e.hide_passwords), manage:entries.some(e => e.manage)};
}
const NO_ACCESS = {visible:false, edit:false, view_password:false, manage:false, delete:false};
const FULL_ACCESS = {visible:true, edit:true, view_password:true, manage:true, delete:true};
// An organization item in no shared folder is "Unassigned". Only the Admin Console lists
// it, for owners, admins and custom users who may edit any shared folder, and they may
// do everything with it; the Password Manager pages never list it.
const unassigned = item => item.organization_id !== null && !item.collection_ids.length;
const editsUnassigned = m => m.role === 'owner' || m.role === 'admin' || (m.role === 'custom' && !!m.permissions.edit_any_collection);
// What the account holder, or another member for Infra events, may do with one item.
function itemAccess(data, item, memberId) {
  if (item.organization_id === null) return memberId === undefined ? FULL_ACCESS : NO_ACCESS;
  const org = data.organizations.find(o => o.id === item.organization_id);
  const member = memberId === undefined ? myMember(org) : org.members.find(m => m.id === memberId);
  if (!org.enabled || member?.status !== 'confirmed') return NO_ACCESS;
  if (unassigned(item)) return editsUnassigned(member) ? FULL_ACCESS : NO_ACCESS;
  const grants = org.collections.filter(c => item.collection_ids.includes(c.id)).map(c => collectionAccess(org, c, member.id)).filter(Boolean);
  if (!grants.length) return NO_ACCESS;
  const edit = grants.some(g => !g.read_only), manage = grants.some(g => g.manage);
  return {visible:true, edit, view_password:grants.some(g => !g.hide_passwords), manage,
    delete:edit && (!org.settings.limit_item_deletion || manage)};
}
function needItemAccess(data, item, right, message = DENIED) {
  if (!itemAccess(data, item)[right]) fail('organization_access_denied', message);
}
// Shared folders the account holder can put items into: any level that is not read only.
function writableCollections(org) {
  if (!confirmedIn(org)) return [];
  return org.collections.filter(c => { const a = collectionAccess(org, c); return a && !a.read_only; });
}
module.exports = {LEVELS, DENIED, findOrganization, needConfirmed, collectionAccess, itemAccess, needItemAccess, writableCollections, unassigned};
