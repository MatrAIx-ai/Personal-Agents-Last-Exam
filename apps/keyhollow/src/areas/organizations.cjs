'use strict';
// The Admin Console: organization info, members, groups, shared folders, event logs and
// policies, and the Infra events for a member who accepts an invitation or leaves.
// Billing is in billing.cjs. Every tool checks the account holder's role before the
// plan, through src/core/admin.cjs, and records the Event logs page's event types.
const {fail, copy} = require('../domain-utils.cjs');
const {nextId} = require('../core/ids.cjs');
const {stream, draw} = require('../core/random.cjs');
const crypto = require('../core/crypto.cjs');
const {PLANS, myMember, BASE_STORAGE_GB} = require('../core/plans.cjs');
const access = require('../core/access.cjs');
const orgEvents = require('../core/org-events.cjs');
const admin = require('../core/admin.cjs');
const {POLICIES, policyInfo} = require('../core/policies.cjs');
const {validEmail} = require('../core/user.cjs');
const time = require('../time.cjs');
const {checkBilling, addSeats, syntheticCard, nextYear, planPrice, invoice, annualCost} = require('./billing.cjs');
const {needMasterPassword} = require('../core/user.cjs');
const {binding} = require('../core/policies.cjs');
const members = require('../core/members.cjs');
const {accountByEmail, findAccount, sameEmail} = require('../accounts.cjs');
const {dropMember} = members;
const notices = require('../core/notices.cjs');
const {invitationLink} = require('../core/invitations.cjs');
// The server emails each invitation, and again on "Resend invitation". An address with an
// account in the seed reaches that account's owner; any other address reaches nobody in the run.
function sendInvitation(data, org, m, now) {
  const account = accountByEmail(data.seed, m.email);
  notices.record(data, {type:'organization_invitation', at:now, object_type:'organization', object_id:m.id,
    ...notices.TEXTS.organization_invitation(org.name, invitationLink(data, org, m, !!account)),
    to:m.email, account_id:account?.account_id ?? null, person_id:account?.owner_person_id ?? null});
}
const ms = Date.parse;

const ROLES = {owner:'Owner', admin:'Admin', user:'User', custom:'Custom'};
// The custom permission checkboxes, in the dialog's column order.
const PERMISSIONS = ['access_event_logs', 'access_import_export', 'access_reports', 'create_new_collections', 'edit_any_collection',
  'delete_any_collection', 'manage_groups', 'manage_sso', 'manage_policies', 'manage_users', 'manage_reset_password'];
const STATUS_LABELS = {invited:'Invited', accepted:'Needs confirmation', confirmed:null, revoked:'Revoked'};
const REVOCATION_REASONS = ['No reason logged', 'Revoked by an admin', 'Not in compliance with two-step login policy',
  'Declined item transfer to organization', 'Not in compliance with single organization policy'];
// The Members page's status toggle; "All" leaves out revoked members.
const STATUS_FILTERS = {all:m => m.status !== 'revoked', invited:m => m.status === 'invited', needs_confirmation:m => m.status === 'accepted',
  revoked:m => m.status === 'revoked'};
const SETTINGS = {limit_collection_creation:[1610, 1611], limit_collection_deletion:[1612, 1613], limit_item_deletion:[1614, 1615],
  allow_admin_access_all:[1616, 1617]};
const BATCH_LIMIT = 20;
const FIXED_SEATS = ['free', 'families'];
const CUSTOM_PLAN = 'To enable custom permissions the organization must be on an Enterprise 2020 plan.';
const GROUPS_PLAN = admin.AREAS.find(a => a.area === 'groups').message;
const ONE_OWNER = 'Organization must have at least one confirmed owner.';
const PAGE_SIZE = 50;
const MAX_RANGE_DAYS = 367;
const LOCAL_TIME = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/;

const byName = (a, b) => a.name.localeCompare(b.name, 'en', {sensitivity:'base'}) || a.id.localeCompare(b.id);
const lastSegment = name => name.split('/').pop();
const parentOf = name => name.includes('/') ? name.slice(0, name.lastIndexOf('/')) : null;
const isCustom = (m, permission) => m.role === 'custom' && !!m.permissions[permission];
const policyOn = (org, type) => org.policies.some(p => p.type === type && p.enabled);
function findIn(org, list, id, what) {
  const record = org[list].find(r => r.id === id);
  if (!record) fail('not_found', what + ' ' + id + ' does not exist in ' + org.name + '.');
  return record;
}
const findMember = (org, id) => findIn(org, 'members', id, 'Member');
const findGroup = (org, id) => findIn(org, 'groups', id, 'Group');
const findCollection = (org, id) => findIn(org, 'collections', id, 'Shared folder');

// Two-step login and other memberships: the App reads them from the account of a member
// who has one in the seed; for everyone else the member record carries what the server would know.
const twoStepOf = (data, org, m) => members.twoStepOf(data, m);
const inOtherOrganizations = (data, org, m) => members.inOtherOrganizations(data, org, m);
// The server's checks when a member joins, is confirmed or is restored under the
// "Require two-step login" and "Single organization membership" policies.
const POLICY_BLOCKS = {
  accept:['You cannot join this organization until you enable two-step login on your user account.',
    'You may not join this organization until you leave or remove all other organizations.'],
  confirm:['User does not have two-step login enabled.', 'Cannot confirm this member to the organization until they leave or remove all other organizations.'],
  restore:['You cannot restore this user until they enable two-step login on their user account.',
    'You cannot restore this user until they leave or remove all other organizations.']};
function checkMemberPolicies(data, org, m, step) {
  if (admin.isAdmin(m)) return;
  if (policyOn(org, 0) && !twoStepOf(data, org, m)) fail('not_allowed_for_status', POLICY_BLOCKS[step][0]);
  if (policyOn(org, 3) && inOtherOrganizations(data, org, m)) fail('not_allowed_for_status', POLICY_BLOCKS[step][1]);
}

// Shared folder rights (inventory, section 3.2).
const editAny = (org, me) => isCustom(me, 'edit_any_collection') || (admin.isAdmin(me) && org.settings.allow_admin_access_all);
function canEditCollection(org, me, c) {
  if (editAny(org, me)) return true;
  if (admin.isAdmin(me) && !c.access.some(a => a.level === 'manage')) return true;
  return !!access.collectionAccess(org, c)?.manage;
}
function canDeleteCollection(org, me, c) {
  if (isCustom(me, 'delete_any_collection') || (admin.isAdmin(me) && org.settings.allow_admin_access_all)) return true;
  return !!access.collectionAccess(org, c)?.manage && (!org.settings.limit_collection_deletion || admin.isAdmin(me));
}
const canCreateCollection = (org, me) => !org.settings.limit_collection_creation || admin.isAdmin(me) || isCustom(me, 'create_new_collections');
const canViewAllCollections = me => admin.isAdmin(me) || isCustom(me, 'edit_any_collection') || isCustom(me, 'delete_any_collection');
const canViewAccess = (org, me, c) => admin.isAdmin(me) || isCustom(me, 'edit_any_collection') || !!access.collectionAccess(org, c)?.manage;
// CollectionAdminView.canEditGroupAccess: what a group dialog may assign.
const canEditGroupAccess = (org, me, c) => ((admin.isAdmin(me) || isCustom(me, 'manage_groups')) && org.settings.allow_admin_access_all) ||
  canEditCollection(org, me, c);

// ---------- views ----------
// The owner's "Delete organization" dialog lists the items it deletes by type, outside the trash.
const itemCounts = (data, org) => Object.fromEntries(['login', 'note', 'card', 'identity', 'ssh_key']
  .map(t => [t, data.items.filter(i => i.organization_id === org.id && !i.deleted_at && i.type === t).length]));
