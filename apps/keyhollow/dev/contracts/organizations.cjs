'use strict';
// Organizations and the Admin Console: organization info, members, groups, shared
// folders, event logs and policies, with the member events. Billing is in billing.cjs.
const c = require('./common.cjs');
const {obj, arr, nul, en, str, any, dt, date, int, bool, kindId, loose, tool} = c;
const {LEVELS} = require('../../src/core/access.cjs');
const {PLANS} = require('../../src/core/plans.cjs');
const {AREAS} = require('../../src/core/admin.cjs');
const {PERMISSIONS, ROLES} = require('../../src/areas/organizations.cjs');
const {item} = require('./vault.cjs');

const status = en('invited', 'accepted', 'confirmed', 'revoked');
const role = en(...Object.keys(ROLES));
const level = en(...Object.keys(LEVELS));
const member = obj({id:kindId('member'), person_id:nul(c.ID), account_id:nul(c.ID), name:nul(str(1, 200)), email:c.email, role,
  permissions:obj(Object.fromEntries(PERMISSIONS.map(p => [p, bool]))), status, revoked_from:nul(en('invited', 'accepted', 'confirmed')),
  revocation_reason:nul(int(0, 4)), two_step_enabled:bool, in_other_organizations:nul(bool), invited_at:dt, accepted_at:nul(dt), confirmed_at:nul(dt),
  revoked_at:nul(dt)});
const settings = {allow_admin_access_all:bool, limit_collection_creation:bool, limit_collection_deletion:bool, limit_item_deletion:bool};
const organization = obj({id:kindId('organization'), name:str(1, 200), billing_email:c.email, plan:en(...Object.keys(PLANS)), seats:int(1), enabled:bool,
  created_at:dt, settings:obj(settings),
  // cancel_reason and cancel_feedback keep the cancellation survey's answer.
  subscription:nul(obj({status:en('active', 'trialing', 'past_due', 'canceled', 'unpaid', 'incomplete'), started_at:dt, renews_on:nul(date),
    canceled_at:nul(dt), cancel_reason:nul(str(1, 50)), cancel_feedback:nul(str(1, 1000)), interval:en('annually', 'monthly'), storage_gb:int(0),
    seat_limit:nul(int(1))})),
  billing:c.billing,
  members:arr(member, {minItems:1, maxItems:1000}),
  groups:arr(obj({id:kindId('group'), name:str(1, 100), external_id:nul(str(1, 300)), member_ids:arr(kindId('member'), {uniqueItems:true})}), {maxItems:500}),
  collections:arr(obj({id:kindId('collection'), name:str(1, 1000), external_id:nul(str(1, 300)),
    access:arr(obj({member_id:nul(kindId('member')), group_id:nul(kindId('group')), level}), {maxItems:2000})}), {maxItems:2000}),
  policies:arr(obj({type:int(0, 99), enabled:bool, data:loose, revision_date:dt}), {maxItems:50}),
  events:arr(obj({id:kindId('event'), type:int(1000, 2999), at:dt, acting_member_id:nul(kindId('member')), member_id:nul(kindId('member')),
    item_id:nul(kindId('item')), collection_id:nul(kindId('collection')), group_id:nul(kindId('group')), policy_type:nul(int(0, 99)),
    send_id:nul(kindId('send')), device_type:nul(c.deviceType), ip_address:nul(str(2, 45))}), {maxItems:100000}),
  items:arr(item, {maxItems:10000})});
// The public API key is kept once it has been rotated. Until then the App derives it from the
// seed's random_seed, so seeds may leave it out.
organization.properties.api_key = obj({client_secret:{type:'string', pattern:'^[A-Za-z0-9]{30}$'}, rotated_at:dt});

// Views.
const org = {organization_id:any};
const orgApiKey = obj({client_id:any, client_secret:any, scope:{const:'api.organization'}, grant_type:{const:'client_credentials'}, rotated_at:nul(dt)});
const access = en('allowed', 'plan_required', 'denied');
const organizationView = obj({id:any, name:any, plan:any, plan_name:any, seats:int(0), occupied_seats:int(0), enabled:bool, created_at:dt,
  me:obj({member_id:any, role, role_label:any, status, permissions:arr(any)}),
  abilities:obj({groups:bool, event_logs:bool, policies:bool, custom_roles:bool, reports:bool, member_access_report:bool, premium_for_members:bool,
    max_collections:nul(int(0)), max_seats:nul(int(0))}),
  areas:arr(obj({area:en(...AREAS.map(a => a.area)), title:any, access})),
  info:nul(obj({billing_email:any, fingerprint_phrase:any, settings:obj(settings),
    item_counts:obj({login:int(0), note:int(0), card:int(0), identity:int(0), ssh_key:int(0)})}))});
