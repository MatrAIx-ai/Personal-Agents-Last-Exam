'use strict';
// Who may open each Admin Console area, as the web vault's organization model decides
// it (Admin Console inventory, sections 1.3 and 11). The role is checked before the
// plan, so a plain user is turned away first, and a role that would see the page on a
// larger plan gets the plan's upgrade answer, `plan_required`.
const {fail} = require('../domain-utils.cjs');
const {PLANS, myMember} = require('./plans.cjs');
const {needConfirmed} = require('./access.cjs');
const orgEvents = require('./org-events.cjs');

const DENIED_PAGE = 'Access denied. You do not have permission to view this page.';
const SEATED = ['invited', 'accepted', 'confirmed'];
const isAdmin = m => m.role === 'owner' || m.role === 'admin';
const custom = (m, permission) => m.role === 'custom' && m.permissions[permission];

// The role part of each area's guard, in side navigation order.
const AREAS = [
  {area:'shared_folders', title:'Shared folders', can:m => isAdmin(m) || custom(m, 'edit_any_collection') || custom(m, 'delete_any_collection')},
  {area:'members', title:'Members', can:m => isAdmin(m) || custom(m, 'manage_users') || custom(m, 'manage_reset_password')},
  {area:'groups', title:'Groups', can:m => isAdmin(m) || custom(m, 'manage_groups'),
    ability:'groups', message:'Groups are available to Teams and Enterprise organizations.'},
  {area:'event_logs', title:'Event logs', can:m => isAdmin(m) || custom(m, 'access_event_logs'), ability:'events',
    message:'Event logs are not stored for your organization. Upgrade to a Teams or Enterprise plan to get full access to organization event logs.'},
  {area:'reports', title:'Reports', can:m => isAdmin(m) || custom(m, 'access_reports'), ability:'reports',
    message:'This feature is not available for free organizations. Switch to a paid plan to unlock more features.'},
  {area:'billing', title:'Billing', can:m => m.role === 'owner'},
  {area:'organization_info', title:'Organization info', can:m => m.role === 'owner'},
  {area:'policies', title:'Policies', can:m => isAdmin(m) || custom(m, 'manage_policies'), ability:'policies',
    message:'Policies are available to Enterprise organizations.'},
  {area:'import_export', title:'Import and Export', can:m => isAdmin(m) || custom(m, 'access_import_export')}];
const areaOf = name => AREAS.find(a => a.area === name);
// Full member management, as opposed to the reduced page of "Manage account recovery" alone.
const canManageUsers = m => isAdmin(m) || custom(m, 'manage_users');

function areaAccess(org, me, name) {
  const a = areaOf(name);
  if (!a.can(me)) return 'denied';
  return a.ability && !PLANS[org.plan][a.ability] ? 'plan_required' : 'allowed';
}
// The organization, once the account holder may open `area` in it.
function adminOrganization(data, id, area) {
  const org = needConfirmed(data, id), access = areaAccess(org, myMember(org), area);
  if (access === 'denied') fail('organization_access_denied', DENIED_PAGE);
  if (access === 'plan_required') fail('plan_required', areaOf(area).message);
  return org;
}
// A confirmed member reaches the Admin Console with at least one admin permission.
const reachesAdminConsole = (org, me) => AREAS.some(a => a.can(me));

// Only owners act on owners, and custom members do not act on admins.
const canActOn = (me, target) => me.role === 'owner' || (target.role !== 'owner' && !(me.role === 'custom' && target.role === 'admin'));
const displayName = m => m.name || m.email;
const seated = org => org.members.filter(m => SEATED.includes(m.status)).length;
const hasOtherConfirmedOwner = (org, member) => org.members.some(m => m !== member && m.role === 'owner' && m.status === 'confirmed');

// Revokes a member for not meeting a policy: reason 2 and event 1520 for two-step login,
// reason 4 and event 1521 for single organization membership.
const POLICY_REVOCATION = {0:{reason:2, event:1520}, 3:{reason:4, event:1521}};
function revokeForPolicy(data, org, member, policyType, now) {
  const {reason, event} = POLICY_REVOCATION[policyType];
  Object.assign(member, {revoked_from:member.status, status:'revoked', revocation_reason:reason, revoked_at:now});
  orgEvents.recordMine(data, org, event, {member_id:member.id}, now);
}
module.exports = {DENIED_PAGE, SEATED, AREAS, isAdmin, canManageUsers, areaAccess, adminOrganization, reachesAdminConsole, canActOn, displayName,
  seated, hasOtherConfirmedOwner, revokeForPolicy};