function organizationView(data, org) {
  const me = myMember(org), plan = PLANS[org.plan];
  return {id:org.id, name:org.name, plan:org.plan, plan_name:plan.name, seats:org.seats, occupied_seats:admin.seated(org), enabled:org.enabled,
    created_at:org.created_at, me:{member_id:me.id, role:me.role, role_label:ROLES[me.role], status:me.status, permissions:PERMISSIONS.filter(p => isCustom(me, p))},
    abilities:{groups:plan.groups, event_logs:plan.events, policies:plan.policies, custom_roles:plan.custom_roles, reports:plan.reports,
      member_access_report:plan.member_access_report, premium_for_members:plan.premium_for_members, max_collections:plan.max_collections, max_seats:plan.max_seats},
    areas:admin.AREAS.map(a => ({area:a.area, title:a.title, access:admin.areaAccess(org, me, a.area)})),
    info:me.role === 'owner' ? {billing_email:org.billing_email, fingerprint_phrase:crypto.fingerprintPhrase('organization:' + org.id), settings:{...org.settings},
      item_counts:itemCounts(data, org)} : null};
}
function memberActions(org, me, m) {
  if (!admin.canManageUsers(me)) return [];
  const self = m.id === me.id, actOn = admin.canActOn(me, m), out = [];
  if (m.status === 'invited') out.push('reinvite');
  if (m.status === 'accepted') out.push('confirm');
  if (actOn) out.push('update');
  if (m.status === 'confirmed' && PLANS[org.plan].events) out.push('event_logs');
  if (m.status === 'revoked' && actOn) out.push('restore');
  if (m.status !== 'revoked' && actOn && !self) out.push('revoke');
  if (actOn && !self) out.push('remove');
  return out;
}
function memberRow(data, org, m) {
  const groups = PLANS[org.plan].groups ? org.groups.filter(g => g.member_ids.includes(m.id)).map(g => ({id:g.id, name:g.name})).sort(byName) : [];
  const collections = org.collections.flatMap(c => c.access.filter(a => a.member_id === m.id)
    .map(a => ({id:c.id, name:c.name, level:a.level, level_label:access.LEVELS[a.level].label}))).sort(byName);
  return {id:m.id, name:m.name, email:m.email, status:m.status, status_label:STATUS_LABELS[m.status], role:m.role, role_label:ROLES[m.role],
    permissions:PERMISSIONS.filter(p => isCustom(m, p)), two_step_enabled:twoStepOf(data, org, m), groups, collections,
    revocation_reason:m.status === 'revoked' ? REVOCATION_REASONS[m.revocation_reason] : null, invited_at:m.invited_at, accepted_at:m.accepted_at,
    confirmed_at:m.confirmed_at, revoked_at:m.revoked_at, me:m === myMember(org), actions:memberActions(org, myMember(org), m),
    // The "Confirm user" dialog shows the member's fingerprint phrase; the App derives it from the member's address.
    fingerprint_phrase:m.status === 'accepted' ? crypto.fingerprintPhrase('member:' + m.email.toLowerCase()) : null};
}
function groupRow(org, g) {
  const members = g.member_ids.map(id => org.members.find(m => m.id === id))
    .map(m => ({id:m.id, name:admin.displayName(m), email:m.email, role:m.role, status:m.status}));
  return {id:g.id, name:g.name, external_id:g.external_id, members,
    collections:org.collections.flatMap(c => c.access.filter(a => a.group_id === g.id)
      .map(a => ({id:c.id, name:c.name, level:a.level, level_label:access.LEVELS[a.level].label}))).sort(byName)};
}
// Access rows as the dialog orders them: groups first, then members, each by name.
function accessRows(org, c) {
  const rows = c.access.map(a => {
    const who = a.group_id ? org.groups.find(g => g.id === a.group_id) : org.members.find(m => m.id === a.member_id);
    return {member_id:a.member_id, group_id:a.group_id, name:a.group_id ? who.name : admin.displayName(who), invited:!a.group_id && who.status === 'invited',
      level:a.level, level_label:access.LEVELS[a.level].label};
  });
  return rows.sort((x, y) => (x.group_id ? 0 : 1) - (y.group_id ? 0 : 1) || x.name.localeCompare(y.name, 'en', {sensitivity:'base'}));
}
function collectionRow(data, org, c) {
  const me = myMember(org), grant = access.collectionAccess(org, c);
  return {id:c.id, name:c.name, display_name:lastSegment(c.name), parent:parentOf(c.name), external_id:c.external_id,
    items:data.items.filter(i => i.organization_id === org.id && !i.deleted_at && i.collection_ids.includes(c.id)).length, pinned:data.pinned_shared_folders.includes(c.id),
    my_access:grant ? {read_only:grant.read_only, hide_passwords:grant.hide_passwords, manage:grant.manage} : null,
    permissions:{edit:canEditCollection(org, me, c), delete:canDeleteCollection(org, me, c), view_access:canViewAccess(org, me, c)},
    access:canViewAccess(org, me, c) ? accessRows(org, c) : null};
}
function policyView(org, info) {
  const p = org.policies.find(x => x.type === info.type);
  // "Manage Send and share" is always saved on; its badge shows whether Send is allowed.
  const on = info.type === 21 ? !!p && !p.data.disable_send : !!p?.enabled;
  return {type:info.type, name:info.name, category:info.category, description:info.description, shown:!info.hidden, hidden_reason:info.hidden ?? null,
    // default_data lets the drawer return an option to its default, such as fill assist's Bitwarden rule set.
    status:on ? 'on' : 'off', enabled:p?.enabled ?? false, data:copy(p?.data ?? info.data), default_data:copy(info.data),
    requires:info.requires === undefined ? null : policyInfo(info.requires).name, revision_date:p?.revision_date ?? null};
}
function eventRow(org, e) {
  const actor = org.members.find(m => m.id === (e.acting_member_id ?? e.member_id));
  return {id:e.id, at:e.at, type:e.type, type_name:orgEvents.TYPES[e.type][0], description:orgEvents.describe(e, org),
    client:e.device_type ? orgEvents.clientName(e.device_type) : 'Unknown', ip_address:e.ip_address, acting_member_id:e.acting_member_id,
    member_name:actor ? admin.displayName(actor) : 'Unknown', member_email:actor?.email ?? null, member_id:e.member_id, item_id:e.item_id,
    collection_id:e.collection_id, group_id:e.group_id, policy_type:e.policy_type, send_id:e.send_id};
}

// ---------- checks shared by several tools ----------
// The role and custom permissions a member may be given by the account holder.
function checkRole(org, me, role, permissions, target) {
  if (!ROLES[role]) fail('invalid_value', 'Member roles are owner, admin, user and custom.');
  if (role === 'custom' && !PLANS[org.plan].custom_roles) fail('plan_required', CUSTOM_PLAN);
  if ((role === 'owner' || target?.role === 'owner') && me.role !== 'owner') fail('organization_access_denied', 'Only an Owner can configure another Owner\'s account.');
  if (me.role === 'custom' && (role === 'admin' || target?.role === 'admin')) fail('organization_access_denied', 'Custom users can not manage Admins or Owners.');
  const given = permissions ?? (target?.role === 'custom' && role === 'custom' ? PERMISSIONS.filter(p => target.permissions[p]) : []);
  for (const p of given) if (!PERMISSIONS.includes(p)) fail('invalid_value', 'Unknown custom permission ' + p + '. Permissions are ' + PERMISSIONS.join(', ') + '.');
  if (role !== 'custom' && permissions?.length) fail('invalid_value', 'Only the Custom role takes custom permissions.');
  const out = Object.fromEntries(PERMISSIONS.map(p => [p, role === 'custom' && given.includes(p)]));
  if (me.role === 'custom' && PERMISSIONS.some(p => out[p] && !me.permissions[p] && !target?.permissions[p])) {
    fail('organization_access_denied', 'Custom users can only grant the same custom permissions that they have.');
  }
  return out;
}
function checkGroupIds(org, ids) {
  if (!ids.length) return [];
  if (!PLANS[org.plan].groups) fail('plan_required', GROUPS_PLAN);
  if (new Set(ids).size !== ids.length) fail('invalid_value', 'A group is listed twice.');
  return ids.map(id => findGroup(org, id).id);
}
// A member's or group's shared folders, as [{collection_id, level}]; `allowed` says which
// folders the account holder may assign.
function checkFolders(org, list, allowed) {
  const seen = new Set();
  return list.map(entry => {
    const c = findCollection(org, entry.collection_id);
    if (!access.LEVELS[entry.level]) fail('invalid_value', 'Permission levels are ' + Object.keys(access.LEVELS).join(', ') + '.');
    if (seen.has(c.id)) fail('invalid_value', 'Shared folder ' + c.id + ' is listed twice.');
    seen.add(c.id);
    if (!allowed(c)) fail('organization_access_denied', 'You can only assign shared folders you manage.');
    return {collection:c, level:entry.level};
  });
}
// Replaces one member's or group's entries in the folders `editable` allows; others stay.
function setAccess(org, key, id, entries, editable) {
  for (const c of org.collections) {
    if (!editable(c)) continue;
    const wanted = entries.find(e => e.collection === c);
    c.access = c.access.filter(a => a[key] !== id);
    if (wanted) c.access.push({member_id:key === 'member_id' ? id : null, group_id:key === 'group_id' ? id : null, level:wanted.level});
  }
}
function setMemberGroups(org, memberId, groupIds) {
  for (const g of org.groups) {
    const has = g.member_ids.includes(memberId), want = groupIds.includes(g.id);
    if (want && !has) g.member_ids.push(memberId);
    if (!want && has) g.member_ids = g.member_ids.filter(id => id !== memberId);
  }
}
// The seat check before an invitation or a restore (inventory, section 4.4). Teams and
// Enterprise add seats on their own, up to the owner's seat limit.
function needSeats(data, org, me, count, action, now) {
  const free = org.seats - admin.seated(org);
  if (count <= free) return;
  if (!FIXED_SEATS.includes(org.plan)) { addSeats(data, org, count - free, now); return; }
  const plan = PLANS[org.plan].name;
  if (action === 'restore') {
    fail('plan_required', `${plan} organizations may have up to ${org.seats} members. ` +
      (me.role === 'owner' ? 'Upgrade your plan to restore this member\'s access.' : 'Contact your organization owner to upgrade.'));
  }
  if (free > 0) fail('invalid_value', `Only ${free} seats remain. Remove an email address, or upgrade your plan.`);
  fail('plan_required', `Seat limit of ${org.seats} has been reached. ` + (me.role === 'owner' ? 'Upgrade your plan to invite more members.'
    : 'Contact your organization owner to upgrade the plan.'));
}
// The member the account holder may act on, with the row menu's rules. `action` names a
// step the server refuses on one's own membership, in its words.
function target(org, id, action) {
  const me = myMember(org), m = findMember(org, id);
  if (action && m.id === me.id) fail('not_allowed_for_status', `You cannot ${action} yourself.`);
  if (!admin.canActOn(me, m)) fail('organization_access_denied', m.role === 'owner' ? 'Only an Owner can configure another Owner\'s account.' : 'Custom users can not manage Admins or Owners.');
  return m;
}
const manageUsers = (data, id) => {
  const org = admin.adminOrganization(data, id, 'members');
  if (!admin.canManageUsers(myMember(org))) fail('organization_access_denied', access.DENIED);
  return org;
};
const lastOwner = (org, m) => m.role === 'owner' && m.status === 'confirmed' && !admin.hasOtherConfirmedOwner(org, m);