const access_row = obj({id:any, name:any, level, level_label:any});
const memberRow = obj({id:any, name:nul(any), email:any, status, status_label:nul(any), role, role_label:any, permissions:arr(en(...PERMISSIONS)),
  two_step_enabled:bool, groups:arr(obj({id:any, name:any})), collections:arr(access_row), revocation_reason:nul(any), invited_at:dt, accepted_at:nul(dt),
  confirmed_at:nul(dt), revoked_at:nul(dt), me:bool, actions:arr(en('reinvite', 'confirm', 'update', 'event_logs', 'restore', 'revoke', 'remove')),
  fingerprint_phrase:nul(any)});
const groupRow = obj({id:any, name:any, external_id:nul(any), members:arr(obj({id:any, name:any, email:any, role, status})), collections:arr(access_row)});
const collectionRow = obj({id:any, name:any, display_name:any, parent:nul(any), external_id:nul(any), items:int(0), pinned:bool,
  my_access:nul(obj({read_only:bool, hide_passwords:bool, manage:bool})), permissions:obj({edit:bool, delete:bool, view_access:bool}),
  access:nul(arr(obj({member_id:nul(any), group_id:nul(any), name:any, invited:bool, level, level_label:any})))});
const eventRow = obj({id:any, at:dt, type:int(1000, 2999), type_name:any, description:{type:'string'}, client:any, ip_address:nul(any),
  acting_member_id:nul(any), member_name:any, member_email:nul(any), member_id:nul(any), item_id:nul(any), collection_id:nul(any), group_id:nul(any),
  policy_type:nul(int(0, 99)), send_id:nul(any)});
const policyView = obj({type:int(0, 99), name:any, category:any, description:any, shown:bool, hidden_reason:nul(any), status:en('on', 'off'), enabled:bool,
  data:loose, default_data:loose, requires:nul(any), revision_date:nul(dt)});

// Inputs.
const folderAccess = arr(obj({member_id:nul(any), group_id:nul(any), level:any}, ['level']), {maxItems:2000});
const memberFolders = arr(obj({collection_id:any, level:any}), {maxItems:2000});
const ids = arr(any, {maxItems:1000});
const one = {...org, id:any};
const memberMessage = {member:memberRow, ...c.message};