// Shared folder names: "Nest shared folder under" picks a parent by its full name.
function folderName(org, me, args, current) {
  const name = args.name !== undefined ? String(args.name ?? '').trim() : current ? lastSegment(current.name) : '';
  if (!name) fail('invalid_value', 'Name: Input is required.');
  if (name.includes('/')) fail('invalid_value', 'The following characters are not allowed: /');
  const parent = args.parent !== undefined ? args.parent : current ? parentOf(current.name) : null;
  // A folder keeps its parent as it is, even one that no longer exists, as the dialog lists it.
  if (parent !== null && !(current && parent === parentOf(current.name))) {
    const p = org.collections.find(c => c.name === parent);
    if (!p) fail('not_found', 'Shared folder ' + parent + ' does not exist in ' + org.name + '.');
    if (current && (p === current || p.name.startsWith(current.name + '/'))) fail('invalid_value', 'A shared folder cannot be nested under itself.');
    if (!editAny(org, me) && !access.collectionAccess(org, p)?.manage) fail('organization_access_denied', 'You can only nest a shared folder under one you manage.');
  }
  return parent === null ? name : parent + '/' + name;
}
function checkFolderAccess(org, list) {
  const keys = new Set();
  const out = list.map(a => {
    const member_id = a.member_id ?? null, group_id = a.group_id ?? null;
    if ((member_id === null) === (group_id === null)) fail('invalid_value', 'Each access entry names one member or one group.');
    if (member_id !== null) findMember(org, member_id);
    if (group_id !== null) { if (!PLANS[org.plan].groups) fail('plan_required', GROUPS_PLAN); findGroup(org, group_id); }
    if (!access.LEVELS[a.level]) fail('invalid_value', 'Permission levels are ' + Object.keys(access.LEVELS).join(', ') + '.');
    if (keys.has(member_id ?? group_id)) fail('invalid_value', (member_id ?? group_id) + ' is listed twice.');
    keys.add(member_id ?? group_id);
    return {member_id, group_id, level:a.level};
  });
  if (!org.settings.allow_admin_access_all && !out.some(a => a.level === 'manage')) fail('invalid_value', 'At least one member or group must have can manage permission.');
  return out;
}

// ---------- policies ----------
const flag = (d, key) => { if (typeof d[key] !== 'boolean') fail('invalid_value', key + ' is true or false.'); };
function range(d, key, min, max, nullable = true) {
  if (d[key] === null && nullable) return;
  if (!Number.isInteger(d[key])) fail('invalid_value', key + ': Input is required.');
  if (d[key] < min) fail('invalid_value', `Input value must be at least ${min}.`);
  if (d[key] > max) fail('invalid_value', `Input value must not exceed ${max}.`);
}
const oneOf = (d, key, values, message) => { if (!values.includes(d[key])) fail('invalid_value', message ?? key + ' is one of ' + values.join(', ') + '.'); };
const text = (value, max, message) => {
  const t = typeof value === 'string' ? value.trim() : value == null ? '' : fail('invalid_value', message);
  if ([...t].length > max) fail('invalid_value', message);
  return t || null;
};
const DELETION_HOURS = [1, 24, 48, 72, 168, 336, 720];
// Checks one policy's options against its form's rules and returns them complete, as stored.
function checkPolicyData(type, input, enabled) {
  const info = policyInfo(type), d = {...copy(info.data), ...(input ?? {})};
  for (const key of Object.keys(input ?? {})) if (!(key in info.data)) fail('invalid_value', `The ${info.name} policy has no option ${key}.`);
  switch (type) {
    case 1:
      for (const k of ['enforce_on_login', 'require_upper', 'require_lower', 'require_numbers', 'require_special']) flag(d, k);
      range(d, 'min_complexity', 0, 4); range(d, 'min_length', 12, 128, false);
      break;
    case 2:
      oneOf(d, 'override_password_type', [null, 'password', 'passphrase']);
      range(d, 'min_length', 5, 128); range(d, 'min_numbers', 0, 9); range(d, 'min_special', 0, 9); range(d, 'min_number_words', 3, 20);
      for (const k of ['use_upper', 'use_lower', 'use_numbers', 'use_special', 'capitalize', 'include_number']) flag(d, k);
      break;
    case 5:
      // The checkbox needs the My items ability, which Keyhollow's organizations do not have, so it saves as false.
      if (d.enable_individual_items_transfer !== false) fail('invalid_value', 'Prompting members to move their items needs the My items ability, which this organization does not have.');
      break;
    case 8:
      flag(d, 'auto_enroll_enabled');
      if (!enabled) d.auto_enroll_enabled = false;
      break;
    case 9:
      if (enabled && d.type === null) fail('invalid_value', 'Maximum allowed timeout is required.');
      oneOf(d, 'type', [null, 'immediately', 'custom', 'on_system_lock', 'on_app_restart', 'never']);
      oneOf(d, 'action', [null, 'lock', 'logout']);
      // Other types keep 480 minutes, as the web vault saves them for older clients.
      if (d.type === 'custom') { if (!Number.isInteger(d.minutes) || d.minutes <= 0) fail('invalid_value', 'Time is invalid. Change at least one value.'); }
      else d.minutes = d.type === null ? null : 480;
      break;
    case 12:
      d.idp_host = text(d.idp_host, 2000, 'Identity provider host is text.');
      break;
    case 16:
      oneOf(d, 'uri_match_detection', ['domain', 'host', 'exact', 'never'], 'Please select a valid URI match detection option.');
      break;
    case 20:
      if (!enabled) return copy(info.data);
      d.header = text(d.header, 40, 'Enter a header under 40 characters.');
      if (!text(d.description, 1e9, 'Enter a description.')) fail('invalid_value', 'Enter a description.');
      d.description = text(d.description, 250, 'Enter a description under 250 characters.');
      d.button_text = text(d.button_text, 20, 'Create a button that\'s under 20 characters.');
      if (d.button_text && !d.header) fail('invalid_value', 'You must enter a header to create a button.');
      flag(d, 'show_after_every_login');
      break;
    case 21: {
      for (const k of ['disable_send', 'disable_hide_email']) flag(d, k);
      if (!Array.isArray(d.allowed_send_types) || !d.allowed_send_types.length || d.allowed_send_types.some(t => !['text', 'file'].includes(t)) ||
        new Set(d.allowed_send_types).size !== d.allowed_send_types.length) fail('invalid_value', 'Send types: choose text, file or both.');
      oneOf(d, 'who_can_access', ['any', 'password', 'email_verification']);
      d.allowed_domains = d.who_can_access === 'email_verification' ? text(d.allowed_domains, 2000, 'One or more domains are invalid') : null;
      if (d.allowed_domains && d.allowed_domains.split(',').map(s => s.trim()).filter(Boolean).some(s => !/^[^\s@]+\.[^\s@.]+$/.test(s))) {
        fail('invalid_value', 'One or more domains are invalid');
      }
      oneOf(d, 'deletion_hours', [null, ...DELETION_HOURS]);
      break;
    }
    case 22: {
      const url = typeof d.rules_url === 'string' ? d.rules_url.trim().replace(/\/+$/, '') : '';
      let ok = false;
      try { ok = new URL(url).protocol === 'https:' && url.length > 'https://'.length; } catch { ok = false; }
      if (!ok) fail('invalid_value', 'Enter a valid URL for a custom rule set.');
      d.rules_url = url;
      break;
    }
    case 23:
      oneOf(d, 'shortcut_option', ['default', 'custom']);
      flag(d, 'always_ask_before_filling');
      if (!Array.isArray(d.default_keyboard_shortcut) || d.default_keyboard_shortcut.some(k => typeof k !== 'string')) fail('invalid_value', 'The shortcut is a list of keys.');
      break;
    default:
  }
  return d;
}
// Turning on "Require two-step login" or "Single organization membership" revokes
// the members who do not meet it, as the server does; owners and admins are exempt.
function revokeNonCompliant(data, org, type, now) {
  const breaks = type === 0 ? m => !twoStepOf(data, org, m) : m => inOtherOrganizations(data, org, m);
  const out = [];
  for (const m of org.members) {
    if (!['accepted', 'confirmed'].includes(m.status) || admin.isAdmin(m) || !breaks(m)) continue;
    admin.revokeForPolicy(data, org, m, type, now);
    out.push(m.id);
  }
  return out;
}

// ---------- event log range ----------
function eventRange(data, args, now) {
  const zone = data.account.time_zone, today = time.localDate(now, zone);
  const at = (value, date, clock) => {
    if (value === undefined) return time.fromLocal(date, clock, zone);
    const m = LOCAL_TIME.exec(String(value));
    const out = m && time.validDate(m[1]) && Number(m[2].slice(0, 2)) < 24 && Number(m[2].slice(3)) < 60 ? time.fromLocal(m[1], m[2] + ':00', zone) : NaN;
    if (!Number.isFinite(out)) fail('invalid_value', 'Invalid date range.');
    return out;
  };
  // The end minute counts in full, as the page appends ":59.999".
  const start = at(args.start, time.shiftDate(today, -30), '00:00:00'), end = at(args.end, today, '23:59:00') + 59999;
  if (end < start) fail('invalid_value', 'Invalid date range.');
  if (end - start > MAX_RANGE_DAYS * 86400000) fail('invalid_value', 'Date range must be < 367 days.');
  return {start, end, zone};
}

const ALPHANUMERIC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
// The public API belongs to Teams and Enterprise; its key is on Organization info, which only owners reach.
function apiKeyOrganization(data, args) {
  const org = admin.adminOrganization(data, args.organization_id, 'organization_info');
  if (!['teams', 'enterprise'].includes(org.plan)) fail('plan_required', 'The public API is part of the Teams and Enterprise plans.');
  needMasterPassword(data, args.master_password);
  return org;
}
// A read cannot store a key, so a key never rotated is drawn from its own label, without the counter.
const orgApiKey = (data, org) => ({client_id:'organization.' + org.id,
  client_secret:org.api_key?.client_secret ?? crypto.randomText(stream(data.random_seed, 'organization-api-key:' + org.id), 30, ALPHANUMERIC),
  scope:'api.organization', grant_type:'client_credentials', rotated_at:org.api_key?.rotated_at ?? null});

const READS = {
  'keyhollow.organization.api_key.view'(ctx, data, args) {
    return {api_key:orgApiKey(data, apiKeyOrganization(data, args))};
  },
  'keyhollow.organization.get'(ctx, data, args) {
    const org = access.needConfirmed(data, args.organization_id);
    if (!admin.reachesAdminConsole(org, myMember(org))) fail('organization_access_denied', admin.DENIED_PAGE);
    return {organization:organizationView(data, org)};
  },
  'keyhollow.members.list'(ctx, data, args) {
    const org = admin.adminOrganization(data, args.organization_id, 'members'), me = myMember(org);
    const status = args.status ?? 'all', controls = admin.canManageUsers(me);
    if (!STATUS_FILTERS[status]) fail('invalid_value', 'Status is one of ' + Object.keys(STATUS_FILTERS).join(', ') + '.');
    // Without user management controls the page always shows the "All" view.
    const shown = controls ? status : 'all', search = String(args.search ?? '').trim().toLowerCase();
    const rows = org.members.filter(STATUS_FILTERS[shown]).filter(m => !search || [m.email, m.id, m.name ?? ''].some(v => v.toLowerCase().includes(search)))
      .sort((a, b) => a.email.localeCompare(b.email, 'en', {sensitivity:'base'})).map(m => memberRow(data, org, m));
    const count = f => org.members.filter(f).length, confirmed = count(m => m.status === 'confirmed');
    return {organization_id:org.id, status_filter:shown, members:rows, counts:Object.fromEntries(Object.entries(STATUS_FILTERS).map(([k, f]) => [k, count(f)])),
      seats:{total:org.seats, occupied:admin.seated(org)}, user_management:controls,
      confirm_banner:rows.length > 0 && count(STATUS_FILTERS.all) > 1 && confirmed >= 1 && confirmed < 3 && count(m => m.status === 'accepted') >= 1};
  },
  'keyhollow.groups.list'(ctx, data, args) {
    const org = admin.adminOrganization(data, args.organization_id, 'groups'), search = String(args.search ?? '').trim().toLowerCase();
    return {organization_id:org.id, groups:org.groups.filter(g => !search || g.name.toLowerCase().includes(search) || g.id.toLowerCase().includes(search))
      .sort(byName).map(g => groupRow(org, g))};
  },
  'keyhollow.collections.list'(ctx, data, args) {
    const org = access.needConfirmed(data, args.organization_id), me = myMember(org), search = String(args.search ?? '').trim().toLowerCase();
    // Owners, admins and custom members who edit or delete any shared folder see them all; others see their own.
    const all = canViewAllCollections(me);
    const rows = org.collections.filter(c => (all || access.collectionAccess(org, c)) && (!search || c.name.toLowerCase().includes(search)))
      .sort(byName).map(c => collectionRow(data, org, c));
    return {organization_id:org.id, all_shared_folders:all, can_create:canCreateCollection(org, me), collections:rows};
  },
  'keyhollow.events.list'(ctx, data, args) {
    const org = admin.adminOrganization(data, args.organization_id, 'event_logs'), {start, end, zone} = eventRange(data, args, ctx.virtual_now);
    if (args.member_id !== undefined) findMember(org, args.member_id);
    const number = e => Number(e.id.slice(6));
    const rows = org.events.filter(e => ms(e.at) >= start && ms(e.at) <= end && (args.member_id === undefined || e.acting_member_id === args.member_id) &&
      (args.item_id === undefined || e.item_id === args.item_id) && (args.send_id === undefined || e.send_id === args.send_id))
      .sort((a, b) => ms(b.at) - ms(a.at) || number(b) - number(a));
    let from = 0;
    if (args.continuation_token !== undefined) {
      from = rows.findIndex(e => e.id === args.continuation_token) + 1;
      if (!from) fail('invalid_value', 'The continuation token does not belong to this date range.');
    }
    const page = rows.slice(from, from + PAGE_SIZE);
    return {organization_id:org.id, start:time.iso(start, zone), end:time.iso(end, zone), events:page.map(e => eventRow(org, e)),
      continuation_token:from + PAGE_SIZE < rows.length ? page.at(-1).id : null};
  },
  'keyhollow.policies.list'(ctx, data, args) {
    const org = admin.adminOrganization(data, args.organization_id, 'policies');
    return {organization_id:org.id, policies:POLICIES.map(info => policyView(org, info))};
  }
};