const tools = [
  tool('keyhollow.organization.get', true, 'Read an organization as the Admin Console shows it to the account holder: plan, seats, role and custom permissions, the plan\'s abilities, which Admin Console areas the role reaches ("allowed", "plan_required" or "denied"), and, for owners, Organization info (billing email, fingerprint phrase and the four shared folder settings). A member with the User role has no Admin Console.',
    org, {organization:organizationView}, ['organization_id']),
  tool('keyhollow.organization.update', false, 'Save Organization info (owners): the organization name (at most 50 characters) and billing email, and the shared folder settings allow_admin_access_all, limit_collection_creation, limit_collection_deletion and limit_item_deletion. Records "Edited <organization> vault settings." and one event for each setting turned on or off.',
    {...org, name:any, billing_email:any, settings:obj(settings, [])}, {organization:organizationView, ...c.message}, ['organization_id']),
  tool('keyhollow.organization.leave', false, 'Leave an organization ("Leave" in the vault\'s organization menu). The last confirmed owner cannot leave. The organization and its items leave the account\'s view and stay for the other members.',
    org, {organization_id:any, removed_item_ids:arr(any), ...c.message}, ['organization_id']),
  tool('keyhollow.organization.create', false, 'Create an organization ("New organization", which opens Settings, Add plan, or "Start free Families trial" on the Premium page), as its confirmed owner with a "Default collection" shared folder. name is the vault name (at most 50 characters) and billing_email the billing email. plan is free (at most 2 members and 2 shared folders, and one free organization per owner), families (6 members), teams or enterprise (seats, per member). A paid plan takes a synthetic test card (16 digits starting with 9) and optional additional_storage_gb (0 to 99, at $4 per GB a year), and starts its free trial, so the card is charged when the trial ends. Refused while a Single organization membership policy binds the account.',
    {name:any, billing_email:any, plan:any, seats:{type:'integer'}, additional_storage_gb:{type:'integer'}, payment_method:c.paymentInput},
    {organization:organizationView, ...c.message}, ['name', 'billing_email', 'plan']),
  tool('keyhollow.organization.delete', false, 'Delete an organization (owners, "Delete organization" in the danger zone of Organization info) after the master password. Its items, shared folders, groups, policies, billing and event logs go with it; its members keep their accounts. organization.get lists the items by type for the dialog.',
    {...org, master_password:any}, {id:any, ...c.message}, ['organization_id', 'master_password']),
  tool('keyhollow.organization.purge_vault', false, 'Purge an organization\'s vault (owners, "Purge vault" in the danger zone) after the master password: every item of the organization is deleted for good. Records "Purged <organization> vault.".',
    {...org, master_password:any}, {organization_id:any, deleted_items:int(0), ...c.message}, ['organization_id', 'master_password']),
  tool('keyhollow.organization.api_key.view', true, 'Read an organization\'s API key for Bitwarden\'s public API after the master password ("View API key" on Organization info; owners of a Teams or Enterprise organization). rotated_at is null until the key is first rotated.',
    {...org, master_password:any}, {api_key:orgApiKey}, ['organization_id', 'master_password']),
  tool('keyhollow.organization.api_key.rotate', false, 'Rotate an organization\'s API key after the master password ("Rotate API key"; owners of a Teams or Enterprise organization); the old secret stops working.',
    {...org, master_password:any}, {api_key:orgApiKey}, ['organization_id', 'master_password']),
  tool('keyhollow.members.list', true, 'List the Members page: status is all (every member but revoked ones), invited, needs_confirmation or revoked; search matches email, member ID or name. Rows sort by email and list each member\'s badge, role, groups or shared folders, two-step login and the row menu actions the account holder may take. Also gives the toggle counts, the seats and whether the "Confirm members" banner shows.',
    {...org, status:any, search:any}, {organization_id:any, status_filter:any, members:arr(memberRow), counts:obj({all:int(0), invited:int(0), needs_confirmation:int(0), revoked:int(0)}),
      seats:obj({total:int(0), occupied:int(0)}), user_management:bool, confirm_banner:bool}, ['organization_id']),
  tool('keyhollow.member.invite', false, 'Invite members by email (up to 20 at a time) with a member_role (user, admin, owner, or custom with permissions on Enterprise), groups and shared folders with an access level. Emails that already belong to a member are skipped; a revoked member must be restored instead. Free and Families have a fixed number of seats; Teams and Enterprise add seats as needed, up to the owner\'s seat limit.',
    {...org, emails:arr(any, {maxItems:100}), member_role:any, permissions:arr(any, {maxItems:20}), group_ids:ids, collections:memberFolders},
    {members:arr(memberRow), skipped_emails:arr(any), ...c.message}, ['organization_id', 'emails']),
  tool('keyhollow.member.reinvite', false, 'Resend the invitation to an invited member ("Resend invitation").', one, memberMessage, ['organization_id', 'id']),
  tool('keyhollow.member.confirm', false, 'Confirm a member who has accepted the invitation, so they reach the organization\'s data. Refused while a "Require two-step login" or "Single organization membership" policy is not met.',
    one, memberMessage, ['organization_id', 'id']),
  tool('keyhollow.member.update', false, 'Edit a member: member_role and custom permissions, groups (group_ids replaces the list) and the member\'s own shared folder access (collections replaces the folders the account holder may edit). Only owners change owners; the last confirmed owner keeps the Owner role.',
    {...one, member_role:any, permissions:arr(any, {maxItems:20}), group_ids:ids, collections:memberFolders}, memberMessage, ['organization_id', 'id']),
  tool('keyhollow.member.revoke', false, 'Revoke a member\'s access ("Revoke access"); the seat is freed and the member can be restored later.', one, memberMessage, ['organization_id', 'id']),
  tool('keyhollow.member.restore', false, 'Restore a revoked member to the status they had. Needs a free seat on Free and Families, and a member with an account must meet the two-step login and single organization policies.',
    one, memberMessage, ['organization_id', 'id']),
  tool('keyhollow.member.remove', false, 'Remove a member from the organization for good; they leave every group and shared folder.', one, {id:any, ...c.message}, ['organization_id', 'id']),
  tool('keyhollow.groups.list', true, 'List the Groups page (Teams and Enterprise), sorted by name, with each group\'s members and shared folder access; search matches name or ID.',
    {...org, search:any}, {organization_id:any, groups:arr(groupRow)}, ['organization_id']),
  tool('keyhollow.group.create', false, 'Add a group: a name of at most 100 characters, members, and shared folders with an access level.',
    {...org, name:any, member_ids:ids, collections:memberFolders}, {group:groupRow, ...c.message}, ['organization_id', 'name']),
  tool('keyhollow.group.update', false, 'Edit a group\'s name, members (replaces the list) or shared folders (replaces those the account holder may assign; others keep their access).',
    {...one, name:any, member_ids:ids, collections:memberFolders}, {group:groupRow, ...c.message}, ['organization_id', 'id']),
  tool('keyhollow.group.delete', false, 'Delete a group; its members stay in the organization.', one, {id:any, ...c.message}, ['organization_id', 'id']),
  tool('keyhollow.collections.list', true, 'List an organization\'s shared folders by full name: all of them for owners, admins and custom members who edit or delete any shared folder, otherwise those the account holder is assigned to. Each row has its item count, the account holder\'s rights and, where they may see it, the access list.',
    {...org, search:any}, {organization_id:any, all_shared_folders:bool, can_create:bool, collections:arr(collectionRow)}, ['organization_id']),
  tool('keyhollow.collection.create', false, 'Add a shared folder. parent is the full name of the folder to nest it under ("Nest shared folder under"); "/" is not allowed in the name. access lists members and groups with a level; by default the account holder manages it. Unless owners and admins manage all shared folders, one entry must have Manage. Free organizations have at most 2.',
    {...org, name:any, parent:nul(any), access:folderAccess}, {collection:collectionRow, ...c.message}, ['organization_id', 'name']),
  tool('keyhollow.collection.update', false, 'Edit a shared folder\'s name, parent (full name, or null for none) or access list (replaces it). Folders nested under it keep their own names.',
    {...one, name:any, parent:nul(any), access:folderAccess}, {collection:collectionRow, ...c.message}, ['organization_id', 'id']),
  tool('keyhollow.collection.delete', false, 'Delete a shared folder; its items stay in the organization.', one, {id:any, ...c.message}, ['organization_id', 'id']),
  tool('keyhollow.collection.pin', false, 'Pin a shared folder to the side navigation, or unpin it (pinned false), as "Pin to sidebar" and "Unpin from sidebar" do. Pins belong to the signed-in account and are kept in its own state; account.get lists them.',
    {...one, pinned:bool}, {pinned_shared_folders:arr(any), ...c.message}, ['organization_id', 'id', 'pinned']),
  tool('keyhollow.events.list', true, 'Read Event logs (Teams and Enterprise), newest first, 50 at a time. start and end are local times "YYYY-MM-DDTHH:MM" in the account\'s time zone, as the From and To controls; by default 30 days ago at 00:00 to today at 23:59, and the range may not exceed 367 days. member_id gives the events a member performed, item_id an item\'s events and send_id a Send\'s events. Pass continuation_token to load more.',
    {...org, start:any, end:any, member_id:any, item_id:any, send_id:any, continuation_token:any},
    {organization_id:any, start:dt, end:dt, events:arr(eventRow), continuation_token:nul(any)}, ['organization_id']),
  tool('keyhollow.policies.list', true, 'List the 22 policies of the Policies page (Enterprise) in page order, with their category, On or Off status and options; three are not shown by default, with the reason.',
    org, {organization_id:any, policies:arr(policyView)}, ['organization_id']),
  tool('keyhollow.policy.set', false, 'Turn a policy on or off and save its options (data, partial; see keyhollow.policies.list for each policy\'s fields). Several policies need Single organization membership on first. Turning on Require two-step login or Single organization membership revokes members who do not meet it.',
    {...org, type:{type:'integer'}, enabled:bool, data:loose}, {policy:policyView, revoked_member_ids:arr(any), ...c.message}, ['organization_id', 'type', 'enabled'])
];
const events = [
  c.envelope('keyhollow.member.accepted', obj({organization_id:c.ID, member_id:c.ID, name:nul(str(1, 200)), two_step_enabled:bool, in_other_organizations:bool},
    ['organization_id', 'member_id'])),
  c.envelope('keyhollow.member.left', obj({organization_id:c.ID, member_id:c.ID}))
];
module.exports = {seed:{organizations:arr(organization, {maxItems:50})}, accountSeed:{pinned_shared_folders:arr(kindId('collection'), {uniqueItems:true, maxItems:500})},
  tools, events, PERMISSIONS};