const WRITES = {
  'keyhollow.organization.update'(ctx, data, args) {
    const org = admin.adminOrganization(data, args.organization_id, 'organization_info'), now = ctx.virtual_now;
    let info = false;
    if (args.name !== undefined) {
      const name = String(args.name ?? '').trim();
      if (!name) fail('invalid_value', 'Organization name: Input is required.');
      if ([...name].length > 50) fail('invalid_value', 'Input must not exceed 50 characters in length.');
      info ||= name !== org.name;
      org.name = name;
    }
    if (args.billing_email !== undefined) {
      const email = String(args.billing_email ?? '').trim();
      if (!validEmail(email)) fail('invalid_value', 'Input is not an email address.');
      info ||= email !== org.billing_email;
      org.billing_email = email;
    }
    const changed = Object.entries(args.settings ?? {}).filter(([key, value]) => {
      if (!SETTINGS[key] || typeof value !== 'boolean') fail('invalid_value', 'Shared folder settings are ' + Object.keys(SETTINGS).join(', ') + ', each true or false.');
      return org.settings[key] !== value;
    });
    if (!info && !changed.length) fail('invalid_value', 'The update changes nothing.');
    if (info) orgEvents.recordMine(data, org, 1600, {}, now);
    for (const [key, value] of changed) { org.settings[key] = value; orgEvents.recordMine(data, org, SETTINGS[key][value ? 0 : 1], {}, now); }
    const message = [info && 'Organization saved', changed.length && 'Updated shared folder management setting'].filter(Boolean).join('. ');
    return {organization:organizationView(data, org), message};
  },
  'keyhollow.organization.leave'(ctx, data, args) {
    const org = access.findOrganization(data, args.organization_id), me = myMember(org);
    if (!['accepted', 'confirmed', 'revoked'].includes(me.status)) fail('not_allowed_for_status', 'You have not joined ' + org.name + ' yet.');
    if (lastOwner(org, me)) fail('not_allowed_for_status', ONE_OWNER);
    // The organization and its items leave the account's view and stay for the other members.
    const removed = data.items.filter(i => i.organization_id === org.id).map(i => i.id);
    dropMember(data, org, me);
    orgEvents.record(data, org, 1516, {acting_member_id:me.id, member_id:me.id}, ctx.virtual_now);
    return {organization_id:org.id, removed_item_ids:removed, message:'You left the organization'};
  },
  // "Add plan" (New organization) and "Start free Families trial": the signed-in account
  // creates an organization and becomes its confirmed owner, with a Default collection it
  // manages, as the server creates one. A paid plan starts its free trial, so the card is
  // kept and charged only when the trial ends.
  'keyhollow.organization.create'(ctx, data, args) {
    const now = ctx.virtual_now, plan = args.plan ?? 'free';
    if (!PLANS[plan]) fail('invalid_value', 'Plans are free, families, teams and enterprise.');
    const name = String(args.name ?? '').trim(), email = String(args.billing_email ?? '').trim();
    if (!name) fail('invalid_value', 'Vault name: Input is required.');
    if ([...name].length > 50) fail('invalid_value', 'Vault name: Input must not exceed 50 characters in length.');
    if (!email) fail('invalid_value', 'Billing email: Input is required.');
    if (!validEmail(email)) fail('invalid_value', 'Input is not an email address.');
    if (binding(data, 3).length) {
      fail('not_allowed_for_status', 'Your current organization has a policy that does not allow you to join more than one organization. Please contact your organization admins or sign up from a different Bitwarden account.');
    }
    if (plan === 'free' && data.organizations.some(o => o.plan === 'free' && myMember(o).role === 'owner' && myMember(o).status === 'confirmed')) {
      fail('not_allowed_for_status', 'You can only be an admin of one free organization.');
    }
    const price = planPrice(data, plan), perUser = price.price_basis === 'per_user';
    const seats = plan === 'free' ? PLANS.free.max_seats : plan === 'families' ? PLANS.families.max_seats : args.seats ?? 1;
    if (perUser && (!Number.isInteger(seats) || seats < 1 || seats > 100000)) fail('invalid_value', 'User seats: Input value must be at least 1.');
    const storage = args.additional_storage_gb ?? 0;
    if (!Number.isInteger(storage) || storage < 0) fail('invalid_value', 'Additional storage (GB): Input value must be at least 0.');
    if (storage > 99 || (plan === 'free' && storage)) fail('invalid_value', plan === 'free' ? 'Free organizations have no file storage.' : 'Input value must not exceed 99.');
    let method = null, subscription = null;
    if (plan !== 'free') {
      if (!args.payment_method) fail('invalid_value', 'Payment method: Input is required.');
      method = syntheticCard(args.payment_method, now, data.account.time_zone);
      const today = time.localDate(now, data.account.time_zone), trial = price.trial_days ?? 0;
      subscription = {status:trial ? 'trialing' : 'active', started_at:now, renews_on:trial ? time.shiftDate(today, trial) : nextYear(today),
        canceled_at:null, cancel_reason:null, cancel_feedback:null, interval:'annually', storage_gb:BASE_STORAGE_GB + storage, seat_limit:null};
    }
    const id = nextId(data, 'organization'), a = data.scope.rec;
    const owner = {id:nextId(data, 'member'), person_id:a.owner_person_id, account_id:a.account_id, name:a.account.name, email:a.account.email, role:'owner',
      permissions:Object.fromEntries(PERMISSIONS.map(p => [p, false])), status:'confirmed', revoked_from:null, revocation_reason:null, two_step_enabled:false,
      in_other_organizations:null, invited_at:now, accepted_at:now, confirmed_at:now, revoked_at:null};
    const org = {id, name, billing_email:email, plan, seats, enabled:true, created_at:now,
      settings:{allow_admin_access_all:true, limit_collection_creation:false, limit_collection_deletion:false, limit_item_deletion:false},
      subscription, billing:{payment_method:method, credit_cents:0, invoices:[], transactions:[]},
      members:[owner], groups:[], collections:[{id:nextId(data, 'collection'), name:'Default collection', external_id:null,
        access:[{member_id:owner.id, group_id:null, level:'manage'}]}], policies:[], events:[], items:[]};
    data.organizations.push(org);
    // A plan without a free trial is charged at once for its first year.
    if (subscription?.status === 'active') invoice(data, org.billing, now, annualCost(data, org), price.name + ' plan, annual');
    return {organization:organizationView(data, org), message:'Your new organization is ready to go!'};
  },
  // "Delete organization" in the danger zone: the owner confirms with the master password,
  // and the organization goes with its items, members, shared folders and event logs. The
  // members' accounts stay; they are no longer associated with it.
  'keyhollow.organization.delete'(ctx, data, args) {
    const org = admin.adminOrganization(data, args.organization_id, 'organization_info');
    needMasterPassword(data, args.master_password);
    data.organizations = data.organizations.filter(o => o !== org);
    data.items = data.items.filter(i => i.organization_id !== org.id);
    return {id:org.id, message:'The organization and all associated data has been deleted.'};
  },
  'keyhollow.organization.api_key.rotate'(ctx, data, args) {
    const org = apiKeyOrganization(data, args);
    org.api_key = {client_secret:crypto.randomText(draw(data, 'organization-api-key'), 30, ALPHANUMERIC), rotated_at:ctx.virtual_now};
    return {api_key:orgApiKey(data, org)};
  },
  // "Purge vault" in the danger zone: every item of the organization is deleted for good.
  'keyhollow.organization.purge_vault'(ctx, data, args) {
    const org = admin.adminOrganization(data, args.organization_id, 'organization_info');
    needMasterPassword(data, args.master_password);
    const removed = data.items.filter(i => i.organization_id === org.id).length;
    data.items = data.items.filter(i => i.organization_id !== org.id);
    orgEvents.recordMine(data, org, 1601, {}, ctx.virtual_now);
    return {organization_id:org.id, deleted_items:removed, message:'Vault purged.'};
  },
  // "Pin to sidebar" and "Unpin from sidebar" on a shared folder. The web vault keeps pins
  // on the device; Keyhollow keeps them in the account's own state, as the pages keep
  // nothing in browser storage.
  'keyhollow.collection.pin'(ctx, data, args) {
    const org = access.needConfirmed(data, args.organization_id), c = findCollection(org, args.id);
    if (!canViewAllCollections(myMember(org)) && !access.collectionAccess(org, c)) fail('organization_access_denied', 'You cannot reach this shared folder.');
    const pinned = data.pinned_shared_folders.includes(c.id);
    if (pinned === !!args.pinned) fail('not_allowed_for_status', args.pinned ? 'This shared folder is already pinned.' : 'This shared folder is not pinned.');
    data.pinned_shared_folders = args.pinned ? [...data.pinned_shared_folders, c.id] : data.pinned_shared_folders.filter(id => id !== c.id);
    return {pinned_shared_folders:[...data.pinned_shared_folders], message:args.pinned ? 'Pinned to sidebar' : 'Unpinned from sidebar'};
  },
  'keyhollow.member.invite'(ctx, data, args) {
    const org = manageUsers(data, args.organization_id), me = myMember(org), now = ctx.virtual_now;
    const emails = (args.emails ?? []).map(e => String(e).trim()).filter(Boolean);
    if (!emails.length) fail('invalid_value', 'Email: Input is required.');
    if (emails.some(e => !validEmail(e))) fail('invalid_value', '1 or more emails are invalid');
    const known = new Map(org.members.map(m => [m.email.toLowerCase(), m]));
    if (emails.some(e => known.get(e.toLowerCase())?.status === 'revoked')) fail('invalid_value', '1 or more emails belong to revoked members. Restore their access to reinvite.');
    // Duplicate addresses count once, in the form first typed.
    const fresh = [];
    for (const e of emails) if (!known.has(e.toLowerCase()) && !fresh.some(x => x.toLowerCase() === e.toLowerCase())) fresh.push(e);
    if (!fresh.length) fail('invalid_value', 'Every email already belongs to a member of ' + org.name + '.');
    if (fresh.length > BATCH_LIMIT) fail('invalid_value', `You can only submit up to ${BATCH_LIMIT} emails at a time`);
    const role = args.member_role ?? 'user', permissions = checkRole(org, me, role, args.permissions);
    const groups = checkGroupIds(org, args.group_ids ?? []), folders = checkFolders(org, args.collections ?? [], c => canEditCollection(org, me, c));
    needSeats(data, org, me, fresh.length, 'invite', now);
    const invited = fresh.map(email => {
      const m = {id:nextId(data, 'member'), person_id:null, account_id:null, name:null, email, role, permissions:{...permissions}, status:'invited', revoked_from:null,
        revocation_reason:null, two_step_enabled:false, in_other_organizations:false, invited_at:now, accepted_at:null, confirmed_at:null, revoked_at:null};
      org.members.push(m);
      setMemberGroups(org, m.id, groups);
      setAccess(org, 'member_id', m.id, folders, c => folders.some(f => f.collection === c));
      orgEvents.recordMine(data, org, 1500, {member_id:m.id}, now);
      sendInvitation(data, org, m, now);
      return m;
    });
    return {members:invited.map(m => memberRow(data, org, m)), skipped_emails:emails.filter(e => known.has(e.toLowerCase())), message:'User(s) invited'};
  },
  'keyhollow.member.reinvite'(ctx, data, args) {
    const org = manageUsers(data, args.organization_id), m = findMember(org, args.id);
    if (m.status !== 'invited') fail('not_allowed_for_status', 'Only an invited member can be sent the invitation again.');
    orgEvents.recordMine(data, org, 1528, {member_id:m.id}, ctx.virtual_now);
    sendInvitation(data, org, m, ctx.virtual_now);
    return {member:memberRow(data, org, m), message:admin.displayName(m) + ' reinvited'};
  },
  'keyhollow.member.confirm'(ctx, data, args) {
    const org = manageUsers(data, args.organization_id), m = findMember(org, args.id);
    if (m.status !== 'accepted') fail('not_allowed_for_status', 'Only a member who has accepted the invitation can be confirmed.');
    checkMemberPolicies(data, org, m, 'confirm');
    Object.assign(m, {status:'confirmed', confirmed_at:ctx.virtual_now});
    orgEvents.recordMine(data, org, 1501, {member_id:m.id}, ctx.virtual_now);
    return {member:memberRow(data, org, m), message:admin.displayName(m) + ' confirmed.'};
  },
  'keyhollow.member.update'(ctx, data, args) {
    const org = manageUsers(data, args.organization_id), me = myMember(org), m = target(org, args.id), now = ctx.virtual_now;
    if (args.member_role === undefined && args.permissions === undefined && args.group_ids === undefined && args.collections === undefined) {
      fail('invalid_value', 'Give a role, permissions, groups or shared folders to change.');
    }
    const self = m.id === me.id, ownAccess = self && !org.settings.allow_admin_access_all;
    const role = args.member_role ?? m.role, permissions = checkRole(org, me, role, args.permissions, m);
    if (m.role === 'owner' && role !== 'owner' && lastOwner(org, m)) fail('not_allowed_for_status', ONE_OWNER);
    const groupsBefore = org.groups.filter(g => g.member_ids.includes(m.id)).map(g => g.id).sort();
    const accessBefore = JSON.stringify(org.collections.map(c => c.access.filter(a => a.member_id === m.id)));
    if (args.group_ids !== undefined) {
      const groups = checkGroupIds(org, args.group_ids);
      if (ownAccess && groups.some(id => !groupsBefore.includes(id))) fail('organization_access_denied', 'You cannot add yourself to groups.');
      setMemberGroups(org, m.id, groups);
    }
    if (args.collections !== undefined) {
      if (ownAccess) fail('organization_access_denied', 'You cannot add yourself to shared folders.');
      const editable = c => canEditCollection(org, me, c);
      setAccess(org, 'member_id', m.id, checkFolders(org, args.collections, editable), editable);
    }
    const roleChanged = role !== m.role || JSON.stringify(permissions) !== JSON.stringify(m.permissions);
    Object.assign(m, {role, permissions});
    const groupsChanged = JSON.stringify(org.groups.filter(g => g.member_ids.includes(m.id)).map(g => g.id).sort()) !== JSON.stringify(groupsBefore);
    const accessChanged = JSON.stringify(org.collections.map(c => c.access.filter(a => a.member_id === m.id))) !== accessBefore;
    if (!roleChanged && !groupsChanged && !accessChanged) fail('invalid_value', 'The update changes nothing.');
    if (roleChanged || accessChanged) orgEvents.recordMine(data, org, 1502, {member_id:m.id}, now);
    if (groupsChanged) orgEvents.recordMine(data, org, 1504, {member_id:m.id}, now);
    return {member:memberRow(data, org, m), message:'Edited user ' + admin.displayName(m) + '.'};
  },
  'keyhollow.member.revoke'(ctx, data, args) {
    const org = manageUsers(data, args.organization_id), m = target(org, args.id, 'revoke'), now = ctx.virtual_now;
    if (m.status === 'revoked') fail('not_allowed_for_status', 'This member\'s access is already revoked.');
    if (lastOwner(org, m)) fail('not_allowed_for_status', ONE_OWNER);
    Object.assign(m, {revoked_from:m.status, status:'revoked', revocation_reason:1, revoked_at:now});
    orgEvents.recordMine(data, org, 1511, {member_id:m.id}, now);
    return {member:memberRow(data, org, m), message:'Revoked organization access for ' + admin.displayName(m) + '.'};
  },
  'keyhollow.member.restore'(ctx, data, args) {
    const org = manageUsers(data, args.organization_id), m = target(org, args.id, 'restore'), now = ctx.virtual_now;
    if (m.status !== 'revoked') fail('not_allowed_for_status', 'Only a revoked member can be restored.');
    // A member who has an account is checked against the policies; an invitation is not.
    if (m.revoked_from !== 'invited') checkMemberPolicies(data, org, {...m, status:m.revoked_from}, 'restore');
    needSeats(data, org, myMember(org), 1, 'restore', now);
    Object.assign(m, {status:m.revoked_from, revoked_from:null, revocation_reason:null, revoked_at:null});
    orgEvents.recordMine(data, org, 1512, {member_id:m.id}, now);
    return {member:memberRow(data, org, m), message:'Restored organization access for ' + admin.displayName(m) + '.'};
  },
  'keyhollow.member.remove'(ctx, data, args) {
    const org = manageUsers(data, args.organization_id), m = target(org, args.id, 'remove'), now = ctx.virtual_now;
    if (lastOwner(org, m)) fail('not_allowed_for_status', ONE_OWNER);
    dropMember(data, org, m);
    orgEvents.recordMine(data, org, 1503, {member_id:m.id}, now);
    return {id:m.id, message:'Removed user ' + admin.displayName(m) + '.'};
  },
  'keyhollow.group.create'(ctx, data, args) {
    const org = admin.adminOrganization(data, args.organization_id, 'groups'), me = myMember(org), now = ctx.virtual_now;
    const name = groupName(args.name), members = memberIds(org, args.member_ids ?? []);
    const folders = checkFolders(org, args.collections ?? [], c => canEditGroupAccess(org, me, c));
    const group = {id:nextId(data, 'group'), name, external_id:null, member_ids:members};
    org.groups.push(group);
    setAccess(org, 'group_id', group.id, folders, c => folders.some(f => f.collection === c));
    orgEvents.recordMine(data, org, 1400, {group_id:group.id}, now);
    for (const id of group.member_ids) orgEvents.recordMine(data, org, 1504, {member_id:id}, now);
    return {group:groupRow(org, group), message:'Group created'};
  },
  'keyhollow.group.update'(ctx, data, args) {
    const org = admin.adminOrganization(data, args.organization_id, 'groups'), me = myMember(org), g = findGroup(org, args.id), now = ctx.virtual_now;
    if (args.name === undefined && args.member_ids === undefined && args.collections === undefined) fail('invalid_value', 'Give a name, members or shared folders to change.');
    const before = JSON.stringify(groupRow(org, g)), oldMembers = [...g.member_ids];
    if (args.name !== undefined) g.name = groupName(args.name);
    if (args.member_ids !== undefined) {
      const ids = memberIds(org, args.member_ids);
      if (!org.settings.allow_admin_access_all && ids.includes(me.id) && !oldMembers.includes(me.id)) fail('organization_access_denied', 'You cannot add yourself to groups.');
      g.member_ids = ids;
    }
    // Folders the account holder may not assign keep the group's existing access.
    const assignable = c => canEditGroupAccess(org, me, c);
    if (args.collections !== undefined) setAccess(org, 'group_id', g.id, checkFolders(org, args.collections, assignable), assignable);
    if (JSON.stringify(groupRow(org, g)) === before) fail('invalid_value', 'The update changes nothing.');
    orgEvents.recordMine(data, org, 1401, {group_id:g.id}, now);
    const moved = [...g.member_ids.filter(id => !oldMembers.includes(id)), ...oldMembers.filter(id => !g.member_ids.includes(id))];
    for (const id of moved) orgEvents.recordMine(data, org, 1504, {member_id:id}, now);
    return {group:groupRow(org, g), message:'Group edited'};
  },
  'keyhollow.group.delete'(ctx, data, args) {
    const org = admin.adminOrganization(data, args.organization_id, 'groups'), g = findGroup(org, args.id);
    org.groups = org.groups.filter(x => x !== g);
    for (const c of org.collections) c.access = c.access.filter(a => a.group_id !== g.id);
    orgEvents.recordMine(data, org, 1402, {group_id:g.id}, ctx.virtual_now);
    return {id:g.id, message:'Deleted group ' + g.name + '.'};
  },
  'keyhollow.collection.create'(ctx, data, args) {
    const org = access.needConfirmed(data, args.organization_id), me = myMember(org), now = ctx.virtual_now, limit = PLANS[org.plan].max_collections;
    if (limit !== null && org.collections.length >= limit) {
      fail('plan_required', `Free organizations may have up to ${limit} shared folders. ` +
        (me.role === 'owner' ? 'Upgrade to a paid plan to add more shared folders.' : 'Contact your organization owner to upgrade.'));
    }
    if (!canCreateCollection(org, me)) fail('organization_access_denied', access.DENIED);
    const name = folderName(org, me, args, null);
    // The dialog starts with the account holder as a manager of the new folder.
    const entries = checkFolderAccess(org, args.access ?? [{member_id:me.id, level:'manage'}]);
    const c = {id:nextId(data, 'collection'), name, external_id:null, access:entries};
    org.collections.push(c);
    orgEvents.recordMine(data, org, 1300, {collection_id:c.id}, now);
    return {collection:collectionRow(data, org, c), message:'Shared folder added ' + c.name + '.'};
  },
  'keyhollow.collection.update'(ctx, data, args) {
    const org = access.needConfirmed(data, args.organization_id), me = myMember(org), c = findCollection(org, args.id);
    if (!canEditCollection(org, me, c)) fail('organization_access_denied', 'You do not have access to manage this shared folder.');
    if (args.name === undefined && args.parent === undefined && args.access === undefined) fail('invalid_value', 'Give a name, a parent or access to change.');
    const before = JSON.stringify(c), name = folderName(org, me, args, c), entries = args.access === undefined ? c.access : checkFolderAccess(org, args.access);
    Object.assign(c, {name, access:entries});
    if (JSON.stringify(c) === before) fail('invalid_value', 'The update changes nothing.');
    orgEvents.recordMine(data, org, 1301, {collection_id:c.id}, ctx.virtual_now);
    return {collection:collectionRow(data, org, c), message:'Edited shared folder ' + c.name + '.'};
  },
  'keyhollow.collection.delete'(ctx, data, args) {
    const org = access.needConfirmed(data, args.organization_id), me = myMember(org), c = findCollection(org, args.id), now = ctx.virtual_now;
    if (!canDeleteCollection(org, me, c)) fail('organization_access_denied', access.DENIED);
    org.collections = org.collections.filter(x => x !== c);
    // Deleting a shared folder keeps its items, as the web vault does.
    for (const item of data.items) if (item.collection_ids.includes(c.id)) Object.assign(item, {collection_ids:item.collection_ids.filter(id => id !== c.id)});
    orgEvents.recordMine(data, org, 1302, {collection_id:c.id}, now);
    return {id:c.id, message:'Deleted shared folder ' + c.name + '.'};
  },
  'keyhollow.policy.set'(ctx, data, args) {
    const org = admin.adminOrganization(data, args.organization_id, 'policies'), now = ctx.virtual_now, info = policyInfo(args.type);
    if (!info) fail('not_found', 'Policy type ' + args.type + ' does not exist.');
    if (info.hidden) fail('not_supported', info.hidden);
    const current = org.policies.find(p => p.type === info.type), input = {...(current?.data ?? {}), ...(args.data ?? {})};
    // "Manage Send and share" is saved on in every case; its "Enable Send" switch is disable_send.
    if (info.type === 21) input.disable_send = !args.enabled;
    const enabled = info.type === 21 ? true : args.enabled, policyData = checkPolicyData(info.type, input, info.type === 21 ? args.enabled : enabled);
    const unchanged = current ? current.enabled === enabled && JSON.stringify(current.data) === JSON.stringify(policyData)
      : !enabled && JSON.stringify(policyData) === JSON.stringify(info.data);
    if (unchanged) fail('invalid_value', 'The policy already has these settings.');
    const single = policyInfo(3).name;
    if (enabled && info.requires !== undefined && !policyOn(org, info.requires)) fail('invalid_value', `Turn on the ${single} policy because it is required for the ${info.name} policy.`);
    if (info.type === 3 && !enabled) {
      const dependents = POLICIES.filter(p => p.requires === 3 && policyOn(org, p.type));
      if (dependents.length === 1) fail('invalid_value', `Turn off the ${dependents[0].name} policy because it requires the ${single} policy.`);
      if (dependents.length) fail('invalid_value', `Turn off all of the policies that require the ${single} policy.`);
    }
    // Keyhollow's organizations have no claimed domain, so this policy cannot be turned on.
    if (info.type === 19 && enabled) fail('not_allowed_for_status', 'You must claim at least one domain to turn on this policy');
    const turnedOn = enabled && !current?.enabled;
    if (current) Object.assign(current, {enabled, data:policyData, revision_date:now});
    else org.policies.push({type:info.type, enabled, data:policyData, revision_date:now});
    orgEvents.recordMine(data, org, 1700, {policy_type:info.type}, now);
    const revoked = turnedOn && (info.type === 0 || info.type === 3) ? revokeNonCompliant(data, org, info.type, now) : [];
    return {policy:policyView(org, info), revoked_member_ids:revoked, message:'Edited policy ' + info.name + '.'};
  }
};
function groupName(value) {
  const name = String(value ?? '').trim();
  if (!name) fail('invalid_value', 'Name: Input is required.');
  if ([...name].length > 100) fail('invalid_value', 'Input must not exceed 100 characters in length.');
  return name;
}
function memberIds(org, ids) {
  if (new Set(ids).size !== ids.length) fail('invalid_value', 'A member is listed twice.');
  return ids.map(id => findMember(org, id).id);
}

// Members act on their own devices; Infra's events stand for them. The bound account's
// person is the one the Task follows, so they act through the tools. Events about an
// organization see the bound account's view of every organization of the seed.
function outsideMember(data, p) {
  const org = access.findOrganization(data, p.organization_id), m = findMember(org, p.member_id);
  if (m === myMember(org)) fail('invalid_value', 'The account holder acts through the tools, not through an event.');
  return {org, m};
}
const EVENTS = {
  // An invitee whose address has an account in the seed accepts from that account, so the
  // member is linked to it and takes its name, two-step login and other memberships.
  'keyhollow.member.accepted'(ctx, data, p, at) {
    const {org, m} = outsideMember(data, p);
    if (m.status !== 'invited') fail('not_allowed_for_status', 'Only an invited member can accept the invitation.');
    const account = accountByEmail(data.seed, m.email);
    if (account && account.account_id === data.seed.account_id) fail('invalid_value', 'The account holder acts through the tools, not through an event.');
    const joined = account ? {...m, status:'accepted', accepted_at:at, ...linkedFields(account)}
      : {...m, status:'accepted', accepted_at:at, name:p.name === undefined ? m.name : (p.name?.trim() || null),
        two_step_enabled:p.two_step_enabled ?? m.two_step_enabled, in_other_organizations:p.in_other_organizations ?? m.in_other_organizations};
    checkMemberPolicies(data, org, joined, 'accept');
    Object.assign(m, joined);
  },
  'keyhollow.member.left'(ctx, data, p, at) {
    const {org, m} = outsideMember(data, p);
    if (m.status === 'invited') fail('not_allowed_for_status', 'An invited member has not joined, so cannot leave.');
    if (lastOwner(org, m)) fail('not_allowed_for_status', ONE_OWNER);
    dropMember(data, org, m);
    orgEvents.record(data, org, 1516, {acting_member_id:m.id, member_id:m.id}, at);
  }
};

function validateShared(data, bad, {unique, people, checked}) {
  unique(data.organizations, 'organization');
  unique(data.organizations.flatMap(o => o.members), 'member');
  unique(data.organizations.flatMap(o => o.groups), 'group');
  unique(data.organizations.flatMap(o => o.collections), 'shared folder');
  unique(data.organizations.flatMap(o => o.events), 'event');
  for (const org of data.organizations) {
    const where = 'Organization ' + org.id, plan = PLANS[org.plan];
    const linked = org.members.filter(m => m.account_id !== null).map(m => m.account_id);
    if (new Set(linked).size !== linked.length) bad(where + ' lists one account as two members.');
    for (const m of org.members) {
      if (m.person_id !== null && !people.has(m.person_id)) bad(where + ': member ' + m.id + ' refers to a person outside the binding.');
      const at = {accepted:m.accepted_at, confirmed:m.confirmed_at, revoked:m.revoked_at};
      const reached = {invited:true, accepted:['accepted', 'confirmed'].includes(m.status) || ['accepted', 'confirmed'].includes(m.revoked_from),
        confirmed:m.status === 'confirmed' || m.revoked_from === 'confirmed', revoked:m.status === 'revoked'};
      for (const step of ['accepted', 'confirmed', 'revoked']) if ((at[step] !== null) !== reached[step]) bad(where + ': member ' + m.id + ' has times that do not match its status.');
      if ((m.status === 'revoked') !== (m.revoked_from !== null) || (m.status === 'revoked') !== (m.revocation_reason !== null)) {
        bad(where + ': only a revoked member records the status it was revoked from and a reason.');
      }
      const times = [m.invited_at, m.accepted_at, m.confirmed_at].filter(Boolean).map(ms);
      if (times.some((t, i) => i && t < times[i - 1])) bad(where + ': member ' + m.id + ' was confirmed before accepting or accepted before being invited.');
      if (m.role === 'custom' && !plan.custom_roles) bad(where + ': the ' + plan.name + ' plan has no custom role.');
      if (m.role !== 'custom' && Object.values(m.permissions).some(Boolean)) bad(where + ': only a custom member has custom permissions.');
      // The App reads a linked member's name, two-step login and other organizations from the account.
      if ((m.account_id !== null) !== (m.in_other_organizations === null)) bad(where + ': only a member linked to an account leaves other organizations unstated.');
      if (m.account_id !== null) {
        const a = findAccount(data, m.account_id);
        if (!a || a.account.deleted_at) bad(where + ': member ' + m.id + ' is linked to an account the seed does not have.');
        else if (!sameEmail(a.account.email, m.email) || a.owner_person_id !== m.person_id || a.account.name !== m.name) bad(where + ': member ' + m.id + ' does not match its account.');
        if (m.status === 'invited' || m.revoked_from === 'invited' || m.two_step_enabled) bad(where + ': member ' + m.id + ' is linked to an account before accepting, or keeps its own two-step login.');
      }
    }
    if (!org.members.some(m => m.role === 'owner' && m.status === 'confirmed')) bad(where + ' has no confirmed owner.');
    if (admin.seated(org) > org.seats || (plan.max_seats !== null && org.seats > plan.max_seats)) bad(where + ' uses more seats than its plan allows.');
    if (org.subscription?.seat_limit != null && org.subscription.seat_limit < org.seats) bad(where + '\'s seat limit is below its seats.');
    const memberIdSet = new Set(org.members.map(m => m.id)), groupIds = new Set(org.groups.map(g => g.id));
    if (!plan.groups && org.groups.length) bad(where + ': the ' + plan.name + ' plan has no groups.');
    for (const g of org.groups) if (g.member_ids.some(id => !memberIdSet.has(id))) bad(where + ': group ' + g.id + ' lists someone who is not a member.');
    if (plan.max_collections !== null && org.collections.length > plan.max_collections) bad(where + ' has more shared folders than its plan allows.');
    for (const c of org.collections) {
      const keys = c.access.map(a => {
        if ((a.member_id === null) === (a.group_id === null)) bad(where + ': each access entry of ' + c.id + ' names one member or one group.');
        if ((a.member_id !== null && !memberIdSet.has(a.member_id)) || (a.group_id !== null && !groupIds.has(a.group_id))) bad(where + ': ' + c.id + ' gives access to someone outside the organization.');
        return a.member_id ?? a.group_id;
      });
      if (new Set(keys).size !== keys.length) bad(where + ': ' + c.id + ' lists one member or group twice.');
    }
    if (new Set(org.policies.map(p => p.type)).size !== org.policies.length) bad(where + ' lists a policy type twice.');
    if (!plan.policies && org.policies.some(p => p.enabled)) bad(where + ': the ' + plan.name + ' plan has no policies.');
    for (const p of org.policies) {
      const info = policyInfo(p.type);
      if (!info) { bad(where + ' has an unknown policy type ' + p.type + '.'); continue; }
      checked(() => {
        const on = p.type === 21 ? !p.data.disable_send : p.enabled;
        if (JSON.stringify(checkPolicyData(p.type, p.data, on)) !== JSON.stringify(p.data)) bad(where + ': the ' + info.name + ' policy\'s options are not in the form the page saves.');
      }, where + ', ' + info.name);
      if (p.enabled && info.requires !== undefined && !policyOn(org, info.requires)) bad(where + ': the ' + info.name + ' policy needs ' + policyInfo(info.requires).name + ' on.');
    }
    if (!plan.events && org.events.length) bad(where + ': the ' + plan.name + ' plan keeps no event logs.');
    for (const e of org.events) if (!orgEvents.TYPES[e.type]) bad(where + ': event ' + e.id + ' has an unknown type ' + e.type + '.');
    if (org.events.some((e, i) => i && ms(e.at) < ms(org.events[i - 1].at))) bad(where + ': events are out of time order.');
    if ((org.plan === 'free') !== (org.subscription === null)) bad(where + ': only a paid plan has a subscription.');
    checkBilling(org.billing, where, bad);
  }
}
// The member fields an account gives the member it is linked to.
const linkedFields = account => ({account_id:account.account_id, person_id:account.owner_person_id, name:account.account.name, email:account.account.email,
  two_step_enabled:false, in_other_organizations:null});
// The shared folders an account pinned to its side navigation, kept in its own state.
function validate(data, bad) {
  const pins = data.pinned_shared_folders, collections = new Set(data.organizations.flatMap(o => o.collections.map(c => c.id)));
  if (new Set(pins).size !== pins.length || pins.some(id => !collections.has(id))) bad('Each pinned shared folder must be one of the account\'s organizations\' shared folders, pinned once.');
}
module.exports = {READS, WRITES, EVENTS, PERMISSIONS, ROLES, checkPolicyData, checkMemberPolicies, validate, validateShared, linkedFields};
